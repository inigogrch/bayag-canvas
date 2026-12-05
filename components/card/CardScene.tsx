import type { FoldState, ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { cardVars } from '@/lib/card/vars'
import { CardBack } from './CardBack'
import { CardCover } from './CardCover'
import { CardInside } from './CardInside'
import styles from './card.module.css'

export interface CardSceneProps {
  card: TasteCard
  fold: FoldState
  reading: ReadingStatus
  onOpen(): void
  onClose(): void
  onFlip(): void
  onRetryReading(): void
}

// A flat stand-in: shows the face for the current fold state. The real fold replaces it.
export function CardScene({ card, fold, reading, onOpen, onClose, onFlip, onRetryReading }: CardSceneProps) {
  const face = { card, reading, onRetryReading }

  return (
    <section className={styles.scene} style={cardVars(card)} aria-label="Your card">
      {fold === 'closed' && <CardCover {...face} />}
      {fold === 'open' && <CardInside {...face} />}
      {fold === 'back' && <CardBack {...face} />}
      <div className={styles.actions}>
        {fold === 'closed' && (
          <button type="button" className={styles.button} onClick={onOpen}>
            Open the card
          </button>
        )}
        {fold !== 'closed' && (
          <button type="button" className={styles.button} onClick={onFlip}>
            {fold === 'open' ? 'Turn it over' : 'Turn it back'}
          </button>
        )}
        {fold !== 'closed' && (
          <button type="button" className={styles.button} onClick={onClose}>
            Close the card
          </button>
        )}
      </div>
    </section>
  )
}
