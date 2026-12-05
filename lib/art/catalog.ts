import { z } from 'zod'
import { artworkSchema, type Artwork } from '@/lib/contracts/artwork'
import type { ArtworkPage } from '@/lib/contracts/api'
import catalogFile from '@/data/catalog/met-highlights.json'

export interface Catalog {
  readonly total: number
  // Any page >= 0 is wrapped modulo the page count, and the response reports the wrapped index.
  // A non-empty catalog always fills a page with exactly `size` items: item indexes wrap modulo
  // the total, so a short last page, or a catalog smaller than one page, goes round again.
  page(page: number, size: number): ArtworkPage
  // The pieces with these ids, in the order asked; unknown ids are left out.
  byIds(ids: readonly string[]): Artwork[]
}

export function createCatalog(items: readonly Artwork[]): Catalog {
  const byId = new Map(items.map((a) => [a.id, a]))
  const total = items.length

  return {
    total,
    page(page, size) {
      if (total === 0) return { items: [], page: 0, size, pageCount: 0, total }
      const pageCount = Math.ceil(total / size)
      const wrapped = page % pageCount
      const start = wrapped * size
      const pageItems = Array.from({ length: size }, (_, i) => items[(start + i) % total])
      return { items: pageItems, page: wrapped, size, pageCount, total }
    },
    byIds(ids) {
      return ids.flatMap((id) => {
        const artwork = byId.get(id)
        return artwork ? [artwork] : []
      })
    },
  }
}

export const catalogFileSchema = z.object({ items: z.array(artworkSchema) })

let defaultCatalog: Catalog | null = null

// The catalog built from data/catalog/met-highlights.json, bundled with the app
// (nothing is read from disk at request time). Checked once, on first use.
export function getCatalog(): Catalog {
  defaultCatalog ??= createCatalog(catalogFileSchema.parse(catalogFile).items)
  return defaultCatalog
}
