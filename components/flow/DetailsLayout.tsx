import type { ReactNode } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import styles from './details.module.css'

export interface DetailsLayoutProps {
  picks: Artwork[]
  children: ReactNode
}

// The page after the wall: the chosen pieces hung on the left, the card's details on the right.
export function DetailsLayout({ picks, children }: DetailsLayoutProps) {
  return (
    <div className={styles.page}>
      <ul className={styles.wall} aria-label="Your picks" data-count={picks.length}>
        {picks.map((artwork, i) => (
          <li key={artwork.id} className={styles.piece} style={{ animationDelay: `${i * 70}ms` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
            <img src={artwork.thumb} alt="" width={artwork.width} height={artwork.height} />
            <p className={styles.caption}>
              <span className={styles.title}>{artwork.title}</span>
              {artwork.artist && <span>{artwork.artist}</span>}
              {artwork.dateText && <span>{artwork.dateText}</span>}
            </p>
          </li>
        ))}
      </ul>
      <div className={styles.side}>{children}</div>
    </div>
  )
}
