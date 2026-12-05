import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleArtworks } from '@/tests/fixtures/artworks'
import { artworkPageSchema } from '@/lib/contracts/api'
import { createCatalog, type Catalog } from '@/lib/art/catalog'

const holder: { catalog: Catalog } = { catalog: createCatalog([]) }

vi.mock('@/lib/art/catalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/art/catalog')>()
  return { ...actual, getCatalog: () => holder.catalog }
})

const { GET } = await import('./route')

const get = (query: string) => GET(new Request(`http://localhost/api/artworks${query}`))

describe('GET /api/artworks', () => {
  beforeEach(() => {
    holder.catalog = createCatalog(sampleArtworks(70))
  })

  it('returns the first page of 30 by default', async () => {
    const res = await get('')
    expect(res.status).toBe(200)
    const body = artworkPageSchema.parse(await res.json())
    expect(body).toMatchObject({ page: 0, size: 30, pageCount: 3, total: 70 })
    expect(body.items).toHaveLength(30)
  })

  it('wraps a page past the end and keeps the page full', async () => {
    const body = artworkPageSchema.parse(await (await get('?page=5&size=30')).json())
    expect(body.page).toBe(2)
    expect(body.items.map((a) => a.id).slice(-1)).toEqual(['met-20'])
  })

  it.each(['?size=0', '?size=61', '?page=-1', '?page=abc', '?size=2.5'])('rejects %s with a readable message', async (query) => {
    const res = await get(query)
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(typeof body.error.message).toBe('string')
    expect(body.error.message.length).toBeGreaterThan(0)
  })

  it('answers 503 when the catalog has not been built', async () => {
    holder.catalog = createCatalog([])
    const res = await get('')
    expect(res.status).toBe(503)
    expect((await res.json()).error.message).toMatch(/catalog has not been built/i)
  })
})
