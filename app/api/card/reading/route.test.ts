import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { artworks } from '@/tests/fixtures/artworks'
import { apiErrorSchema, readingResponseSchema } from '@/lib/contracts/api'
import { createCatalog, type Catalog } from '@/lib/art/catalog'
import { getFontPairing } from '@/lib/card/fonts'
import { readingVoice } from '@/content/reading-voice'
import { copy } from '@/content/copy'

const holder: { catalog: Catalog } = { catalog: createCatalog([]) }
const create = vi.fn()

vi.mock('@/lib/art/catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/art/catalog')>()
  return { ...actual, getCatalog: () => holder.catalog }
})

// The SDK's client is replaced; its error classes stay real so the route sees what it would in production.
vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@anthropic-ai/sdk')>()
  class FakeAnthropic {
    beta = { messages: { create } }
  }
  return { ...actual, default: FakeAnthropic }
})

const sdk = await import('@anthropic-ai/sdk')
const { POST } = await import('./route')

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/card/reading', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )

async function errorOf(res: Response): Promise<string> {
  return apiErrorSchema.parse(await res.json()).error.message
}

const goodAnswer = {
  name: 'Quiet harbour light',
  text: 'These pieces keep returning to cool blues and a soft, low light. Each one leaves room around its subject, so the eye rests before it moves on. This selection likes calm surfaces and small, careful details.',
  traits: ['Cool blues', 'soft light', 'calm'],
  fontPairingId: 'pairing-5',
}

function reply(answer: unknown, stopReason = 'end_turn') {
  return {
    stop_reason: stopReason,
    stop_details: null,
    content: [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'text', text: typeof answer === 'string' ? answer : JSON.stringify(answer) },
    ],
  }
}

describe('POST /api/card/reading', () => {
  beforeEach(() => {
    holder.catalog = createCatalog(artworks)
    create.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows Claude the pieces and their records and returns the checked reading with its font pairing', async () => {
    create.mockResolvedValueOnce(reply(goodAnswer))

    // Names the sender typed must never reach the model, even if a client sends them here.
    const res = await post({ pieces: ['met-1', 'met-3'], from: 'Anastasia', to: 'Bartholomew' })
    expect(res.status).toBe(200)
    const body = readingResponseSchema.parse(await res.json())
    expect(body).toEqual({
      reading: { name: goodAnswer.name, text: goodAnswer.text, traits: ['cool blues', 'soft light', 'calm'] },
      fonts: getFontPairing('pairing-5'),
    })

    expect(create).toHaveBeenCalledTimes(1)
    const [params, options] = create.mock.calls[0]
    expect(params).toMatchObject({
      model: 'claude-opus-5-5',
      output_config: { effort: 'low', format: { type: 'json_schema' } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    expect(params).not.toHaveProperty('thinking')
    expect(params.system).toContain(readingVoice)
    expect(options.signal).toBeInstanceOf(AbortSignal)

    const content = params.messages[0].content
    const images = content.filter((b: { type: string }) => b.type === 'image')
    expect(images).toHaveLength(2)
    expect(images[0].source).toMatchObject({ type: 'base64', media_type: 'image/png' })
    const sent = JSON.stringify(params)
    expect(sent).toContain(artworks[0].title)
    expect(sent).toContain(artworks[2].medium!)
    expect(sent).not.toMatch(/Anastasia|Bartholomew/)
  })

  it('retries once with the checker’s errors and returns the second answer', async () => {
    create
      .mockResolvedValueOnce(reply({ ...goodAnswer, text: 'Too short.', traits: ['calm'] }))
      .mockResolvedValueOnce(reply(goodAnswer))

    const res = await post({ pieces: ['met-2'] })
    expect(res.status).toBe(200)
    expect(readingResponseSchema.parse(await res.json()).reading.name).toBe(goodAnswer.name)

    expect(create).toHaveBeenCalledTimes(2)
    const retry = JSON.stringify(create.mock.calls[1][0].messages)
    expect(retry).toMatch(/15 to 150 words/)
    expect(retry).toMatch(/three to five traits/i)
  })

  it('accepts traits of up to six words and sends a longer one back to be fixed', async () => {
    const roomy = { ...goodAnswer, traits: ['Light that pools in corners', 'soft light', 'calm'] }
    create.mockResolvedValueOnce(reply(roomy))
    let res = await post({ pieces: ['met-2'] })
    expect(res.status).toBe(200)
    expect(readingResponseSchema.parse(await res.json()).reading.traits[0]).toBe('light that pools in corners')

    create.mockReset()
    create
      .mockResolvedValueOnce(reply({ ...goodAnswer, traits: ['a long and winding trait of seven', 'soft light', 'calm'] }))
      .mockResolvedValueOnce(reply(goodAnswer))
    res = await post({ pieces: ['met-2'] })
    expect(res.status).toBe(200)
    expect(JSON.stringify(create.mock.calls[1][0].messages)).toMatch(/one to six words/)
  })

  it('returns the checker’s message when the second answer fails too', async () => {
    create.mockResolvedValueOnce(reply('not json at all')).mockResolvedValueOnce(reply({ ...goodAnswer, fontPairingId: 'pairing-99' }))

    const res = await post({ pieces: ['met-2'] })
    expect(res.status).toBe(502)
    expect(await errorOf(res)).toMatch(/font pairing/i)
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('answers 503 saying the reading is switched off when there is no sign-in or key, or it is rejected', async () => {
    create.mockRejectedValueOnce(new sdk.CredentialsError('Could not resolve authentication method.'))
    let res = await post({ pieces: ['met-1'] })
    expect(res.status).toBe(503)
    expect(await errorOf(res)).toBe(copy.errors.readingSwitchedOff)

    create.mockRejectedValueOnce(
      new sdk.AuthenticationError(401, { error: { type: 'authentication_error', message: 'invalid x-api-key' } }, undefined, new Headers()),
    )
    res = await post({ pieces: ['met-1'] })
    expect(res.status).toBe(503)
    expect(await errorOf(res)).toBe(copy.errors.readingSwitchedOff)
  })

  it('treats a refusal as an error with a plain message and does not retry it', async () => {
    create.mockResolvedValueOnce({
      stop_reason: 'refusal',
      stop_details: { type: 'refusal', category: null, explanation: null },
      content: [],
    })

    const res = await post({ pieces: ['met-1'] })
    expect(res.status).toBe(502)
    expect(await errorOf(res)).toMatch(/declined/i)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('fails with the real message when a piece’s image cannot be fetched from this site', async () => {
    holder.catalog = createCatalog([{ ...artworks[0], thumb: '/art/met-1.webp' }])
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('missing', { status: 404, statusText: 'Not Found' }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await post({ pieces: ['met-1'] })
    expect(res.status).toBe(502)
    expect(await errorOf(res)).toMatch(new RegExp(`${artworks[0].title}.*404`))
    expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost/art/met-1.webp')
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses a request with no pieces', async () => {
    const res = await post({ pieces: [] })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toMatch(/at least one piece/i)
  })

  it('refuses a piece id that is not text with its own plain line', async () => {
    const res = await post({ pieces: [7] })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('The request for the written note could not be read. Please try again.')
    expect(create).not.toHaveBeenCalled()
  })
})
