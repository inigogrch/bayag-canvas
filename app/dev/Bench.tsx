'use client'

import { useState, type ReactNode } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import type { FlowActions, FlowStep, FlowView, FoldState, ReadingStatus } from '@/lib/contracts/flow'
import { ArtTile } from '@/components/museum/ArtTile'
import { TilePlaceholder } from '@/components/museum/TilePlaceholder'
import { PieceLabel } from '@/components/museum/PieceLabel'
import { PickTray } from '@/components/museum/PickTray'
import { MuseumStatus } from '@/components/museum/MuseumStatus'
import { CardDetails } from '@/components/flow/CardDetails'
import { MakingMoment } from '@/components/flow/MakingMoment'
import { FlowStage } from '@/components/flow/FlowStage'
import { CardScene } from '@/components/card/CardScene'
import { Envelope, ENVELOPE_SIZE } from '@/components/envelope/Envelope'
import { FitToSpace } from '@/components/envelope/FitToSpace'
import { CardSpread } from '@/components/cards/CardSpread'
import { cardsConfig } from '@/components/cards/cards.config'
import { copy } from '@/content/copy'
import { artworks } from '@/tests/fixtures/artworks'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import styles from './bench.module.css'

const MAX_PICKS = 5
const noop = () => {}

type ReadingChoice = 'ready' | 'pending' | 'failed'

const foldChoices: { value: FoldState; label: string }[] = [
  { value: 'closed', label: 'Closed' },
  { value: 'open', label: 'Open' },
  { value: 'back', label: 'Turned over' },
]

const readingChoices: { value: ReadingChoice; label: string }[] = [
  { value: 'ready', label: 'Note written' },
  { value: 'pending', label: 'Note still being written' },
  { value: 'failed', label: 'Note failed' },
]

const stepChoices: { value: FlowStep; label: string }[] = [
  { value: 'museum', label: 'Picking' },
  { value: 'details', label: 'Details' },
  { value: 'making', label: 'Making' },
  { value: 'card', label: 'Card' },
]

function readingStatus(choice: ReadingChoice): ReadingStatus {
  if (choice === 'failed') return { status: 'failed', message: 'The note took too long to write. Please try again.' }
  return { status: choice }
}

function cardFor(choice: ReadingChoice) {
  return choice === 'ready' ? sampleCard() : sampleCardWithoutReading()
}

