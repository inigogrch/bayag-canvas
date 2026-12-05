import type { Point } from './grid'

// The glide after a drag. Velocity is in world pixels per millisecond and friction is the share
// of it kept per frame at 60 frames a second. The step integrates the decay exactly, so the
// glide covers the same ground whatever the frame rate, and a long pause between frames moves
// the camera a bounded distance rather than a jump.

export const FRAME_MS = 1000 / 60
// Below this speed (px/ms, about a sixth of a pixel per frame) the glide stops.
export const GLIDE_MIN_SPEED = 0.01

export interface GlideStep {
  camera: Point
  velocity: Point
  moving: boolean
}

export function glideStep(camera: Point, velocity: Point, friction: number, dtMs: number): GlideStep {
  if (!(friction > 0 && friction < 1)) throw new RangeError(`Glide friction must be between 0 and 1, got ${friction}`)
  const decay = friction ** (dtMs / FRAME_MS)
  const travel = (FRAME_MS * (decay - 1)) / Math.log(friction)
  const next = { x: camera.x + velocity.x * travel, y: camera.y + velocity.y * travel }
  const v = { x: velocity.x * decay, y: velocity.y * decay }
  if (Math.hypot(v.x, v.y) < GLIDE_MIN_SPEED) return { camera: next, velocity: { x: 0, y: 0 }, moving: false }
  return { camera: next, velocity: v, moving: true }
}
