import { beforeEach, describe, expect, it, vi } from 'vitest'
import { artworks } from '@/tests/fixtures/artworks'
import { apiErrorSchema } from '@/lib/contracts/api'
import { tasteCardSchema } from '@/lib/contracts/taste-card'
import { createCatalog, type Catalog } from '@/lib/art/catalog'

const holder: { catalog: Catalog } = { catalog: createCatalog([]) }

vi.mock('@/lib/art/catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/art/catalog')>()
  return { ...actual, getCatalog: () => holder.catalog }
})

const { POST } = await import('./route')

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/card', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )

async function errorOf(res: Response): Promise<string> {
  return apiErrorSchema.parse(await res.json()).error.message
}

describe('POST /api/card', () => {
  beforeEach(() => {
    holder.catalog = createCatalog(artworks)
  })

  it('turns the chosen pieces and names into a card with no reading yet', async () => {
    const res = await post({ pieces: ['met-4', 'met-2'], from: ' Ana ', to: '', message: 'For the walk home.' })
    expect(res.status).toBe(200)
    const card = tasteCardSchema.parse(await res.json())
    expect(card.pieces.map((p) => p.id)).toEqual(['met-4', 'met-2'])
    expect(card).toMatchObject({ id: 'card-met-4-met-2', reading: null, from: 'Ana', to: null, message: 'For the walk home.' })
  })

  it.each([
    [{ pieces: [] }, /at least one piece/i],
    [{}, /at least one piece/i],
    [{ pieces: ['met-1', 'met-2', 'met-3', 'met-4', 'met-5', 'met-6'] }, /at most five/i],
    [{ pieces: ['met-1', 'met-1'] }, /only once/i],
  ])('refuses %j with a message a person can act on', async (body, message) => {
    const res = await post(body)
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toMatch(message)
  })

  it('refuses a body that is not JSON or has the wrong shape', async () => {
    for (const body of ['not json', JSON.stringify(null), JSON.stringify({ pieces: ['met-1'], from: 7 }), JSON.stringify({ pieces: [7] })]) {
      const res = await post(body)
      expect(res.status).toBe(400)
      expect(await errorOf(res)).toMatch(/try again/i)
    }
  })

  it('says how many chosen pieces are no longer in the museum', async () => {
    let res = await post({ pieces: ['met-1', 'met-404', 'met-405'] })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('2 of the 3 pieces you chose are no longer in the museum. Pick again.')

    res = await post({ pieces: ['met-404'] })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('The piece you chose is no longer in the museum. Pick again.')
  })

  it('answers 503 when the catalog has not been built', async () => {
    holder.catalog = createCatalog([])
    const res = await post({ pieces: ['met-1'] })
    expect(res.status).toBe(503)
    expect(await errorOf(res)).toMatch(/catalog has not been built/i)
  })
})
