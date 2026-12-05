import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCatalog } from '@/lib/art/catalog'
import { StackBench } from './StackBench'

export const metadata: Metadata = { title: 'Stack bench', robots: { index: false } }

// A development tool for tuning how the picks stack while a card is made. Production answers 404.
export default function StackBenchPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  const ids = ['met-10497', 'met-448183', 'met-544227', 'met-465937', 'met-50688']
  return <StackBench pieces={getCatalog().byIds(ids)} />
}
