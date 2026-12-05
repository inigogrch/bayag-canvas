'use client'

import { useRef, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion } from 'motion/react'
import type { FoldState, ReadingStatus } from '@/lib/contracts/flow'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { cardVars } from '@/lib/card/vars'
import { CardBack } from './CardBack'
import { CardCover } from './CardCover'
import { CardInside } from './CardInside'
import { cardVariants, coverVariants, spreadVariants, type FoldMotion } from './card.motion'
import styles from './card.module.css'

export interface CardSceneProps {
  card: TasteCard
  fold: FoldState
  reading: ReadingStatus
  onOpen(): void
  onClose(): void
  onFlip(): void
  onRetryReading(): void
}

const toggleLabel: Record<FoldState, string> = {
  closed: 'Open the card',
  open: 'Turn it over',
  back: 'Turn it back',
}

const showing: Record<FoldState, string> = {
  closed: 'Showing the front of the card',
  open: 'Showing the inside of the card',
  back: 'Showing the back of the card',
}

// One face of the card. A face that is turned away is inert and hidden from screen readers,
// so nobody can reach a link or button they cannot see.
function Face({ label, shown, className, children }: { label: string; shown: boolean; className: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} aria-hidden={!shown || undefined} inert={!shown} className={className}>
      {children}
    </div>
  )
}

// A card in three dimensions: a cover hinged on its left edge over the inside page, and a back.
// The fold prop alone decides what shows; the movement between states lives in card.motion.ts.
export function CardScene({ card, fold, reading, onOpen, onClose, onFlip, onRetryReading }: CardSceneProps) {
  const face = { card, reading, onRetryReading }
  const reduced = useReducedMotion() ?? false

  // The cover's swing and the card's turn, so the variants can order them by where they really are.
  const coverTurn = useMotionValue(fold === 'open' ? -180 : 0)
  const cardTurn = useMotionValue(fold === 'back' ? 180 : 0)
  const custom: FoldMotion = { coverOpen: coverTurn.get() !== 0, turned: cardTurn.get() !== 0, reduced }

  const toggle = useRef<HTMLButtonElement>(null)
  const close = () => {
    onClose()
    // The close control goes away with the open card; keep focus on the control that stays.
    toggle.current?.focus()
  }

  const parts = { initial: false, animate: fold, custom } as const

  return (
    <section className={styles.scene} style={cardVars(card)} aria-label="Your card">
      <p className={styles.visuallyHidden} aria-live="polite">
        {showing[fold]}
      </p>

      <div className={styles.actions}>
        <button
          ref={toggle}
          type="button"
          className={`${styles.button} ${styles.primary}`}
          onClick={fold === 'closed' ? onOpen : onFlip}
        >
          {toggleLabel[fold]}
        </button>
        {fold !== 'closed' && (
          <button type="button" className={styles.button} onClick={close}>
            Close the card
          </button>
        )}
      </div>

      <div className={styles.stage}>
        <motion.div className={styles.spread} variants={spreadVariants} {...parts}>
          <motion.div className={styles.card} data-part="card" variants={cardVariants} style={{ rotateY: cardTurn }} {...parts}>
            <Face label="Inside of the card" shown={fold === 'open'} className={styles.inside}>
              <CardInside {...face} />
            </Face>
            <motion.div className={styles.cover} data-part="cover" variants={coverVariants} style={{ rotateY: coverTurn }} {...parts}>
              <Face label="Front of the card" shown={fold === 'closed'} className={styles.coverFront}>
                <CardCover {...face} />
              </Face>
              {/* The inside of the cover, seen on the left of an open card. */}
              <div className={styles.coverInner} aria-hidden="true" />
            </motion.div>
            <Face label="Back of the card" shown={fold === 'back'} className={styles.back}>
              <CardBack {...face} />
            </Face>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
