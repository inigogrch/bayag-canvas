import type { PaintSettings } from './painter'

/** How the front piece is painted while the card is being made. Tune at /dev/paint. */
export const paintConfig = {
  settings: {
    /** Brush size in on-screen px. */
    radius: 12,
    alpha: 25,
    hardness: 10,
    sharpness: 10,
    passes: 2,
    levels: 8,
    saturation: 1.12,
    grain: 0.12,
    depth: 0.6,
    lightAngle: 125,
  } satisfies PaintSettings,
  /** How long the painting takes to build up, from a fine brush to the full one (ms). */
  durationMs: 2800,
  /** The brush the build-up starts from, as a share of `radius`. */
  startShare: 0.12,
  /** How long the painting takes to fade in over the photo, from the start of the build-up (ms). */
  fadeMs: 700,
  /** Wait before painting starts, so the pieces have mostly settled into the stack (ms). */
  delayMs: 700,
  /** After the painting finishes, how long to let it be seen before moving on (ms). */
  holdMs: 900,
  /** The canvas is painted at most this many px wide (the images are 480 px). */
  maxWidth: 480,
}

export type PaintTiming = Pick<typeof paintConfig, 'durationMs' | 'startShare' | 'fadeMs'>
