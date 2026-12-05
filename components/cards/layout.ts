import { rng } from '@/components/envelope/random'
import type { CardsConfig } from './cards.config'

/** `keep` is a part of the card (its caption) that must never be covered, in the card's own px. */
export interface Box { id: string; w: number; h: number; keep?: { x0: number; y0: number; x1: number; y1: number } }
export interface Placed extends Box { x: number; y: number; rot: number }

const deg = Math.PI / 180

/** Axis-aligned extent of a rotated card around its centre. */
export function extent(p: Placed) {
  const c = Math.abs(Math.cos(p.rot * deg))
  const s = Math.abs(Math.sin(p.rot * deg))
  return { hw: (p.w * c + p.h * s) / 2, hh: (p.w * s + p.h * c) / 2 }
}

export function bounds(items: Placed[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of items) {
    const { hw, hh } = extent(p)
    x0 = Math.min(x0, p.x - hw); x1 = Math.max(x1, p.x + hw)
    y0 = Math.min(y0, p.y - hh); y1 = Math.max(y1, p.y + hh)
  }
  return { x0, y0, x1, y1 }
}

function rectOverlap(ax0: number, ay0: number, ax1: number, ay1: number, b: Placed) {
  const ox = Math.min(ax1, b.x + b.w / 2) - Math.max(ax0, b.x - b.w / 2)
  const oy = Math.min(ay1, b.y + b.h / 2) - Math.max(ay0, b.y - b.h / 2)
  return ox > 0 && oy > 0 ? ox * oy : 0
}

function overlapArea(a: Placed, b: Placed) {
  return rectOverlap(a.x - a.w / 2, a.y - a.h / 2, a.x + a.w / 2, a.y + a.h / 2, b)
}

/** How much of `a`'s caption `b` covers. A small margin allows for the cards' tilt. */
function keepOverlap(a: Placed, b: Placed) {
  if (!a.keep) return 0
  const m = 6
  const x0 = a.x - a.w / 2
  const y0 = a.y - a.h / 2
  return rectOverlap(x0 + a.keep.x0 - m, y0 + a.keep.y0 - m, x0 + a.keep.x1 + m, y0 + a.keep.y1 + m, b)
}

/** Too much of `a` is hidden by the cards in `above`, or any of its caption is. */
function hidden(a: Placed, above: Placed[], max: number) {
  let covered = 0
  let caption = 0
  for (const b of above) {
    covered += overlapArea(a, b)
    caption += keepOverlap(a, b)
  }
  return covered / (a.w * a.h) > max || caption > 0
}

/**
 * Pushes each card away from the cards above it until no more than `max` of it is covered.
 * Cards are in stacking order, lowest first; the last one (the note) is never covered.
 */
function relax(items: Placed[], max: number, rand: () => number) {
  for (let iter = 0; iter < 600; iter++) {
    let moved = false
    for (let i = 0; i < items.length - 1; i++) {
      const a = items[i]
      if (!hidden(a, items.slice(i + 1), max)) continue
      for (let j = i + 1; j < items.length; j++) {
        const b = items[j]
        if (overlapArea(a, b) === 0) continue
        let dx = a.x - b.x
        let dy = a.y - b.y
        let d = Math.hypot(dx, dy)
        if (d < 0.01) {
          const t = rand() * Math.PI * 2
          dx = Math.cos(t); dy = Math.sin(t); d = 1
        }
        a.x += (dx / d) * 3
        a.y += (dy / d) * 3
      }
      moved = true
    }
    if (!moved) break
  }
}

function centre(items: Placed[]) {
  const b = bounds(items)
  const cx = (b.x0 + b.x1) / 2
  const cy = (b.y0 + b.y1) / 2
  return items.map((p) => ({ ...p, x: p.x - cx, y: p.y - cy }))
}

/**
 * Where every card lands once the envelope is open, centred on the envelope. Returns the piece
 * cards in pick order followed by the note, which is the stacking order: the note sits on top.
 */
