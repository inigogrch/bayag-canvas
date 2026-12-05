import Anthropic, {
  AnthropicError,
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
  AuthenticationError,
  CredentialsError,
  RateLimitError,
} from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { Artwork } from '@/lib/contracts/artwork'
import type { ReadingResponse } from '@/lib/contracts/api'
import type { Palette } from '@/lib/contracts/taste-card'
import { readingVoice } from '@/content/reading-voice'
import { copy } from '@/content/copy'
import { fontPairings, getFontPairing } from './fonts'

export const READING_MODEL = 'claude-opus-5-5'
// Both attempts, image fetches included, finish within this.
const READING_DEADLINE_MS = 25_000

// A reading that could not be written. `status` is what the route answers with: 503 when this
// server has no usable Anthropic sign-in or key, 502 for everything else. The message is for people.
export class ReadingError extends Error {
  constructor(
    message: string,
    readonly status: 502 | 503,
  ) {
    super(message)
    this.name = 'ReadingError'
  }
}

const RULES = `
You write the note on a small card that shows a few artworks someone chose from a museum.
You see each piece's image and its museum record.

Rules:
- Describe only what is visible in the images.
- Any fact about a work (who made it, when, where, how) must come from its record. If the record does not say, do not say it.
- Never invent biography, dates, techniques or symbolism.
- Say what the pieces share visually.
- Address the reader as "you".

Answer with JSON only:
- "name": the card's name.
- "text": the note.
- "traits": three to five short lowercase descriptors of the visual style.
- "fontPairingId": the id of the font pairing that best suits this selection, from the list you are given.

How the note sounds and how long each part is:
`.trim()

const SYSTEM = `${RULES}\n\n${readingVoice}`

// What the API constrains the answer to. The looser sanity limits are checked below.
const OUTPUT_FORMAT = {
  type: 'json_schema' as const,
  schema: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      text: { type: 'string' },
      traits: { type: 'array', items: { type: 'string' } },
      fontPairingId: { type: 'string', enum: fontPairings.map((p) => p.id) },
    },
    required: ['name', 'text', 'traits', 'fontPairingId'],
    additionalProperties: false,
  },
}

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

// Sanity limits only: the voice brief sets the real lengths. Messages go back to the model on the
// retry and to the person if the retry fails too, so they read as plain sentences.
const answerSchema = z.object({
  name: z
    .string({ error: 'The name is missing.' })
    .trim()
    .refine((s) => wordCount(s) >= 1 && wordCount(s) <= 6, 'The name must be one to six words.'),
  text: z
    .string({ error: 'The note is missing.' })
    .trim()
    .refine((s) => wordCount(s) >= 15 && wordCount(s) <= 150, 'The note must be 15 to 150 words.'),
  traits: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .refine((s) => wordCount(s) >= 1 && wordCount(s) <= 6, 'Each trait must be one to six words.'),
      { error: 'The traits are missing.' },
    )
    .min(3, 'Give three to five traits.')
    .max(5, 'Give three to five traits.'),
  fontPairingId: z
    .string({ error: 'The font pairing is missing.' })
    .refine((id) => fontPairings.some((p) => p.id === id), 'The font pairing must be one of the listed ids.'),
})

type Answer = z.infer<typeof answerSchema>
type CheckResult = { ok: true; answer: Answer } | { ok: false; errors: string[] }

function checkAnswer(raw: string): CheckResult {
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return { ok: false, errors: ['The answer was not valid JSON.'] }
  }
  const parsed = answerSchema.safeParse(json)
  if (parsed.success) return { ok: true, answer: parsed.data }
  return { ok: false, errors: [...new Set(parsed.error.issues.map((i) => i.message))] }
}

type ImageBlock = Anthropic.Beta.BetaImageBlockParam
type MediaType = Anthropic.Beta.BetaBase64ImageSource['media_type']
const MEDIA_TYPES: readonly MediaType[] = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

// A piece's local image, fetched from this app's own origin (never from the function's disk, never
// from the museum). Thumbs are site-relative paths; a data URI also resolves, which fixtures use.
async function loadImage(piece: Artwork, origin: string, signal: AbortSignal): Promise<ImageBlock> {
  const url = new URL(piece.thumb, origin)
  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new ReadingError(`The image for “${piece.title}” could not be loaded: ${(error as Error).message}`, 502)
  }
  if (!res.ok) {
    const status = [res.status, res.statusText].filter(Boolean).join(' ')
    throw new ReadingError(`The image for “${piece.title}” could not be loaded (${status}).`, 502)
  }
  const mediaType = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (!MEDIA_TYPES.includes(mediaType as MediaType)) {
    throw new ReadingError(`The image for “${piece.title}” is not a picture Claude can read (${mediaType || 'no type'}).`, 502)
  }
  const data = Buffer.from(await res.arrayBuffer()).toString('base64')
  return { type: 'image', source: { type: 'base64', media_type: mediaType as MediaType, data } }
}

