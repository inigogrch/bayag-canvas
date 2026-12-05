import type { Transition, Variants } from 'motion/react'

// Timings, easings and variants for opening, closing and flipping the card.
// The fold mechanism reads these; rewrite the choreography here.
export const cardTimings = {
  open: 0.7,
  close: 0.6,
  flip: 0.8,
} as const

export const cardEasings = {
  hinge: [0.65, 0, 0.35, 1],
  settle: [0.22, 1, 0.36, 1],
} as const

export const coverTransition: Transition = { duration: cardTimings.open, ease: cardEasings.hinge }
export const flipTransition: Transition = { duration: cardTimings.flip, ease: cardEasings.hinge }

// The cover swings on its left edge.
export const coverVariants: Variants = {
  closed: { rotateY: 0, transition: { duration: cardTimings.close, ease: cardEasings.hinge } },
  open: { rotateY: -180, transition: coverTransition },
  back: { rotateY: -180, transition: coverTransition },
}

// The whole card turns over to show the back.
export const cardVariants: Variants = {
  closed: { rotateY: 0, transition: flipTransition },
  open: { rotateY: 0, transition: flipTransition },
  back: { rotateY: 180, transition: flipTransition },
}