export function layoutSpread(arts: Box[], note: Box, cfg: CardsConfig): Placed[] {
  const rand = rng(cfg.seed, `layout:${cfg.layout}`)
  const jitter = (k = 1) => (rand() - 0.5) * 2 * cfg.tilt * k
  const n = arts.length

  if (cfg.layout === 'fan') {
    const all = [...arts, note]
    const m = all.length
    const R = (note.h * 1.25 + 120) * cfg.spread
    const avgW = all.reduce((s, b) => s + b.w, 0) / m
    const minStep = 2 * Math.asin(Math.min(1, (avgW * (1 - cfg.maxOverlap)) / (2 * R))) / deg
    const step = m > 1 ? Math.max(cfg.fanAngle / (m - 1), minStep) : 0
    const start = (-step * (m - 1)) / 2
    return centre(
      all.map((b, k) => {
        const a = start + k * step
        return { ...b, x: Math.sin(a * deg) * R, y: R - Math.cos(a * deg) * R, rot: a + jitter(0.15) }
      }),
    )
  }

  if (cfg.layout === 'cascade') {
    const all = [...arts, note]
    const ux = Math.cos(cfg.cascadeAngle * deg)
    const uy = Math.sin(cfg.cascadeAngle * deg)
    let x = 0
    let y = 0
    const out: Placed[] = []
    all.forEach((b, k) => {
      if (k > 0) {
        // Smallest step along the diagonal that leaves the card below at most `maxOverlap` covered.
        const prev = out[k - 1]
        let s = 0
        while (s < 2000) {
          const next = { ...b, x: prev.x + s * ux * cfg.spread, y: prev.y + s * uy * cfg.spread, rot: 0 }
          if (!hidden(prev, [next], cfg.maxOverlap)) break
          s += 2
        }
        x = prev.x + s * ux * cfg.spread
        y = prev.y + s * uy * cfg.spread
      }
      out.push({ ...b, x, y, rot: jitter(0.3) })
    })
    return centre(out)
  }

  if (cfg.layout === 'salon') {
    // A close hang: the note as the largest frame on the left, the pieces gridded beside it.
    const gap = 18 * cfg.spread
    const cols = n <= 2 ? 1 : 2
    const rows = Math.ceil(n / cols)
    const cellW = Math.max(...arts.map((a) => a.w), 0)
    const cellH = Math.max(...arts.map((a) => a.h), 0)
    const gridH = rows * cellH + (rows - 1) * gap
    const out: Placed[] = arts.map((a, i) => {
      const c = i % cols
      const r = Math.floor(i / cols)
      return {
        ...a,
        x: note.w / 2 + gap + cellW / 2 + c * (cellW + gap) + (rand() - 0.5) * 6,
        y: -gridH / 2 + cellH / 2 + r * (cellH + gap) + (rand() - 0.5) * 6,
        rot: jitter(0.25),
      }
    })
    out.push({ ...note, x: 0, y: 0, rot: jitter(0.15) })
    return centre(out)
  }

  // Scatter: pieces dealt round the note, then pushed apart until each is readable.
  const start = rand() * Math.PI * 2
  const noteR = Math.hypot(note.w, note.h) / 2
  const out: Placed[] = arts.map((a, i) => {
    const t = start + (i / Math.max(1, n)) * Math.PI * 2 + (rand() - 0.5) * 0.5
    const r = (noteR * 0.6 + (Math.hypot(a.w, a.h) / 2) * 0.6) * cfg.spread
    return { ...a, x: Math.cos(t) * r * 1.2, y: Math.sin(t) * r * 0.85, rot: jitter() }
  })
  out.push({ ...note, x: 0, y: 0, rot: jitter(0.3) })
  relax(out, cfg.maxOverlap, rand)
  return centre(out)
}

/** How the cards lie in the folder before they are dealt: squared up under the note. */
export function layoutStack(arts: Box[], note: Box, seed: number): Placed[] {
  const rand = rng(seed, 'stack')
  return [
    ...arts.map((a) => ({ ...a, x: (rand() - 0.5) * 14, y: (rand() - 0.5) * 14, rot: (rand() - 0.5) * 5 })),
    { ...note, x: 0, y: 0, rot: 0 },
  ]
}