function Choice<T extends string>({ legend, name, value, options, onChange }: {
  legend: string
  name: string
  value: T
  options: { value: T; label: string }[]
  onChange(value: T): void
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

function State({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className={styles.state}>
      {children}
      <p className={styles.caption}>{caption}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function Bench() {
  // Live tray and details
  const [picks, setPicks] = useState<Artwork[]>(artworks.slice(0, 2))
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')

  // Card scene
  const [fold, setFold] = useState<FoldState>('closed')
  const [reading, setReading] = useState<ReadingChoice>('ready')

  // Envelope
  const [envelopeOpen, setEnvelopeOpen] = useState(false)
  const [envelopeNames, setEnvelopeNames] = useState<'both' | 'none'>('both')

  // Card spread
  const [spreadOpen, setSpreadOpen] = useState(false)
  const [spreadReading, setSpreadReading] = useState<'ready' | 'failed'>('ready')

  // Flow stage
  const [step, setStep] = useState<FlowStep>('museum')
  const [stageFold, setStageFold] = useState<FoldState>('closed')

  const togglePick = (artwork: Artwork) =>
    setPicks((current) =>
      current.some((p) => p.id === artwork.id)
        ? current.filter((p) => p.id !== artwork.id)
        : current.length < MAX_PICKS ? [...current, artwork] : current,
    )

  const actions: FlowActions = {
    removePick: (id) => setPicks((current) => current.filter((p) => p.id !== id)),
    clearPicks: () => setPicks([]),
    startCard: () => setStep('details'),
    setFrom,
    setTo,
    setMessage,
    backToPicking: () => setStep('museum'),
    backToDetails: () => setStep('details'),
    makeCard: () => setStep('card'),
    retryReading: noop,
    openCard: () => setStageFold('open'),
    closeCard: () => setStageFold('closed'),
    flipCard: () => setStageFold((f) => (f === 'open' ? 'back' : 'open')),
    backToMuseum: () => setStep('museum'),
    startOver: () => {
      setPicks([])
      setFrom('')
      setTo('')
      setMessage('')
      setStep('museum')
    },
  }

  const stageView: FlowView = {
    step,
    picks,
    maxPicks: MAX_PICKS,
    pickNotice: null,
    from,
    to,
    message,
    card: step === 'card' ? sampleCard() : null,
    shareUrl: step === 'card' ? 'https://museum-card.example/c/sample-link' : null,
    cardError: null,
    reading: step === 'card' ? { status: 'ready' } : step === 'making' ? { status: 'pending' } : { status: 'idle' },
    fold: stageFold,
    actions,
  }

  const fakeMuseum = (
    <div className={styles.fakeMuseum}>
      {artworks.map((artwork) => (
        // eslint-disable-next-line @next/next/no-img-element -- fixture thumbnail
        <img key={artwork.id} src={artwork.thumb} alt={artwork.title} />
      ))}
    </div>
  )

  return (
    <main className={styles.bench}>
      <h1>Component bench</h1>

      <Section title="Art tile">
        <div className={styles.row}>
          <State caption="Not picked; click to pick">
            <div className={styles.cell}>
              <ArtTile
                artwork={artworks[0]}
                picked={picks.some((p) => p.id === artworks[0].id)}
                pickNumber={picks.findIndex((p) => p.id === artworks[0].id) + 1 || null}
                canPick={picks.length < MAX_PICKS}
                active={false}
                controls={{ onClick: () => togglePick(artworks[0]) }}
              />
            </div>
          </State>
          <State caption="Picked, second pick">
            <div className={styles.cell}>
              <ArtTile artwork={artworks[1]} picked pickNumber={2} canPick active={false} controls={{}} />
            </div>
          </State>
          <State caption="Active (keyboard focus in the grid)">
            <div className={styles.cell}>
              <ArtTile artwork={artworks[2]} picked={false} pickNumber={null} canPick active controls={{}} />
            </div>
          </State>
          <State caption="Cannot be picked: five already chosen">
            <div className={styles.cell}>
              <ArtTile artwork={artworks[3]} picked={false} pickNumber={null} canPick={false} active={false} controls={{}} />
            </div>
          </State>
          <State caption="Placeholder: piece not loaded yet">
            <div className={styles.cell}>
              <TilePlaceholder />
            </div>
          </State>
        </div>
      </Section>

      <Section title="Piece label">
        <div className={styles.row}>
          <State caption="With artist and date">
            <PieceLabel artwork={artworks[0]} />
          </State>
          <State caption="No artist on record">
            <PieceLabel artwork={artworks[2]} />
          </State>
          <State caption="No active piece (renders nothing)">
            <PieceLabel artwork={null} />
          </State>
        </div>
      </Section>

      <Section title="Pick tray">
        <div className={styles.row}>
          <State caption="Live: remove, clear and pick again above">
            <PickTray picks={picks} max={MAX_PICKS} notice={null} onRemove={actions.removePick} onClear={actions.clearPicks} onMakeCard={noop} />
          </State>
          <State caption="Empty">
            <PickTray picks={[]} max={MAX_PICKS} notice={null} onRemove={noop} onClear={noop} onMakeCard={noop} />
          </State>
          <State caption="Full, after a refused sixth pick">
            <PickTray picks={artworks.slice(0, 5)} max={MAX_PICKS} notice={copy.picks.limitReached} onRemove={noop} onClear={noop} onMakeCard={noop} />
          </State>
        </div>
      </Section>

      <Section title="Museum status">
        <div className={styles.row}>
          <State caption="Loading">
            <MuseumStatus status="loading" message={null} onRetry={null} />
          </State>
          <State caption="Failed, with a retry">
            <MuseumStatus status="error" message={copy.errors.network} onRetry={noop} />
          </State>
          <State caption="Failed, nothing to retry">
            <MuseumStatus status="error" message={copy.errors.catalogNotBuilt} onRetry={null} />
          </State>
        </div>
      </Section>

      <Section title="Card details">
        <State caption="Live: type to see the fields fill">
          <CardDetails
            picks={picks.length > 0 ? picks : artworks.slice(0, 1)}
            from={from}
            to={to}
            message={message}
            onFromChange={setFrom}
            onToChange={setTo}
            onMessageChange={setMessage}
            onSubmit={noop}
            onBack={noop}
          />
        </State>
      </Section>

      <Section title="Making moment">
        <div className={styles.row}>
          <State caption="Making, with a name">
            <MakingMoment picks={artworks.slice(0, 3)} from="Ana" to="Sam" error={null} onRetry={noop} onBack={noop} />
          </State>
          <State caption="Building the card failed">
            <MakingMoment picks={artworks.slice(0, 3)} from="" to="" error={copy.errors.unexpected} onRetry={noop} onBack={noop} />
          </State>
        </div>
      </Section>

      <Section title="Card">
        <div className={styles.controls}>
          <Choice<FoldState> legend="Fold" name="card-fold" value={fold} options={foldChoices} onChange={setFold} />
          <Choice<ReadingChoice> legend="Note" name="card-reading" value={reading} options={readingChoices} onChange={setReading} />
        </div>
        <div className={styles.cardBox}>
          <CardScene
            card={cardFor(reading)}
            fold={fold}
            reading={readingStatus(reading)}
            onOpen={() => setFold('open')}
            onClose={() => setFold('closed')}
            onFlip={() => setFold((f) => (f === 'open' ? 'back' : 'open'))}
            onRetryReading={() => setReading('ready')}
          />
        </div>
      </Section>

      <Section title="Envelope">
        <div className={styles.controls}>
          <Choice<'closed' | 'open'>
            legend="Envelope"
            name="envelope-open"
            value={envelopeOpen ? 'open' : 'closed'}
            options={[{ value: 'closed', label: 'Sealed (click it to open)' }, { value: 'open', label: 'Open' }]}
            onChange={(v) => setEnvelopeOpen(v === 'open')}
          />
          <Choice<'both' | 'none'>
            legend="Names"
            name="envelope-names"
            value={envelopeNames}
            options={[{ value: 'both', label: 'From and to' }, { value: 'none', label: 'No names' }]}
            onChange={setEnvelopeNames}
          />
        </div>
        <div className={styles.envelopeBox}>
          <FitToSpace width={ENVELOPE_SIZE.width} height={ENVELOPE_SIZE.height}>
            <Envelope
              open={envelopeOpen}
              onOpen={() => setEnvelopeOpen(true)}
              to={envelopeNames === 'both' ? 'Ada' : null}
              from={envelopeNames === 'both' ? 'Sam' : null}
              titles={sampleCard().pieces.map((p) => p.title)}
              sources={sampleCard().pieces.map((p) => p.source)}
            >
              <CardScene
                card={sampleCard()}
                fold="open"
                reading={{ status: 'ready' }}
                onOpen={noop}
                onClose={() => setEnvelopeOpen(false)}
                onFlip={noop}
                onRetryReading={noop}
              />
            </Envelope>
          </FitToSpace>
        </div>
      </Section>

      <Section title="Card spread">
        <p className={styles.caption}>
          The envelope and the cards inside it, with the saved settings. Tune them at <a href="/dev/cards">/dev/cards</a>.
        </p>
        <div className={styles.controls}>
          <Choice<'closed' | 'open'>
            legend="Envelope"
            name="spread-open"
            value={spreadOpen ? 'open' : 'closed'}
            options={[{ value: 'closed', label: 'Sealed (click it to open)' }, { value: 'open', label: 'Cards out' }]}
            onChange={(v) => setSpreadOpen(v === 'open')}
          />
          <Choice<'ready' | 'failed'>
            legend="Note"
            name="spread-reading"
            value={spreadReading}
            options={[{ value: 'ready', label: 'Note written' }, { value: 'failed', label: 'Note failed' }]}
            onChange={setSpreadReading}
          />
        </div>
        <div className={styles.envelopeBox}>
          <CardSpread
            card={spreadReading === 'ready' ? sampleCard() : sampleCardWithoutReading()}
            readingError={spreadReading === 'failed' ? 'The note took too long to write. Please try again.' : null}
            open={spreadOpen}
            onOpen={() => setSpreadOpen(true)}
            config={cardsConfig}
          />
        </div>
      </Section>

      <Section title="Flow stage">
        <div className={styles.controls}>
          <Choice<FlowStep> legend="Step" name="stage-step" value={step} options={stepChoices} onChange={setStep} />
        </div>
        <div className={styles.stageFrame}>
          <FlowStage view={stageView} museum={fakeMuseum} />
        </div>
      </Section>
    </main>
  )
}
