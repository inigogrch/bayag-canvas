import { describe, expect, it } from 'vitest'
import { spiralIndex, spiralPoint } from './spiral'

describe('spiralIndex', () => {
  it('numbers the centre 0 and walks the first ring round it', () => {
    expect(spiralIndex(0, 0)).toBe(0)
    const ring1 = [
      [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
    ].map(([x, y]) => spiralIndex(x, y))
    expect(ring1).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(spiralIndex(2, -1)).toBe(9)
  })

  it('gives every cell of a square round the centre a distinct index, using 0 to n-1 exactly', () => {
    const r = 20
    const seen = new Set<number>()
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) seen.add(spiralIndex(x, y))
    const n = (2 * r + 1) ** 2
    expect(seen.size).toBe(n)
    expect(Math.min(...seen)).toBe(0)
    expect(Math.max(...seen)).toBe(n - 1)
  })
})

describe('spiralPoint', () => {
  it('inverts spiralIndex', () => {
    for (let n = 0; n < 20_000; n++) {
      const { x, y } = spiralPoint(n)
      expect(spiralIndex(x, y)).toBe(n)
    }
    for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) expect(spiralPoint(spiralIndex(x, y))).toEqual({ x, y })
  })

  it('refuses an index that is negative or not a whole number', () => {
    expect(() => spiralPoint(-1)).toThrow(RangeError)
    expect(() => spiralPoint(1.5)).toThrow(RangeError)
  })
})
