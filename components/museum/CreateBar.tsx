'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { durations, easings } from '@/styles/motion'
import type { CanvasPiece } from './canvas'
import styles from './createBar.module.css'

export interface CreateBarProps {
  picks: CanvasPiece[]
  max: number
  notice: string | null
  onRemove(id: string): void
  onCreate(): void
}

// Rises from the bottom once a first piece is picked: the picks so far, and the way on to the card.
export function CreateBar({ picks, max, notice, onRemove, onCreate }: CreateBarProps) {
  const reduce = useReducedMotion()
  const hidden = reduce ? { opacity: 0 } : { opacity: 0, y: 24 }

  return (
    <div className={styles.dock}>
      <AnimatePresence>
        {notice && (
          <motion.p
            key="notice"
            role="status"
            className={styles.notice}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: durations.base }}
          >
            {notice}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {picks.length > 0 && (
          <motion.section
            key="bar"
            aria-label="Your picks"
            className={styles.bar}
            initial={hidden}
            animate={{ opacity: 1, y: 0 }}
            exit={hidden}
            transition={{ duration: durations.slow, ease: easings.out }}
          >
            <ul className={styles.picks}>
              <AnimatePresence initial={false}>
                {picks.map((piece) => (
                  <motion.li
                    key={piece.id}
                    layout={!reduce}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                    transition={{ duration: durations.base, ease: easings.out }}
                  >
                    <button type="button" className={styles.pick} onClick={() => onRemove(piece.id)} aria-label={`Remove ${piece.title}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
                      <img src={piece.thumb} alt="" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <p className={styles.count}>
              {picks.length} <span className={styles.of}>of {max}</span>
            </p>
            <button type="button" className={styles.create} onClick={onCreate}>
              Create card
            </button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
