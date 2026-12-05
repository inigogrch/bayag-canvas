import type { ReactNode } from 'react'
import type { FlowView } from '@/lib/contracts/flow'
import { PickTray } from '@/components/museum/PickTray'
import { CardSpread } from '@/components/cards/CardSpread'
import { cardsConfig } from '@/components/cards/cards.config'
import { CardDetails } from './CardDetails'
import { MakingMoment } from './MakingMoment'
import { ShareLinks } from './ShareLinks'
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
            <CardSpread
              card={view.card}
              readingError={view.reading.status === 'failed' ? view.reading.message : null}
              open={view.fold !== 'closed'}
              onOpen={actions.openCard}
              onClose={actions.closeCard}
              config={cardsConfig}
            />
          </div>
          <div className={styles.cardFooter}>
            {view.reading.status === 'failed' && (
              <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={actions.retryReading}>
                Try again
              </button>
            )}
            {view.shareUrl ? (
              <ShareLinks url={view.shareUrl} card={view.card}>
                <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={actions.startOver}>
                  Start over
                </button>
              </ShareLinks>
            ) : (
              <div className={styles.shareRow}>
                <button type="button" className={`${styles.button} ${styles.secondary}`} onClick={actions.startOver}>
                  Start over
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
