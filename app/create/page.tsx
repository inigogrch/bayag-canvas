import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CreateCard, NothingPicked } from '@/containers/CreateCard'
import { getCatalog } from '@/lib/art/catalog'

export const metadata: Metadata = {
  title: 'Make your card · Bayag Canvas',
}

const MAX_PICKS = 5

function picksFrom(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value.join(',') : (value ?? '')
  const ids = [...new Set(raw.split(',').map((id) => id.trim()).filter(Boolean))].slice(0, MAX_PICKS)
  return getCatalog().byIds(ids)
}

// The picks arrive in the address (/create?pieces=a,b,c), so a refresh keeps them.
export default function CreatePage({ searchParams }: PageProps<'/create'>) {
  return (
    <main>
      <Suspense fallback={null}>
        {searchParams.then(({ pieces }) => {
          const picks = picksFrom(pieces)
          return picks.length > 0 ? <CreateCard picks={picks} /> : <NothingPicked />
        })}
      </Suspense>
    </main>
  )
}
