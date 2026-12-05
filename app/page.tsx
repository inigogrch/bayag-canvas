import { getCatalog } from '@/lib/art/catalog'
import type { CanvasPiece } from '@/components/museum/canvas'
import { MuseumWall } from '@/containers/MuseumWall'
import { MuseumStatus } from '@/components/museum/MuseumStatus'
import { copy } from '@/content/copy'

// The museum: every piece in the catalog, on an endless wall. Only what the wall draws is sent.
export default function Home() {
  const catalog = getCatalog()
  if (catalog.total === 0) {
    return (
      <main>
        <MuseumStatus status="error" message={copy.errors.catalogNotBuilt} onRetry={null} />
      </main>
    )
  }
  const pieces: CanvasPiece[] = catalog.page(0, catalog.total).items.map(({ id, source, kind, title, artist, dateText, thumb, width, height, colors }) => ({
    id, source, kind, title, artist, dateText, thumb, width, height, colors,
  }))
  return (
    <main>
      <MuseumWall pieces={pieces} />
    </main>
  )
}
