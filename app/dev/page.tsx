import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Bench } from './Bench'

export const metadata: Metadata = { title: 'Component bench', robots: { index: false } }

// The component bench: every component stub in each of its states, from the shared fixtures.
// A development tool only; production answers 404.
export default function DevPage() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <Bench />
}
