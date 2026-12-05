import styles from './museum.module.css'

export interface MuseumStatusProps {
  status: 'loading' | 'error'
  message: string | null
  onRetry: (() => void) | null
}

export function MuseumStatus({ status, message, onRetry }: MuseumStatusProps) {
  if (status === 'loading') {
    return (
      <p className={styles.status} role="status">
        Opening the museum…
      </p>
    )
  }
  return (
    <div className={styles.status} role="alert">
      <p>{message ?? 'The museum could not be loaded.'}</p>
      {onRetry && (
        <button type="button" className={styles.button} onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
