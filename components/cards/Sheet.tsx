'use client'

import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { envelopeConfig, type EnvelopeConfig } from '@/components/envelope/envelope.config'
import { toD, wobblePoints } from '@/components/envelope/geometry'
import { Paper } from '@/components/envelope/paper'
import { rng } from '@/components/envelope/random'

/** A sheet of the envelope's paper, lighter and smoother, with HTML laid on top. */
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
    paperChroma: 0.012,
    cockle: envelopeConfig.cockle * 0.45,
    grain: envelopeConfig.grain * 0.7,
    edgeWear: 0.08,
    wearCreases: 0,
  }
  return (
    <div style={{ position: 'relative', width: w, height: h, ...style }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        <Paper w={w} h={h} d={d} cfg={cfg} salt={salt} />
      </div>
      <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
    </div>
  )
}

export const MONO = "var(--font-courier-prime), 'Courier New', monospace"
export const HAND = 'var(--font-caveat), cursive'
export const INK = 'oklch(0.27 0.012 80)'
export const INK_SOFT = 'oklch(0.42 0.012 80)'
