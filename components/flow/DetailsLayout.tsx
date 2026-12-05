'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { PicksBoard, type BoardMode } from './PicksBoard'
import styles from './details.module.css'

export interface DetailsLayoutProps {
  picks: Artwork[]
  children: ReactNode
  /** `making`: the form panel steps away and the pieces stack and paint. `leaving`: the stack fades away. */
  mode?: BoardMode
  /** Read out to screen readers while making, e.g. "Creating your card". */
  status?: string
  /** Called once every piece has painted itself in during making. */
  onPainted?: () => void
}

// The page after the wall: the chosen pieces loose on the dark table, the card's details in an
// inset panel on the right. While the card is made, the panel leaves and the pieces gather.
export function DetailsLayout({ picks, children, mode = 'details', status, onPainted }: DetailsLayoutProps) {
  const reduced = useReducedMotion() ?? false
  return (
    <div className={styles.page}>
      <PicksBoard picks={picks} mode={mode} status={status} onPainted={onPainted} />
      <AnimatePresence initial={false}>
        {mode === 'details' && (
          <motion.div
            key="panel"
            className={styles.side}
            style={{ transformOrigin: 'right center' }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            // Leaving is quicker and quieter than arriving.
            exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 40, scale: 0.96, transition: { duration: 0.26, ease: [0.55, 0, 1, 0.45] } }}
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.32, 0.72, 0, 1] }}
          >
            <div className={styles.sidePanel}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
