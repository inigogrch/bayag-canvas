import styles from './museum.module.css'

// A cell whose piece has not loaded yet.
export function TilePlaceholder() {
  return <div className={styles.placeholder} aria-hidden="true" />
}
