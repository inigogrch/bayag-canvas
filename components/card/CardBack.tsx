import type { ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import styles from './card.module.css'

export interface CardBackProps {
  card: TasteCard
  reading: ReadingStatus
  onRetryReading(): void
}

export function CardBack({ card }: CardBackProps) {
  const { facts } = card
  const span =
    facts.earliestYear === null
      ? null
      : facts.earliestYear === facts.latestYear || facts.latestYear === null
        ? String(facts.earliestYear)
        : `${facts.earliestYear} to ${facts.latestYear}`

  return (
    <div className={styles.face}>
      <h3>The pieces</h3>
      <dl className={styles.facts}>
        {span && (
          <>
            <dt>Made</dt>
            <dd>{span}</dd>
          </>
        )}
        {facts.cultures.length > 0 && (
          <>
            <dt>Cultures</dt>
            <dd>{facts.cultures.join(', ')}</dd>
          </>
        )}
        {facts.mediums.length > 0 && (
          <>
            <dt>Mediums</dt>
            <dd>{facts.mediums.join(', ')}</dd>
          </>
        )}
        {facts.departments.length > 0 && (
          <>
            <dt>Departments</dt>
            <dd>{facts.departments.join(', ')}</dd>
          </>
        )}
      </dl>
      <ol className={styles.pieceList}>
        {card.pieces.map((artwork) => (
          <li key={artwork.id}>
            <a href={artwork.museumUrl} target="_blank" rel="noreferrer">
              {artwork.title}
            </a>
            {artwork.artist && `, ${artwork.artist}`}
            {artwork.dateText && `, ${artwork.dateText}`}
          </li>
        ))}
      </ol>
    </div>
  )
}
