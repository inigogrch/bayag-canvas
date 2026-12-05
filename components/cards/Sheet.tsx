'use client'

import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { envelopeConfig, type EnvelopeConfig } from '@/components/envelope/envelope.config'
import { toD, wobblePoints } from '@/components/envelope/geometry'
import { Paper } from '@/components/envelope/paper'
import { rng } from '@/components/envelope/random'

/**
 * A sheet of the envelope's own paper (the same wrinkling, grain, fibres, tint, light and a stray
 * crease), only lighter in tone so writing and pictures read, with HTML laid on top.
 */
export function Sheet({
  w, h, seed, salt, tone, children, style,
}: { w: number; h: number; seed: number; salt: string; tone: number; children?: ReactNode; style?: CSSProperties }) {
  const d = useMemo(
    () => toD(wobblePoints([[0, 0], [w, 0], [w, h], [0, h]], { radius: 2.5, wobble: 0.3, nicks: 0, rand: rng(seed, salt) })),
    [w, h, seed, salt],
  )
  const cfg: EnvelopeConfig = {
    ...envelopeConfig,
    seed,
    paperLightness: tone,
    // A touch of handling at the edges, like a card that has been in an envelope.
    edgeWear: Math.max(envelopeConfig.edgeWear, 0.12),
    wearCreases: 1,
  }
  return (
    <div style={{ position: 'relative', width: w, height: h, ...style }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        <Paper w={w} h={h} d={d} cfg={cfg} salt={salt} creases />
      </div>
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </div>
  )
}

export { SANS, SERIF } from '@/components/envelope/envelope.config'
export const HAND = 'var(--font-caveat), cursive'
export const INK = 'oklch(0.27 0.012 80)'
export const INK_SOFT = 'oklch(0.42 0.012 80)'
