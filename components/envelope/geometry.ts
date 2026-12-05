import { noise1D, type Rand } from './random'

export type Pt = [number, number]

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/**
 * Rounds the corners of a polygon, samples it densely, and pushes every point in or out by
 * smooth noise so the edge is never ruler-straight. Nicks are small inward bites.
 */
export function wobblePoints(
  poly: Pt[],
  o: { radius: number; wobble: number; nicks: number; rand: Rand; step?: number },
): Pt[] {
  const step = o.step ?? 4
  const n = poly.length
  const corners = poly.map((cur, i) => {
    const prev = poly[(i - 1 + n) % n]
    const next = poly[(i + 1) % n]
    const l1 = dist(prev, cur)
    const l2 = dist(cur, next)
    const t = Math.min(o.radius, l1 / 2, l2 / 2)
    return { p1: lerp(cur, prev, t / l1), c: cur, p2: lerp(cur, next, t / l2), t }
  })
  const dense: Pt[] = []
  corners.forEach((k, i) => {
    const segs = Math.max(2, Math.ceil(k.t / 1.5))
    for (let j = 0; j <= segs; j++) {
      const u = j / segs
      const a = (1 - u) * (1 - u)
      const b = 2 * (1 - u) * u
      const c = u * u
      dense.push([a * k.p1[0] + b * k.c[0] + c * k.p2[0], a * k.p1[1] + b * k.c[1] + c * k.p2[1]])
    }
    const nx = corners[(i + 1) % n]
    const L = dist(k.p2, nx.p1)
    const m = Math.max(1, Math.floor(L / step))
    for (let j = 1; j < m; j++) dense.push(lerp(k.p2, nx.p1, j / m))
  })

  let area = 0
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i]
    const b = dense[(i + 1) % dense.length]
    area += a[0] * b[1] - b[0] * a[1]
  }
  const outward = area > 0 ? 1 : -1

  let perimeter = 0
  const s: number[] = [0]
  for (let i = 1; i < dense.length; i++) {
    perimeter += dist(dense[i - 1], dense[i])
    s.push(perimeter)
  }
  const noise = noise1D(o.rand)
  const nickCount = Math.round(o.nicks * (perimeter / 160))
  const nicks = Array.from({ length: nickCount }, () => ({
    s: o.rand() * perimeter,
    w: 2 + o.rand() * 6,
    depth: 0.5 + o.rand() * 1.4,
  }))

  return dense.map((p, i) => {
    const prev = dense[(i - 1 + dense.length) % dense.length]
    const next = dense[(i + 1) % dense.length]
    let tx = next[0] - prev[0]
    let ty = next[1] - prev[1]
    const tl = Math.hypot(tx, ty) || 1
    tx /= tl
    ty /= tl
    const nx = ty * outward
    const ny = -tx * outward
    let off = o.wobble * ((noise(s[i] / 26) - 0.5) * 2 + 0.35 * (noise(s[i] / 5 + 97) - 0.5) * 2)
    for (const k of nicks) {
      const d = Math.abs(s[i] - k.s)
      if (d < k.w) off -= k.depth * (0.5 + 0.5 * Math.cos((Math.PI * d) / k.w))
    }
    return [p[0] + nx * off, p[1] + ny * off] as Pt
  })
}

export const toD = (pts: Pt[]) =>
  'M' + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join('L') + 'Z'

export const flipY = (pts: Pt[], h: number): Pt[] => pts.map(([x, y]) => [x, h - y])
export const flipX = (pts: Pt[], w: number): Pt[] => pts.map(([x, y]) => [w - x, y])
