import { describe, expect, it } from 'vitest'
import metFile from '@/data/catalog/met-highlights.json'
import momaFile from '@/data/catalog/moma-modern.json'
import { sampleArtworks, sampleMomaArtwork } from '@/tests/fixtures/artworks'
import { createCatalog, getCatalog, mixMuseums } from './catalog'

const ids = (items: { id: string }[]) => items.map((a) => a.id)

describe('createCatalog', () => {
  const catalog = createCatalog(sampleArtworks(7))

  it('serves pages of exactly size items', () => {
    expect(catalog.total).toBe(7)
    expect(catalog.page(0, 3)).toMatchObject({ page: 0, size: 3, pageCount: 3, total: 7 })
    expect(ids(catalog.page(0, 3).items)).toEqual(['met-1', 'met-2', 'met-3'])
    expect(ids(catalog.page(2, 3).items)).toEqual(['met-7', 'met-1', 'met-2'])
  })

  it('wraps any page number modulo the page count', () => {
    expect(catalog.page(5, 3).page).toBe(2)
    expect(ids(catalog.page(5, 3).items)).toEqual(ids(catalog.page(2, 3).items))
  })

  it('fills a page by going round again when the catalog is smaller than one page', () => {
    const page = catalog.page(4, 30)
    expect(page).toMatchObject({ page: 0, size: 30, pageCount: 1, total: 7 })
    expect(page.items).toHaveLength(30)
    expect(ids(page.items).slice(0, 9)).toEqual(['met-1', 'met-2', 'met-3', 'met-4', 'met-5', 'met-6', 'met-7', 'met-1', 'met-2'])
  })

  it('fills a short last page from the start of the catalog', () => {
    const page = createCatalog(sampleArtworks(5)).page(1, 4)
    expect(page).toMatchObject({ page: 1, size: 4, pageCount: 2, total: 5 })
    expect(ids(page.items)).toEqual(['met-5', 'met-1', 'met-2', 'met-3'])
  })

  it('handles an empty catalog without dividing by zero', () => {
    expect(createCatalog([]).page(3, 30)).toEqual({ items: [], page: 0, size: 30, pageCount: 0, total: 0 })
  })

  it('finds pieces by id in the order asked, skipping unknown ids', () => {
    expect(ids(catalog.byIds(['met-5', 'met-404', 'met-2']))).toEqual(['met-5', 'met-2'])
  })
})

describe('mixMuseums', () => {
  const met = sampleArtworks(40)
  const moma = Array.from({ length: 40 }, (_, i) => sampleMomaArtwork(i + 1))

  it('keeps every piece of both museums exactly once', () => {
    const mixed = mixMuseums(met, moma)
    expect(mixed).toHaveLength(80)
    expect(new Set(ids(mixed))).toEqual(new Set([...ids(met), ...ids(moma)]))
  })

  it('mixes the two museums through the list rather than one after the other', () => {
    const sources = mixMuseums(met, moma).map((a) => a.source)
    for (let start = 0; start < 80; start += 20) {
      expect(new Set(sources.slice(start, start + 20))).toEqual(new Set(['met', 'moma']))
    }
  })

  it('gives the same order every time', () => {
    expect(ids(mixMuseums(met, moma))).toEqual(ids(mixMuseums(structuredClone(met), structuredClone(moma))))
  })
})

describe('getCatalog', () => {
  const catalog = getCatalog()

  it('serves the pieces of both museums, mixed from the first page', () => {
    expect(catalog.total).toBe(metFile.items.length + momaFile.items.length)
    expect(new Set(catalog.page(0, 30).items.map((a) => a.source))).toEqual(new Set(['met', 'moma']))
  })

  it('finds pieces of either museum by id', () => {
    const [met, moma] = [metFile.items[0].id, momaFile.items[0].id]
    expect(ids(catalog.byIds([moma, met]))).toEqual([moma, met])
  })
})
