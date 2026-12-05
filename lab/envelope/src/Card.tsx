import { useMemo } from 'react'
import type { EnvelopeConfig } from './config'
import { toD, wobblePoints } from './geometry'
import { Paper } from './Paper'
import { rng } from './rand'

/** Stand-in for the card. The real card replaces this; only its size and paper matter here. */
export function CardPlaceholder({ w, h, cfg }: { w: number; h: number; cfg: EnvelopeConfig }) {
  const d = useMemo(
    () =>
      toD(
        wobblePoints(
          [
            [0, 0],
            [w, 0],
            [w, h],
            [0, h],
          ],
          { radius: 3, wobble: 0.25, nicks: 0, rand: rng(cfg.seed, 'card') },
        ),
      ),
    [w, h, cfg.seed],
  )
  const soft = { ...cfg, fibers: cfg.fibers * 0.4, cockle: cfg.cockle * 0.25, edgeWear: 0.05, grain: cfg.grain * 0.6 }
  return (
    <Paper w={w} h={h} d={d} cfg={soft} salt="card" tone="card">
      <rect x={18} y={18} width={w - 36} height={h * 0.62} fill="none" stroke="#000" strokeOpacity={0.12} strokeDasharray="3 4" />
      <text x={w / 2} y={18 + h * 0.31} textAnchor="middle" dominantBaseline="central" fontFamily="'EB Garamond', serif" fontStyle="italic" fontSize={15} fill="#000" fillOpacity={0.35}>
        the card
      </text>
      <line x1={18} x2={w - 18} y1={h * 0.62 + 44} y2={h * 0.62 + 44} stroke="#000" strokeOpacity={0.1} />
      <line x1={18} x2={w * 0.7} y1={h * 0.62 + 58} y2={h * 0.62 + 58} stroke="#000" strokeOpacity={0.1} />
    </Paper>
  )
}
