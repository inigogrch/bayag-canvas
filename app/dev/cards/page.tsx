import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCatalog } from '@/lib/art/catalog'
import { CardsLab } from './CardsLab'

export const metadata: Metadata = { title: 'Cards lab', robots: { index: false } }

// A development tool for tuning how the cards spread out of the envelope. Production answers 404.
export default function CardsLabPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  const catalog = getCatalog()
  const all = catalog.page(0, catalog.total).items
  // An even spread across the catalog, so seeds draw from every department.
  const step = Math.max(1, Math.floor(all.length / 90))
  const pool = all.filter((_, i) => i % step === 0).slice(0, 90)
  return <CardsLab pool={pool} />
}
