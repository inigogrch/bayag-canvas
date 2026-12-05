import type { Metadata } from 'next'
import { Suspense } from 'react'
import { copy } from '@/content/copy'
import { SharedCard } from '@/containers/SharedCard'
import styles from '@/containers/SharedCard.module.css'
import { getCatalog } from '@/lib/art/catalog'
import { openCardLink } from '@/lib/card/open'

export const metadata: Metadata = {
  title: 'A card from Museum Card',
}

// A card opened from its link. The payload is only known at request time, so it is read inside the
// Suspense boundary and the rest of the page stays in the static shell.
export default function SharedCardPage({ params }: PageProps<'/c/[payload]'>) {
  return (
    <main>
      <Suspense fallback={<p role="status" className={styles.status}>{copy.sharedCard.opening}</p>}>
        {params.then(({ payload }) => (
          <SharedCard opened={openCardLink(payload, getCatalog())} />
        ))}
      </Suspense>
    </main>
  )
}
