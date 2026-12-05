import type { Artwork } from '@/lib/contracts/artwork'
import styles from './museum.module.css'

export interface PickTrayProps {
  picks: Artwork[]
  max: number
  notice: string | null
  onRemove(id: string): void
  onClear(): void
  onMakeCard(): void
}

export function PickTray({ picks, max, notice, onRemove, onClear, onMakeCard }: PickTrayProps) {
  return (
    <section className={styles.tray} aria-label="Your picks">
      <p>
        {picks.length} of {max} picked
      </p>
      <ul className={styles.trayList}>
        {picks.map((artwork) => (
          <li key={artwork.id}>
            <button type="button" className={styles.button} onClick={() => onRemove(artwork.id)} aria-label={`Remove ${artwork.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
              <img src={artwork.thumb} alt="" />
            </button>
          </li>
        ))}
      </ul>
      {picks.length > 0 && (
        <button type="button" className={styles.button} onClick={onClear}>
          Clear
        </button>
      )}
      <button type="button" className={`${styles.button} ${styles.primary}`} onClick={onMakeCard} disabled={picks.length === 0}>
        Make my card
      </button>
      <p role="status">{notice}</p>
    </section>
  )
}
