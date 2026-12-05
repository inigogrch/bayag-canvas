'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { CardDetails } from '@/components/flow/CardDetails'
import { DetailsLayout } from '@/components/flow/DetailsLayout'
import { MakingMoment } from '@/components/flow/MakingMoment'
import { leaveMs } from '@/components/flow/PicksBoard'
import { flowConfig } from '@/components/flow/flow.config'
import flowStyles from '@/components/flow/flow.module.css'
import { copy } from '@/content/copy'
import { apiErrorSchema, readingResponseSchema } from '@/lib/contracts/api'
import type { Artwork } from '@/lib/contracts/artwork'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { encodeCardPayload } from '@/lib/card/link'

async function post(url: string, body: unknown): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error(copy.errors.network)
  }
  const json: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new Error(apiErrorSchema.safeParse(json).data?.error.message ?? copy.errors.unexpected)
  return json
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type Phase =
  | { kind: 'details' }
  | { kind: 'making'; error: string | null; cardWithoutNote: TasteCard | null }

// The page after the wall: who the card is from and for, a few lines, then the card is made and opened.
export function CreateCard({ picks }: { picks: Artwork[] }) {
  const router = useRouter()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'details' })
  const run = useRef(0)
  // Resolves once the front piece has painted itself in, so the card opens only after that.
  const painted = useRef<{ done: boolean; wake: (() => void) | null }>({ done: false, wake: null })
  const onPainted = () => {
    painted.current.done = true
    painted.current.wake?.()
  }
  const paintingFinished = () =>
    new Promise<void>((resolve) => {
      if (painted.current.done) return resolve()
      painted.current.wake = resolve
      // Never strand anyone on this page if the painting cannot report back.
      setTimeout(resolve, 9000)
    })

  const [leaving, setLeaving] = useState(false)
  const linkFor = (card: TasteCard) => `/c/${encodeCardPayload(card)}`
  const open = (card: TasteCard) => router.push(linkFor(card))

  async function makeCard() {
    const id = ++run.current
    painted.current = { done: false, wake: null }
    setLeaving(false)
    setPhase({ kind: 'making', error: null, cardWithoutNote: null })
    const started = Date.now()
    const ids = picks.map((piece) => piece.id)
    let card: TasteCard
    try {
      // The card route checks the shape; the link encoder re-checks what it carries.
      card = (await post('/api/card', { pieces: ids, from: from.trim() || undefined, to: to.trim() || undefined, message: message.trim() || undefined })) as TasteCard
    } catch (error) {
      if (run.current === id) setPhase({ kind: 'making', error: (error as Error).message, cardWithoutNote: null })
      return
    }
    try {
      const reading = readingResponseSchema.safeParse(await post('/api/card/reading', { pieces: ids }))
      if (!reading.success) throw new Error(copy.errors.unexpected)
      card = { ...card, reading: reading.data.reading, fonts: reading.data.fonts }
    } catch (error) {
      if (run.current === id) setPhase({ kind: 'making', error: (error as Error).message, cardWithoutNote: card })
      return
    }
    // Load the card's page now, so it is ready the moment the stack has left.
    router.prefetch(linkFor(card))
    await wait(Math.max(0, flowConfig.minMakingMs - (Date.now() - started)))
    await paintingFinished()
    if (run.current !== id) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setLeaving(true)
    await wait(reduced ? 0 : leaveMs(picks.length))
    if (run.current === id) open(card)
  }

  // While the card is being made (and nothing has failed), the form steps away and the pieces gather.
  const gathering = phase.kind === 'making' && !phase.error
  const status = to.trim() ? `Creating a card for ${to.trim()}` : 'Creating your card'

  return (
    <DetailsLayout picks={picks} mode={gathering ? (leaving ? 'leaving' : 'making') : 'details'} status={status} onPainted={onPainted}>
      {phase.kind === 'details' ? (
        <CardDetails
          picks={[]}
          from={from}
          to={to}
          message={message}
          onFromChange={setFrom}
          onToChange={setTo}
          onMessageChange={setMessage}
          onSubmit={makeCard}
          onBack={() => router.push('/')}
        />
      ) : (
        <>
          <MakingMoment picks={[]} from={from} to={to} error={phase.error} onRetry={makeCard} />
          {phase.cardWithoutNote && (
            <button type="button" className={flowStyles.button} style={{ justifySelf: 'start' }} onClick={() => open(phase.cardWithoutNote!)}>
              Open the card without the note
            </button>
          )}
        </>
      )}
    </DetailsLayout>
  )
}

// No pieces came with the link: nothing to make a card from.
export function NothingPicked() {
  return (
    <div className={flowStyles.panelBody} style={{ margin: '20vh auto', padding: '0 16px' }}>
      <h1>Pick a piece first</h1>
      <p className={flowStyles.dim}>A card is made from one to five pieces from the museum.</p>
      <Link href="/" className={`${flowStyles.button} ${flowStyles.primary}`} style={{ justifySelf: 'start', textDecoration: 'none' }}>
        Go to the museum
      </Link>
    </div>
  )
}
