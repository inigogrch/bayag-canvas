'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CardScene } from '@/components/card/CardScene'
import { copy } from '@/content/copy'
import { apiErrorSchema, readingResponseSchema, type ReadingResponse } from '@/lib/contracts/api'
import type { FoldState, ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import type { OpenedCard } from '@/lib/card/open'
import styles from './SharedCard.module.css'

const NO_NOTE = 'This card was sent before its note was written.'

// Asks for the written note. Only the piece ids are sent, never the names on the card.
async function requestReading(card: TasteCard): Promise<ReadingResponse> {
  let response: Response
  try {
    response = await fetch('/api/card/reading', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pieces: card.pieces.map((piece) => piece.id) }),
    })
  } catch {
    throw new Error(copy.errors.network)
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new Error(apiErrorSchema.safeParse(body).data?.error.message ?? copy.errors.unexpected)
  const parsed = readingResponseSchema.safeParse(body)
  if (!parsed.success) throw new Error(copy.errors.unexpected)
  return parsed.data
}

// A card opened from its link: its own fold state, no flow store.
function OpenCard({ card: linked }: { card: TasteCard }) {
  const [card, setCard] = useState(linked)
  const [fold, setFold] = useState<FoldState>('closed')
  const [reading, setReading] = useState<ReadingStatus>(
    linked.reading ? { status: 'ready' } : { status: 'failed', message: NO_NOTE },
  )

  async function retryReading() {
    if (reading.status === 'pending') return
    setReading({ status: 'pending' })
    try {
      const result = await requestReading(card)
      setCard((current) => ({ ...current, reading: result.reading, fonts: result.fonts }))
      setReading({ status: 'ready' })
    } catch (error) {
      setReading({ status: 'failed', message: error instanceof Error ? error.message : copy.errors.unexpected })
    }
  }

  return (
    <>
      <div className={styles.scene}>
        <CardScene
          card={card}
          fold={fold}
          reading={reading}
          onOpen={() => setFold('open')}
          onClose={() => setFold('closed')}
          onFlip={() => setFold((current) => (current === 'open' ? 'back' : 'open'))}
          onRetryReading={retryReading}
        />
      </div>
      <div className={styles.actions}>
        <Link href="/" className={styles.primary}>
          Make your own
        </Link>
      </div>
    </>
  )
}

export function SharedCard({ opened }: { opened: OpenedCard }) {
  if (opened.ok) return <OpenCard card={opened.card} />
  return (
    <div className={styles.problem}>
      <div role="alert">
        <h1 className={styles.heading}>This card cannot be opened</h1>
        <p className={styles.message}>{opened.message}</p>
      </div>
      <Link href="/" className={styles.primary}>
        Go to the museum
      </Link>
    </div>
  )
}
