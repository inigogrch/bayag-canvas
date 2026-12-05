import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCatalog } from '@/lib/art/catalog'
import { PaintBench } from './PaintBench'

export const metadata: Metadata = { title: 'Paint bench', robots: { index: false } }

// A development tool for tuning the painterly loading effect. Production answers 404.
export default function PaintBenchPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  const catalog = getCatalog()
  const ids = ['met-10497', 'met-448183', 'met-544227', 'met-465937', 'met-50688', 'met-436440']
  return <PaintBench pieces={catalog.byIds(ids)} />
}
