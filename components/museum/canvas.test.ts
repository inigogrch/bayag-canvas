import { describe, expect, it } from 'vitest'
import { cell, fitInTile, touchMinScale, visibleCells, wallLayout, zoomAt } from './canvas'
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

  it('stops zooming out at the limit a screen gives it', () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 0.001, 0, 0, 0.5).scale).toBe(0.5)
  })
})

describe('touchMinScale', () => {
  // The device pixels the wall covers when it is drawn for a view at a scale, wherever the camera stands.
  const drawnPixels = (scale: number, width: number, height: number, pixelRatio: number) =>
    Math.max(
      ...[[0, 0], [-13, -7], [-295, -353]].map(([x, y]) => {
        const range = visibleCells({ x, y, scale }, width, height)
        return (range.col1 - range.col0 + 1) * cell.width * (range.row1 - range.row0 + 1) * cell.height * pixelRatio * pixelRatio
      }),
    )

  it('stops a phone zooming out before the drawn wall outgrows the budget', () => {
    const scale = touchMinScale(390, 844, 3)
    expect(scale).toBeGreaterThan(museumConfig.zoom.min)
    expect(scale).toBeLessThan(museumConfig.zoom.initial)
    expect(drawnPixels(scale, 390, 844, 3)).toBeLessThanOrEqual(museumConfig.zoom.touchPixelBudget)
    // Fully zoomed out, the same phone would draw several times the budget.
    expect(drawnPixels(museumConfig.zoom.min, 390, 844, 3)).toBeGreaterThan(museumConfig.zoom.touchPixelBudget * 2)
  })

  it("keeps the wall's own limit when the screen can afford it", () => {
    expect(touchMinScale(390, 844, 3, Infinity)).toBe(museumConfig.zoom.min)
  })

  it('never asks for a closer view than the one the wall opens on', () => {
    expect(touchMinScale(2000, 2000, 4, 1)).toBe(museumConfig.zoom.initial)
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
