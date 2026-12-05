/** How the picks stack while the card is being made. Tune at /dev/stack. */
export interface StackConfig {
  /** Height of the front piece's image, as a share of the table's height. */
  frontHeight: number
  /** The front piece is never wider than this share of the table. */
  frontMaxWidth: number
  /** Each piece behind is this much smaller than the one in front of it. */
  backScale: number
  /** How far each piece behind shifts, in px (right is positive). */
  peekX: number
  /** How far each piece behind shifts, in px (down is positive). */
  peekY: number
  /** Turn, in degrees, alternating left and right for each piece behind. */
  backTilt: number
  /** Brightness of the pieces behind (1 = as bright as the front). */
  backDim: number
  /** How many pieces show behind the front one; the rest hide. */
  visibleBehind: number
}

// An even stack: every piece the same size, each one behind peeking out up and to the right.
export const stackConfig: StackConfig = {
  frontHeight: 0.36,
  frontMaxWidth: 0.36,
  backScale: 1,
  peekX: 22,
  peekY: -20,
  backTilt: 0,
  backDim: 1,
  visibleBehind: 4,
}