function record(piece: Artwork, n: number): string {
  const lines: [string, string | null][] = [
    ['Title', piece.title],
    ['Artist', piece.artist],
    ['Artist line', piece.artistDisplayBio],
    ['Date', piece.dateText],
    ['Culture', piece.culture],
    ['Medium', piece.medium],
    ['Classification', piece.classification],
    ['Department', piece.department],
    ['Tags', piece.tags.length ? piece.tags.join(', ') : null],
  ]
  const known = lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)
  return [`Piece ${n}, the image above. Museum record:`, ...known].join('\n')
}

function paletteLines(palette: Palette): string {
  const roles: [string, string][] = [
    ['ground', palette.ground.hex],
    ['ink', palette.ink.hex],
    ['primary', palette.primary.hex],
    ['accent', palette.accent.hex],
    ...palette.support.map((c, i): [string, string] => [`support ${i + 1}`, c.hex]),
  ]
  return roles.map(([role, hex]) => `${role} ${hex}`).join(', ')
}

function closingText(palette: Palette): string {
  const pairings = fontPairings.map((p) => `- ${p.id}: headings in ${p.headingId}, body in ${p.bodyId}`).join('\n')
  return [
    `The card's palette, taken from these pieces' pixels: ${paletteLines(palette)}.`,
    `Font pairings to choose from:\n${pairings}`,
    'Write the card: its name, the note, the traits and the font pairing.',
  ].join('\n\n')
}

function sdkError(error: unknown, signal: AbortSignal): ReadingError {
  if (error instanceof ReadingError) return error
  if (signal.aborted || error instanceof APIUserAbortError || error instanceof APIConnectionTimeoutError) {
    return new ReadingError('Claude took too long to write the note. Try again.', 502)
  }
  if (error instanceof CredentialsError || error instanceof AuthenticationError) {
    return new ReadingError(copy.errors.readingSwitchedOff, 503)
  }
  if (error instanceof RateLimitError) {
    return new ReadingError('Claude is busy right now and could not write the note. Try again in a moment.', 502)
  }
  if (error instanceof APIConnectionError) {
    return new ReadingError('This server could not reach Claude to write the note. Try again.', 502)
  }
  if (error instanceof APIError) {
    return new ReadingError(`Claude could not write the note: ${error.apiMessage ?? error.message}`, 502)
  }
  if (error instanceof AnthropicError) {
    return new ReadingError(`Claude could not write the note: ${error.message}`, 502)
  }
  throw error
}

// Asks Claude, looking at the chosen pieces and their museum records, for the card's name, note,
// traits and font pairing. The answer is checked; a failed check gets one retry that carries the
// checker's errors. Only the pieces and the palette are sent: nothing the sender typed.
export async function writeReading(pieces: readonly Artwork[], palette: Palette, origin: string): Promise<ReadingResponse> {
  const signal = AbortSignal.timeout(READING_DEADLINE_MS)
  try {
    const content: Anthropic.Beta.BetaContentBlockParam[] = []
    const images = await Promise.all(pieces.map((piece) => loadImage(piece, origin, signal)))
    pieces.forEach((piece, i) => content.push(images[i], { type: 'text', text: record(piece, i + 1) }))
    content.push({ type: 'text', text: closingText(palette) })

    const client = new Anthropic()
    let errors: string[] = []
    let lastAnswer = ''
    for (let attempt = 1; attempt <= 2; attempt++) {
      const retryNote: Anthropic.Beta.BetaContentBlockParam[] =
        attempt === 1
          ? []
          : [
              {
                type: 'text',
                text: `Your last answer was:\n${lastAnswer}\n\nIt did not pass these checks:\n${errors.map((e) => `- ${e}`).join('\n')}\nWrite it again with these fixed.`,
              },
            ]
      const response = await client.beta.messages.create(
        {
          model: READING_MODEL,
          // Thinking stays on (it cannot be turned off on this model) and counts toward this.
          max_tokens: 16_000,
          system: SYSTEM,
          messages: [{ role: 'user', content: [...content, ...retryNote] }],
          output_config: { effort: 'low', format: OUTPUT_FORMAT },
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal },
      )

      if (response.stop_reason === 'refusal') {
        throw new ReadingError('Claude declined to write a note for these pieces. Try a different selection.', 502)
      }
      if (response.stop_reason === 'max_tokens') {
        throw new ReadingError('Claude ran out of room before the note was finished. Try again.', 502)
      }

      const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
      const result = checkAnswer(text)
      if (result.ok) {
        const { name, text: note, traits, fontPairingId } = result.answer
        return { reading: { name, text: note, traits }, fonts: getFontPairing(fontPairingId) }
      }
      errors = result.errors
      lastAnswer = text
    }
    throw new ReadingError(`Claude’s note did not pass its checks twice: ${errors.join(' ')}`, 502)
  } catch (error) {
    throw sdkError(error, signal)
  }
}
