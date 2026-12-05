import { seededRandom } from './seeded-random'

const MAX_COLORS = 6
const MIN_COLORS = 3
const SEED = 0x6d657421
const MAX_ROUNDS = 40
// Colours closer than this (straight-line distance in RGB) count as the same colour.
const MIN_DISTANCE = 24
// Beyond the first three, a colour must cover at least this share of the picture.
const MIN_SHARE = 0.02

type Rgb = [number, number, number]
interface Cluster {
  rgb: Rgb
  weight: number
}

const distance2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

const toHex = (rgb: Rgb) =>
  '#' +
  rgb
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()

// The dominant colours of a picture, from its raw pixels (`channels` bytes per pixel,
// RGB first; anything after the third byte, such as alpha, is ignored). Weighted
// k-means with a fixed seed, so the same pixels always give the same answer. Returns
// 3 to 6 distinct "#RRGGBB" colours, most prominent first; fewer only when the
// picture itself holds fewer colours.
export function dominantColors(pixels: Uint8Array, channels: number): string[] {
  if (channels < 3) throw new Error(`Expected at least 3 bytes per pixel, got ${channels}`)

  // Count each distinct colour once, so the clustering works on weights.
  const counts = new Map<number, number>()
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const key = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const points: Rgb[] = []
  const weights: number[] = []
  for (const [key, count] of counts) {
    points.push([(key >> 16) & 255, (key >> 8) & 255, key & 255])
    weights.push(count)
  }
  const total = weights.reduce((sum, w) => sum + w, 0)
  if (total === 0) return []

  const clusters = kMeans(points, weights, Math.min(MAX_COLORS, points.length))
  clusters.sort((a, b) => b.weight - a.weight || toHex(a.rgb).localeCompare(toHex(b.rgb)))

  const kept: Cluster[] = []
  const passedOver: Cluster[] = []
  for (const cluster of clusters) {
    const tooClose = kept.some((k) => distance2(k.rgb, cluster.rgb) < MIN_DISTANCE ** 2)
    const tooSmall = kept.length >= MIN_COLORS && cluster.weight / total < MIN_SHARE
    if (tooClose || tooSmall) passedOver.push(cluster)
    else kept.push(cluster)
  }
  // A picture with few colours still gives three when it has three distinct ones.
  for (const cluster of passedOver) {
    if (kept.length >= MIN_COLORS) break
    if (!kept.some((k) => toHex(k.rgb) === toHex(cluster.rgb))) kept.push(cluster)
  }
  kept.sort((a, b) => b.weight - a.weight)
  return kept.map((c) => toHex(c.rgb))
}

function kMeans(points: Rgb[], weights: number[], k: number): Cluster[] {
  const random = seededRandom(SEED)
  const nearest = points.map(() => Infinity)

  // k-means++ seeding: each new centre is drawn in proportion to weight times squared
  // distance from the centres so far.
  const centres: Rgb[] = []
  while (centres.length < k) {
    let pick = 0
    if (centres.length === 0) {
      pick = drawIndex(weights, random)
    } else {
      const last = centres[centres.length - 1]
      points.forEach((p, i) => (nearest[i] = Math.min(nearest[i], distance2(p, last))))
      pick = drawIndex(
        points.map((_, i) => weights[i] * nearest[i]),
        random,
      )
    }
    centres.push([...points[pick]])
  }

  const assignment = new Array<number>(points.length).fill(-1)
  for (let round = 0; round < MAX_ROUNDS; round++) {
    let moved = false
    points.forEach((p, i) => {
      let best = 0
      for (let c = 1; c < k; c++) if (distance2(p, centres[c]) < distance2(p, centres[best])) best = c
      if (assignment[i] !== best) {
        assignment[i] = best
        moved = true
      }
    })
    if (!moved) break
    const sums = centres.map(() => [0, 0, 0, 0])
    points.forEach((p, i) => {
      const s = sums[assignment[i]]
      s[0] += p[0] * weights[i]
      s[1] += p[1] * weights[i]
      s[2] += p[2] * weights[i]
      s[3] += weights[i]
    })
    sums.forEach((s, c) => {
      if (s[3] > 0) centres[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
  }

  const clusterWeights = centres.map(() => 0)
  assignment.forEach((c, i) => (clusterWeights[c] += weights[i]))
  return centres.flatMap((rgb, c) => (clusterWeights[c] > 0 ? [{ rgb, weight: clusterWeights[c] }] : []))
}

function drawIndex(weights: number[], random: () => number): number {
  const total = weights.reduce((sum, w) => sum + w, 0)
  let target = random() * total
  for (let i = 0; i < weights.length; i++) {
    target -= weights[i]
    if (target < 0 && weights[i] > 0) return i
  }
  // Rounding can leave the target just past the end: take the last point with weight.
  for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i
  return 0
}
