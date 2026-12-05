// Shared timings and easings for motion (motion/react). Seconds, as motion expects.
export const durations = { fast: 0.12, base: 0.24, slow: 0.48 } as const

export const easings = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const

export const fade = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: durations.base, ease: easings.out } },
} as const
