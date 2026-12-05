import type { Metadata } from 'next'
import { Suspense } from 'react'
import { copy } from '@/content/copy'
import { SharedCard } from '@/containers/SharedCard'
import styles from '@/containers/SharedCard.module.css'
import { getCatalog } from '@/lib/art/catalog'
import { cardLinkMeta } from '@/lib/card/meta'
import { openCardLink } from '@/lib/card/open'

// The card arrives as the rest of the address, in one piece or several (see lib/card/link.ts for why
// it is cut up). Either way the pieces are joined back into one payload here.

// A pasted link is named after the card it carries. The payload is request data, so this metadata
// streams with the card below rather than joining the static shell.
export async function generateMetadata({ params }: PageProps<'/c/[...payload]'>): Promise<Metadata> {
  const { payload } = await params
  const { title, description } = cardLinkMeta(payload.join(''))
  return { title, description, openGraph: { title, description } }
}

// A card opened from its link. The payload is only known at request time, so it is read inside the
// Suspense boundary and the rest of the page stays in the static shell.
export default function SharedCardPage({ params }: PageProps<'/c/[...payload]'>) {
  return (
    <main>
      {/* The card arrives straight after the create page's stack fades out, so the wait is heard, not seen. */}
      <Suspense fallback={<p role="status" className={styles.visuallyHidden}>{copy.sharedCard.opening}</p>}>
        {params.then(({ payload }) => (
          <SharedCard opened={openCardLink(payload.join(''), getCatalog())} />
        ))}
      </Suspense>
    </main>
  )
}
