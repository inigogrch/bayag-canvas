import type { FormEvent } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { flowConfig } from './flow.config'
import styles from './flow.module.css'

export interface CardDetailsProps {
  picks: Artwork[]
  from: string
  to: string
  message: string
  onFromChange(v: string): void
  onToChange(v: string): void
  onMessageChange(v: string): void
  onSubmit(): void
  onBack(): void
}

export function CardDetails({ picks, from, to, message, onFromChange, onToChange, onMessageChange, onSubmit, onBack }: CardDetailsProps) {
  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className={styles.panelBody} onSubmit={submit}>
      <h2>Who is the card from, and who is it for?</h2>
      <ul className={styles.thumbs} aria-label="Your picks">
        {picks.map((artwork) => (
          <li key={artwork.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
            <img src={artwork.thumb} alt={artwork.title} />
          </li>
        ))}
      </ul>
      <label className={styles.field}>
        From (optional)
        <input value={from} maxLength={flowConfig.nameMaxLength} autoComplete="name" onChange={(e) => onFromChange(e.target.value)} />
      </label>
      <label className={styles.field}>
        For (optional)
        <input value={to} maxLength={flowConfig.nameMaxLength} onChange={(e) => onToChange(e.target.value)} />
      </label>
      <label className={styles.field}>
        A few lines of your own (optional)
        <textarea value={message} rows={3} maxLength={flowConfig.messageMaxLength} onChange={(e) => onMessageChange(e.target.value)} />
      </label>
      <div className={styles.actions}>
        <button type="submit" className={`${styles.button} ${styles.primary}`}>
          Make the card
        </button>
        <button type="button" className={styles.button} onClick={onBack}>
          Back to the museum
        </button>
      </div>
    </form>
  )
}
