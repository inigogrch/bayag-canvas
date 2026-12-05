import { describe, expect, it } from 'vitest'
import { sampleArtworks } from '@/tests/fixtures/artworks'
import { createCatalog } from './catalog'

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
