'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { copy } from '@/content/copy'
import styles from './flow.module.css'

export interface ShareLinksProps {
  url: string
  card: TasteCard
  /** Shown beside Share, at the same width (the card page puts Start over here). */
  children?: ReactNode
}

type Notice = { kind: 'copied' | 'copyFallback' }

const COPIED_MS = 2000

// One Share button. It opens the device's share sheet where there is one; elsewhere (or if the sheet
// fails) it copies the link. If even the clipboard refuses, the link appears, selected, to copy by hand.
export function ShareLinks({ url, card, children }: ShareLinksProps) {
  const field = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  // "Link copied" fades after a moment; the fallback stays until the next press.
  useEffect(() => {
    if (notice?.kind !== 'copied') return
    const timer = setTimeout(() => setNotice(null), COPIED_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // The fallback field has just appeared: hand it over, selected.
  useEffect(() => {
    if (notice?.kind !== 'copyFallback') return
    field.current?.focus()
    field.current?.select()
  }, [notice])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setNotice({ kind: 'copied' })
    } catch {
      setNotice({ kind: 'copyFallback' })
    }
  }

  async function share() {
    setNotice(null)
    if (typeof navigator.share !== 'function') return copyLink()
    try {
      await navigator.share({ title: copy.share.title(card.to, card.from), text: copy.share.line, url })
    } catch (error) {
      // Closing the sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      await copyLink()
    }
  }

  return (
    <div className={styles.share}>
      <div className={styles.shareRow}>
        <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void share()}>
          {copy.share.share}
        </button>
        {children}
      </div>
      {notice?.kind === 'copyFallback' && (
        <label className={styles.field}>
          {copy.share.linkLabel}
          <input ref={field} value={url} readOnly onFocus={(e) => e.target.select()} />
        </label>
      )}
      <p role="status" className={styles.shareNotice}>
        {notice ? copy.share[notice.kind] : null}
      </p>
    </div>
  )
}
