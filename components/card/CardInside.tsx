import { useState } from 'react'
import type { ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import styles from './card.module.css'

export interface CardInsideProps {
  card: TasteCard
  reading: ReadingStatus
  onRetryReading(): void
}

const supportClass = [styles.support1, styles.support2, styles.support3]

export function CardInside({ card, reading, onRetryReading }: CardInsideProps) {
  // Once the person asks again, the retry button stays put (unavailable, saying what is happening)
  // while the note is written, so keyboard focus is not dropped to the page.
  const [retried, setRetried] = useState(false)
  const failed = reading.status === 'failed'
  const retry = () => {
    if (!failed) return
    setRetried(true)
    onRetryReading()
  }

  return (
    <div className={styles.face}>
      <ul className={styles.pieces}>
        {card.pieces.map((artwork) => (
          <li key={artwork.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
            <img src={artwork.thumb} alt={artwork.title} />
          </li>
        ))}
      </ul>
      <ul className={styles.swatches} aria-label="Palette">
        <li className={`${styles.swatch} ${styles.primarySwatch}`} />
        <li className={`${styles.swatch} ${styles.accentSwatch}`} />
        {card.palette.support.slice(0, 3).map((color, i) => (
          <li key={color.hex + i} className={`${styles.swatch} ${supportClass[i]}`} />
        ))}
      </ul>
      {card.message && <p className={styles.message}>{card.message}</p>}
      {card.reading ? (
        <>
          <p>{card.reading.text}</p>
          <ul className={styles.traits} aria-label="Traits">
            {card.reading.traits.map((trait) => (
              <li key={trait}>{trait}</li>
            ))}
          </ul>
        </>
      ) : failed || retried ? (
        <div role={failed ? 'alert' : 'status'}>
          {reading.status === 'failed' && (
            <>
              <p>The note could not be written.</p>
              <p>{reading.message}</p>
            </>
          )}
          {/* aria-disabled rather than disabled: a disabled button gives up focus. */}
          <button type="button" className={styles.faceButton} aria-disabled={!failed || undefined} onClick={retry}>
            {failed ? 'Try again' : 'Writing your note…'}
          </button>
        </div>
      ) : (
        <p role="status">Writing your note…</p>
      )}
    </div>
  )
}
