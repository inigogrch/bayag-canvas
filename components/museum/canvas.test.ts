import { describe, expect, it } from 'vitest'
import { cell, fitInTile, visibleCells, wallLayout, zoomAt } from './canvas'
import { museumConfig } from './museum.config'

describe('wallLayout', () => {
  it('never hangs the same piece twice on one fully zoomed-out screen', () => {
    const layout = wallLayout(1556)
    // A 1080p screen at the smallest zoom, plus the spare cell on each side.
    const range = visibleCells({ x: 0, y: 0, scale: museumConfig.zoom.min }, 1920, 1080)
    for (const [ox, oy] of [[0, 0], [-500, 900], [12345, -6789]]) {
      const seen = new Set<number>()
      for (let row = range.row0 + oy; row <= range.row1 + oy; row++) {
        for (let col = range.col0 + ox; col <= range.col1 + ox; col++) {
          const index = layout(col, row)
          expect(seen.has(index)).toBe(false)
          seen.add(index)
        }
      }
    }
  })

  it('always shows the same piece in the same cell, and every piece somewhere', () => {
    const a = wallLayout(40)
    const b = wallLayout(40)
    const all = new Set<number>()
    for (let col = 0; col < 40; col++) {
      expect(a(col, 3)).toBe(b(col, 3))
      all.add(a(col, 0))
    }
    expect(all.size).toBe(40)
  })
})

describe('zoomAt', () => {
  it('keeps the point under the cursor still', () => {
    const before = { x: 120, y: -40, scale: 0.8 }
    const after = zoomAt(before, 1.6, 300, 200)
    const world = { x: (300 - before.x) / before.scale, y: (200 - before.y) / before.scale }
    expect(world.x * after.scale + after.x).toBeCloseTo(300)
    expect(world.y * after.scale + after.y).toBeCloseTo(200)
  })

  it('stays within the zoom limits', () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 100, 0, 0).scale).toBe(museumConfig.zoom.max)
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 0.001, 0, 0).scale).toBe(museumConfig.zoom.min)
  })
})

describe('fitInTile', () => {
  it('keeps proportions and fits the tile', () => {
    const wide = fitInTile(1000, 500)
    expect(wide.width).toBe(museumConfig.tile.width)
    const tall = fitInTile(300, 900)
    expect(tall.height).toBe(museumConfig.tile.height)
    expect(cell.width).toBeGreaterThan(museumConfig.tile.width)
  })
})
