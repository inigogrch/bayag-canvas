import { describe, expect, it } from 'vitest'
import { FRAME_MS, glideStep } from './glide'

describe('glideStep', () => {
  it('moves the camera along the velocity and slows it by the friction once per frame', () => {
    const step = glideStep({ x: 0, y: 0 }, { x: 1, y: -2 }, 0.9, FRAME_MS)
    expect(step.velocity.x).toBeCloseTo(0.9)
    expect(step.velocity.y).toBeCloseTo(-1.8)
    // Distance covered while slowing from 1 to 0.9 px/ms over one frame: between 0.9 and 1 frame's worth.
    expect(step.camera.x).toBeGreaterThan(0.9 * FRAME_MS)
    expect(step.camera.x).toBeLessThan(FRAME_MS)
    expect(step.camera.y).toBeCloseTo(-2 * step.camera.x)
    expect(step.moving).toBe(true)
  })

  it('ends in the same place whether the frames are short or long', () => {
    let a = { camera: { x: 0, y: 0 }, velocity: { x: 2, y: 1 } }
    for (let i = 0; i < 6; i++) a = glideStep(a.camera, a.velocity, 0.94, FRAME_MS)
    const b = glideStep({ x: 0, y: 0 }, { x: 2, y: 1 }, 0.94, 6 * FRAME_MS)
    expect(b.camera.x).toBeCloseTo(a.camera.x, 6)
    expect(b.camera.y).toBeCloseTo(a.camera.y, 6)
    expect(b.velocity.x).toBeCloseTo(a.velocity.x, 9)
  })

  it('travels a bounded distance even after a very long pause, then stops', () => {
    const v = 3
    const friction = 0.94
    const limit = (v * FRAME_MS) / -Math.log(friction)
    const step = glideStep({ x: 10, y: 0 }, { x: v, y: 0 }, friction, 60_000)
    expect(step.camera.x).toBeLessThanOrEqual(10 + limit + 1e-9)
    expect(step.camera.x).toBeGreaterThan(10 + limit - 1)
    expect(step.velocity).toEqual({ x: 0, y: 0 })
    expect(step.moving).toBe(false)
  })

  it('stops once the glide is too slow to see', () => {
    const step = glideStep({ x: 0, y: 0 }, { x: 0.001, y: 0.001 }, 0.94, FRAME_MS)
    expect(step.velocity).toEqual({ x: 0, y: 0 })
    expect(step.moving).toBe(false)
  })

  it('refuses a friction that would never slow down or would divide by zero', () => {
    expect(() => glideStep({ x: 0, y: 0 }, { x: 1, y: 0 }, 1, FRAME_MS)).toThrow(RangeError)
    expect(() => glideStep({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, FRAME_MS)).toThrow(RangeError)
  })
})
