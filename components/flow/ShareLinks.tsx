'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { copy } from '@/content/copy'
import styles from './flow.module.css'

export interface ShareLinksProps {
  url: string
  card: TasteCard
}

type Notice = { kind: 'copied' | 'copyFallback' | 'shareFailed' }

const COPIED_MS = 2000
const noSubscription = () => () => {}

// The card's link, with two ways to send it: the clipboard and, where there is one, the device's share sheet.
export function ShareLinks({ url, card }: ShareLinksProps) {
  const field = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  // Only some browsers have a share sheet; the server and the first paint assume none.
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === 'function',
    () => false,
  )

  // "Link copied" fades after a moment; the other lines stay until the next press.
  useEffect(() => {
    if (notice?.kind !== 'copied') return
    const timer = setTimeout(() => setNotice(null), COPIED_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const title = copy.share.title(card.to, card.from)

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setNotice({ kind: 'copied' })
    } catch {
      // Refused or missing clipboard: hand the person the selected link instead.
      field.current?.focus()
      field.current?.select()
      setNotice({ kind: 'copyFallback' })
    }
  }

  async function share() {
    setNotice(null)
    try {
      await navigator.share({ title, text: copy.share.line, url })
    } catch (error) {
      // Closing the sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      setNotice({ kind: 'shareFailed' })
    }
  }

  return (
    <div className={styles.share}>
      <label className={styles.field}>
        {copy.share.linkLabel}
        <input ref={field} value={url} readOnly onFocus={(e) => e.target.select()} />
      </label>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => void copyLink()}>
          {copy.share.copy}
        </button>
        {canShare && (
          <button type="button" className={styles.button} onClick={() => void share()}>
            {copy.share.share}
          </button>
        )}
      </div>
      <p role="status" className={styles.shareNotice}>
        {notice ? copy.share[notice.kind] : null}
      </p>
    </div>
  )
}
