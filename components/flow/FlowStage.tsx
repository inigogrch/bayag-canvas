import type { ReactNode } from 'react'
import type { FlowView } from '@/lib/contracts/flow'
import { PickTray } from '@/components/museum/PickTray'
import { CardScene } from '@/components/card/CardScene'
import { Envelope, ENVELOPE_SIZE } from '@/components/envelope/Envelope'
import { FitToSpace } from '@/components/envelope/FitToSpace'
import { CardDetails } from './CardDetails'
import { MakingMoment } from './MakingMoment'
import styles from './flow.module.css'

export interface FlowStageProps {
  view: FlowView
  museum: ReactNode
}

// The root of everything visible. The museum stays mounted through every step.
export function FlowStage({ view, museum }: FlowStageProps) {
  const { step, actions } = view

  return (
    <div className={styles.stage}>
      <div className={styles.museum} inert={step !== 'museum'}>
        {museum}
      </div>

      {step === 'museum' && (
        <div className={styles.overlay}>
          <PickTray
            picks={view.picks}
            max={view.maxPicks}
            notice={view.pickNotice}
            onRemove={actions.removePick}
            onClear={actions.clearPicks}
            onMakeCard={actions.startCard}
          />
        </div>
      )}

      {step === 'details' && (
        <div className={styles.panel}>
          <CardDetails
            picks={view.picks}
            from={view.from}
            to={view.to}
            message={view.message}
            onFromChange={actions.setFrom}
            onToChange={actions.setTo}
            onMessageChange={actions.setMessage}
            onSubmit={actions.makeCard}
            onBack={actions.backToPicking}
          />
        </div>
      )}

      {step === 'making' && (
        <div className={styles.panel}>
          <MakingMoment
            picks={view.picks}
            from={view.from}
            to={view.to}
            error={view.cardError}
            onRetry={actions.makeCard}
            onBack={actions.backToDetails}
          />
        </div>
      )}

      {step === 'card' && view.card && (
        <div className={styles.cardStage}>
          <div className={styles.envelopeSpace}>
            <FitToSpace width={ENVELOPE_SIZE.width} height={ENVELOPE_SIZE.height} max={1.15}>
              <Envelope
                open={view.fold !== 'closed'}
                onOpen={actions.openCard}
                to={view.card.to}
                from={view.card.from}
                titles={view.card.pieces.map((piece) => piece.title)}
              >
                <CardScene
                  card={view.card}
                  fold={view.fold}
                  reading={view.reading}
                  onOpen={actions.openCard}
                  onClose={actions.closeCard}
                  onFlip={actions.flipCard}
                  onRetryReading={actions.retryReading}
                />
              </Envelope>
            </FitToSpace>
          </div>
          <div className={styles.cardFooter}>
            {view.shareUrl && (
              <label className={styles.field}>
                Link to this card
                <input value={view.shareUrl} readOnly onFocus={(e) => e.target.select()} />
              </label>
            )}
            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={actions.backToMuseum}>
                Back to the museum
              </button>
              <button type="button" className={styles.button} onClick={actions.startOver}>
                Start over
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
