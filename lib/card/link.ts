import { z } from 'zod'
import { readingSchema, type Reading, type TasteCard } from '@/lib/contracts/taste-card'
import { flowConfig } from '@/components/flow/flow.config'
import { fontPairings } from './fonts'

// What a card link carries. Palette and facts are not in it: they are rebuilt from the catalog.
export interface CardPayload {
  pieces: string[]           // artwork ids, in pick order
  from: string | null
  to: string | null
  message: string | null
  reading: Reading | null
  fontPairingId: string
}

const PAYLOAD_VERSION = 1

// Short keys keep the link short.
const wireSchema = z.object({
  v: z.literal(PAYLOAD_VERSION),
  p: z.array(z.string().min(1)).min(1).max(5),
  f: z.string().max(flowConfig.nameMaxLength).nullable(),
  t: z.string().max(flowConfig.nameMaxLength).nullable(),
  m: z.string().max(flowConfig.messageMaxLength).nullable(),
  r: readingSchema.nullable(),
  fp: z.string().refine((id) => fontPairings.some((p) => p.id === id)),
})

export class CardLinkError extends Error {
  constructor() {
    super('This card link is damaged or incomplete, so the card cannot be opened.')
    this.name = 'CardLinkError'
  }
}

// UTF-8 text <-> base64url, in the browser and on the server alike.
function toBase64Url(text: string): string {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(payload: string): string {
  const binary = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))
}

// Packs what a link must carry into one URL-safe string.
export function encodeCardPayload(card: TasteCard): string {
  const wire: z.infer<typeof wireSchema> = {
    v: PAYLOAD_VERSION,
    p: card.pieces.map((piece) => piece.id),
    f: card.from,
    t: card.to,
    m: card.message,
    r: card.reading,
    fp: card.fonts.id,
  }
  return toBase64Url(JSON.stringify(wire))
}

// Unpacks and checks a link's payload. Anything malformed throws a CardLinkError with a readable message.
export function decodeCardPayload(payload: string): CardPayload {
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) throw new CardLinkError()
  let json: unknown
  try {
    json = JSON.parse(fromBase64Url(payload))
  } catch {
    throw new CardLinkError()
  }
  const wire = wireSchema.safeParse(json)
  if (!wire.success) throw new CardLinkError()
  const { p, f, t, m, r, fp } = wire.data
  return { pieces: p, from: f, to: t, message: m, reading: r, fontPairingId: fp }
}
