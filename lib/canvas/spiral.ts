// A square spiral that numbers every point of the integer plane: (0, 0) is 0, then ring by ring
// outwards. Ring k (the points with max(|x|, |y|) = k) holds 8k points, numbered from (2k - 1)^2,
// starting just above (k, -k) and going round through (k, k), (-k, k), (-k, -k) back to (k, -k).

export function spiralIndex(x: number, y: number): number {
  const k = Math.max(Math.abs(x), Math.abs(y))
  if (k === 0) return 0
  const start = (2 * k - 1) ** 2
  if (x === k && y > -k) return start + (y + k - 1)
  if (y === k) return start + 2 * k + (k - 1 - x)
  if (x === -k) return start + 4 * k + (k - 1 - y)
  return start + 6 * k + (x + k - 1)
}

export function spiralPoint(index: number): { x: number; y: number } {
  if (!Number.isInteger(index) || index < 0) throw new RangeError(`Spiral index must be a whole number of 0 or more, got ${index}`)
  if (index === 0) return { x: 0, y: 0 }
  let root = Math.floor(Math.sqrt(index))
  while (root * root > index) root--
  while ((root + 1) * (root + 1) <= index) root++
  const k = Math.floor((root + 1) / 2)
  const offset = index - (2 * k - 1) ** 2
  const side = Math.floor(offset / (2 * k))
  const t = offset % (2 * k)
  if (side === 0) return { x: k, y: -k + 1 + t }
  if (side === 1) return { x: k - 1 - t, y: k }
  if (side === 2) return { x: -k, y: k - 1 - t }
  return { x: -k + 1 + t, y: -k }
}
