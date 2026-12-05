import type { FormEvent } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { flowConfig } from './flow.config'
import styles from './details.module.css'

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

// The picks are shown beside the form (DetailsLayout), so the form itself only asks the questions.
export function CardDetails({ from, to, message, onFromChange, onToChange, onMessageChange, onSubmit, onBack }: CardDetailsProps) {
  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <h2 className={styles.heading}>Personalize your card</h2>
      <label className={styles.field}>
        From
        <input value={from} placeholder="Optional" maxLength={flowConfig.nameMaxLength} autoComplete="name" onChange={(e) => onFromChange(e.target.value)} />
      </label>
      <label className={styles.field}>
        For
        <input value={to} placeholder="Optional" maxLength={flowConfig.nameMaxLength} onChange={(e) => onToChange(e.target.value)} />
      </label>
      <label className={styles.field}>
        Personal message
        <textarea value={message} rows={2} placeholder="Optional" maxLength={flowConfig.messageMaxLength} onChange={(e) => onMessageChange(e.target.value)} />
      </label>
      <div className={styles.buttons}>
        <button type="submit" className={`${styles.button} ${styles.primary}`}>
          Create card
        </button>
        <button type="button" className={styles.button} onClick={onBack}>
          Back
        </button>
      </div>
    </form>
  )
}
