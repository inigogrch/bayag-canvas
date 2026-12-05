import type { Artwork } from '@/lib/contracts/artwork'
import type { Palette, PaletteColor } from '@/lib/contracts/taste-card'
import { contrastRatio, fromOklch, hueGap, toOklch, type Oklch } from './color'

export type CardGround = 'dark' | 'light'

// OKLCH lightness a dark card's ground never rises above, and a light card's ground never falls below.
export const GROUND_DARK_MAX = 0.22
export const GROUND_LIGHT_MIN = 0.95
// WCAG AA for body text.
export const MIN_INK_CONTRAST = 4.5
// Primary and accent should sit at least this far apart on the colour wheel, in degrees.
const ACCENT_MIN_HUE_GAP = 60
// Below this chroma a colour is close to grey and its hue says little.
const MIN_HUE_CHROMA = 0.03
// Below this contrast against the ground a primary or accent all but disappears into it.
const MIN_GROUND_CONTRAST = 1.5
// Support colours closer than this (OKLab distance) to a colour already chosen add nothing.
const MIN_SUPPORT_DISTANCE = 0.04
const MAX_SUPPORT = 3

interface Candidate { hex: string; fromPieceId: string; lch: Oklch }

// Every distinct colour of the pieces, in pick order and each piece's prominence order.
// A colour shared by two pieces is credited to the first.
function candidatesOf(pieces: readonly Artwork[]): Candidate[] {
  const seen = new Set<string>()
  const out: Candidate[] = []
  for (const piece of pieces) {
    for (const hex of piece.colors) {
      const key = hex.toUpperCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ hex, fromPieceId: piece.id, lch: toOklch(hex) })
    }
  }
  return out
}

// The first candidate with the highest score (ties keep pick order, so the result is deterministic).
function best(candidates: readonly Candidate[], score: (c: Candidate) => number): Candidate {
  return candidates.reduce((top, c) => (score(c) > score(top) ? c : top))
}

const asColor = (c: Candidate, hex = c.hex): PaletteColor => ({ hex, fromPieceId: c.fromPieceId })

function distance(a: Oklch, b: Oklch): number {
  const ax = a.c * Math.cos((a.h * Math.PI) / 180)
  const ay = a.c * Math.sin((a.h * Math.PI) / 180)
  const bx = b.c * Math.cos((b.h * Math.PI) / 180)
  const by = b.c * Math.sin((b.h * Math.PI) / 180)
  return Math.hypot(a.l - b.l, ax - bx, ay - by)
}

// The ground: the darkest piece colour (lightest for a light card), moved along its own hue to the
// lightness limit when it is not already past it.
function groundOf(candidates: readonly Candidate[], mode: CardGround): { source: Candidate; hex: string } {
  if (mode === 'dark') {
    const source = best(candidates, (c) => -c.lch.l)
    return { source, hex: source.lch.l <= GROUND_DARK_MAX ? source.hex : fromOklch({ ...source.lch, l: GROUND_DARK_MAX }) }
  }
  const source = best(candidates, (c) => c.lch.l)
  return { source, hex: source.lch.l >= GROUND_LIGHT_MIN ? source.hex : fromOklch({ ...source.lch, l: GROUND_LIGHT_MIN }) }
}

// The ink: the opposite end of the pieces' colours, moved along its own hue, away from the ground,
// only as far as it takes to read on the ground. At the far end it is white (or black), which always reads.
function inkOf(candidates: readonly Candidate[], mode: CardGround, ground: string): { source: Candidate; hex: string } {
  const source = mode === 'dark' ? best(candidates, (c) => c.lch.l) : best(candidates, (c) => -c.lch.l)
  const step = mode === 'dark' ? 0.01 : -0.01
  let hex = source.hex
  for (let l = source.lch.l; contrastRatio(hex, ground) < MIN_INK_CONTRAST; ) {
    l += step
    if (l >= 1 || l <= 0) {
      hex = mode === 'dark' ? '#FFFFFF' : '#000000'
      break
    }
    hex = fromOklch({ ...source.lch, l })
  }
  return { source, hex }
}

// The accent: the most chromatic colour well apart in hue from the primary. When none is far enough
// apart, a colour with real chroma still beats a near-grey (whose hue is arbitrary): the further round
// the wheel and the stronger, the better, skipping near-copies of the primary while another is left.
// A near-grey only when every colour left is one. Colours that vanish into the ground are skipped
// while any other can be seen. `others` is sorted by chroma.
function accentOf(primary: Candidate, others: readonly Candidate[], ground: string): Candidate {
  if (others.length === 0) return primary
  const visible = others.filter((c) => contrastRatio(c.hex, ground) >= MIN_GROUND_CONTRAST)
  const field = visible.length > 0 ? visible : others
  const gap = (c: Candidate) => hueGap(c.lch.h, primary.lch.h)
  const chromatic = field.filter((c) => c.lch.c >= MIN_HUE_CHROMA)
  const apart = chromatic.find((c) => gap(c) >= ACCENT_MIN_HUE_GAP)
  if (apart) return apart
  if (chromatic.length > 0) {
    const distinct = chromatic.filter((c) => distance(c.lch, primary.lch) >= MIN_SUPPORT_DISTANCE)
    return best(distinct.length > 0 ? distinct : chromatic, (c) => gap(c) * c.lch.c)
  }
  return best(field, gap)
}

// The card's palette, a pure function of the pieces' own colours.
// Ground and ink keep the hue of a piece colour; primary, accent and support are piece colours exactly.
export function buildPalette(pieces: readonly Artwork[], mode: CardGround): Palette {
  const candidates = candidatesOf(pieces)
  if (candidates.length === 0) throw new Error('A palette needs at least one piece with colours')

  const ground = groundOf(candidates, mode)
  const ink = inkOf(candidates, mode, ground.hex)

  // Primary, accent and support come from the colours not already spent on ground and ink,
  // unless that leaves too few to choose from.
  const rest = candidates.filter((c) => c !== ground.source && c !== ink.source)
  const pool = (rest.length >= 2 ? rest : candidates).slice().sort((a, b) => b.lch.c - a.lch.c)

  // The most chromatic colour that can be seen on the ground, or the most chromatic when none can.
  const primary = pool.find((c) => contrastRatio(c.hex, ground.hex) >= MIN_GROUND_CONTRAST) ?? pool[0]
  const accent = accentOf(primary, pool.filter((c) => c !== primary), ground.hex)

  const chosen = [primary, accent]
  const support: Candidate[] = []
  for (const c of pool) {
    if (support.length === MAX_SUPPORT) break
    if (chosen.some((k) => distance(k.lch, c.lch) < MIN_SUPPORT_DISTANCE)) continue
    support.push(c)
    chosen.push(c)
  }

  return {
    ground: asColor(ground.source, ground.hex),
    ink: asColor(ink.source, ink.hex),
    primary: asColor(primary),
    accent: asColor(accent),
    support: support.map((c) => asColor(c)),
  }
}
