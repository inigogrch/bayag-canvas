'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { FlowStage } from '@/components/flow/FlowStage'
import { copy } from '@/content/copy'
import type { FlowActions, FlowView, FoldState, ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import type { OpenedCard } from '@/lib/card/open'
import { postReading } from '@/lib/flow/requests'
import { forgetPicks } from '@/lib/picks'
import styles from './SharedCard.module.css'

const noSubscription = () => () => {}
const nothing = () => {}

// A card opened from its link, shown on the designer's card step: its own fold state, no flow store.
function OpenCard({ card: linked }: { card: TasteCard }) {
  const router = useRouter()
  const [card, setCard] = useState(linked)
  const [fold, setFold] = useState<FoldState>('closed')
  const [reading, setReading] = useState<ReadingStatus>(
    linked.reading ? { status: 'ready' } : { status: 'failed', message: copy.sharedCard.noNote },
  )
  // This page's own address is only known in the browser; the server and the first paint have none.
  const shareUrl = useSyncExternalStore(
    noSubscription,
    () => window.location.href,
    () => null,
  )

  // Only the piece ids are sent, never the names on the card.
  async function retryReading() {
    if (reading.status === 'pending') return
    setReading({ status: 'pending' })
    const reply = await postReading({ pieces: card.pieces.map((piece) => piece.id) })
    if (!reply.ok) {
      setReading({ status: 'failed', message: reply.message })
      return
    }
    setCard((current) => ({ ...current, reading: reply.value.reading, fonts: reply.value.fonts }))
    setReading({ status: 'ready' })
  }

  const toMuseum = () => router.push('/')
  // Starting over clears the wall's picks; going back to the museum keeps them. The app can keep a wall it
  // already showed alive in memory, picks and all, so starting over loads the wall afresh instead.
  const startOver = () => {
    forgetPicks()
    window.location.assign('/')
  }
  // Only the card step's actions can be reached here; the rest belong to steps this page never shows.
  const actions: FlowActions = {
    removePick: nothing,
    clearPicks: nothing,
    startCard: nothing,
    setFrom: nothing,
    setTo: nothing,
    setMessage: nothing,
    backToPicking: nothing,
    backToDetails: nothing,
    makeCard: nothing,
    retryReading: () => void retryReading(),
    openCard: () => setFold('open'),
    closeCard: () => setFold('closed'),
    flipCard: () => setFold((current) => (current === 'open' ? 'back' : 'open')),
    backToMuseum: toMuseum,
    startOver,
  }

  const view: FlowView = {
    step: 'card',
    picks: card.pieces,
    maxPicks: 5,
    pickNotice: null,
    from: card.from ?? '',
    to: card.to ?? '',
    message: card.message ?? '',
    card,
    shareUrl,
    cardError: null,
    reading,
    fold,
    actions,
  }

  return <FlowStage view={view} museum={null} />
}

export function SharedCard({ opened }: { opened: OpenedCard }) {
  if (opened.ok) return <OpenCard card={opened.card} />
  return (
    <div className={styles.problem}>
      <div role="alert">
        <h1 className={styles.heading}>{copy.sharedCard.cannotOpen}</h1>
        <p className={styles.message}>{opened.message}</p>
      </div>
      <Link href="/" className={styles.primary}>
        {copy.sharedCard.toMuseum}
      </Link>
    </div>
  )
}
