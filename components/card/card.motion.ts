import type { Transition, Variant, Variants } from 'motion/react'
import type { FoldState } from '@/lib/contracts/flow'

// Timings, easings and variants for opening, closing and flipping the card.
// CardScene animates three parts to the variant named by the fold state ('closed', 'open', 'back'):
//   spread: the whole card sliding so an open card sits centred (it animates --fold-open from 0 to 1;
//           card.module.css turns that into a slide of up to half a card's width)
//   card:   the whole card, turning over on its vertical centre line to show the back
//   cover:  the cover, swinging on its left edge to show the inside
// Rewrite the choreography here; the structure in CardScene does not need to change.

// Seconds.
export const cardTimings = {
  open: 0.7,
  close: 0.6,
  flip: 0.8,
} as const

export const cardEasings = {
  hinge: [0.65, 0, 0.35, 1],
  settle: [0.22, 1, 0.36, 1],
} as const

// Every variant is called with this: where the parts really are when the fold changes (read from
// their rotations, so a change pressed mid-movement waits only for what is actually in the way),
// and whether the person asked for reduced motion (then every change is immediate, with no swing).
export interface FoldMotion {
  coverOpen: boolean
  turned: boolean
  reduced: boolean
}

function timed({ reduced }: FoldMotion, duration: number, delay = 0): Transition {
  return reduced ? { duration: 0 } : { duration, delay, ease: cardEasings.hinge }
}

// Opening a card that is turned over (even partway), the card finishes turning back before the cover opens.
const afterTurningBack = (m: FoldMotion) => (m.turned ? cardTimings.flip : 0)
// Turning over a card whose cover is open (even partway), the cover closes before the card turns.
const afterClosing = (m: FoldMotion) => (m.coverOpen ? cardTimings.close : 0)

type FoldVariants = Variants & Record<FoldState, Variant>

export const coverVariants: FoldVariants = {
  closed: (m: FoldMotion) => ({ rotateY: 0, transition: timed(m, cardTimings.close) }),
  open: (m: FoldMotion) => ({ rotateY: -180, transition: timed(m, cardTimings.open, afterTurningBack(m)) }),
  back: (m: FoldMotion) => ({ rotateY: 0, transition: timed(m, cardTimings.close) }),
}

export const cardVariants: FoldVariants = {
  closed: (m: FoldMotion) => ({ rotateY: 0, transition: timed(m, cardTimings.flip) }),
  open: (m: FoldMotion) => ({ rotateY: 0, transition: timed(m, cardTimings.flip) }),
  back: (m: FoldMotion) => ({ rotateY: 180, transition: timed(m, cardTimings.flip, afterClosing(m)) }),
}

export const spreadVariants: FoldVariants = {
  closed: (m: FoldMotion) => ({ '--fold-open': 0, transition: timed(m, cardTimings.close) }),
  open: (m: FoldMotion) => ({ '--fold-open': 1, transition: timed(m, cardTimings.open, afterTurningBack(m)) }),
  back: (m: FoldMotion) => ({ '--fold-open': 0, transition: timed(m, cardTimings.close) }),
}
