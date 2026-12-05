import type { ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import styles from './card.module.css'

export interface CardCoverProps {
  card: TasteCard
  reading: ReadingStatus
  onRetryReading(): void
}

export function CardCover({ card }: CardCoverProps) {
  return (
    <div className={styles.face}>
      <h2>{card.reading?.name ?? 'Your card'}</h2>
      {card.to && <p>For {card.to}</p>}
      {card.from && <p>From {card.from}</p>}
    </div>
  )
}
