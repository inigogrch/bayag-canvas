import type { Artwork } from '@/lib/contracts/artwork'
import styles from './flow.module.css'

export interface MakingMomentProps {
  picks: Artwork[]
  from: string
  to: string
  error: string | null
  onRetry(): void
  /** Leave it out and no way back is offered: the details stay filled in, and a retry reuses them. */
  onBack?(): void
}

export function MakingMoment({ picks, to, error, onRetry, onBack }: MakingMomentProps) {
  return (
    <div className={styles.panelBody}>
      <ul className={styles.thumbs}>
        {picks.map((artwork) => (
          <li key={artwork.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
            <img src={artwork.thumb} alt={artwork.title} />
          </li>
        ))}
      </ul>
      {error ? (
        <div role="alert">
          <p>We could not make your card.</p>
          <p className={styles.error}>{error}</p>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <p role="status">{to.trim() ? `Making a card for ${to.trim()}…` : 'Making your card…'}</p>
      )}
      {onBack && (
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={onBack}>
            Back to the details
          </button>
        </div>
      )}
    </div>
  )
}
