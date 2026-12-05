import type { Artwork } from '@/lib/contracts/artwork'
import styles from './museum.module.css'

export interface PieceLabelProps {
  artwork: Artwork | null
}

// The active piece's title, artist and date.
export function PieceLabel({ artwork }: PieceLabelProps) {
  if (!artwork) return null
  return (
    <p className={styles.label} aria-live="polite">
      {artwork.title}
      {artwork.artist && <span className={styles.dim}>, {artwork.artist}</span>}
      {artwork.dateText && <span className={styles.dim}>, {artwork.dateText}</span>}
    </p>
  )
}
