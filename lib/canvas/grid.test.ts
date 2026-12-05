import { describe, expect, it } from 'vitest'
import {
  BLOCK_COLUMNS,
  BLOCK_ROWS,
  PAGE_SIZE,
  cameraOffset,
  cellPlace,
  cellPosition,
  pageForBlock,
  visibleCells,
  type TileSize,
} from './grid'
import { spiralIndex } from './spiral'

// Round numbers so positions are easy to check by hand: pitch 110 x 70.
const tile: TileSize = { width: 100, height: 60, gap: 10 }

describe('blocks and pages', () => {
  it('groups cells into blocks of six columns by five rows, one page of thirty each', () => {
    expect([BLOCK_COLUMNS, BLOCK_ROWS, PAGE_SIZE]).toEqual([6, 5, 30])
  })

  it('numbers slots row by row inside a block, for blocks on both sides of the centre', () => {
    expect(cellPlace(0, 0, 10)).toMatchObject({ block: { x: 0, y: 0 }, slot: 0 })
    expect(cellPlace(5, 0, 10)).toMatchObject({ block: { x: 0, y: 0 }, slot: 5 })
    expect(cellPlace(0, 1, 10)).toMatchObject({ block: { x: 0, y: 0 }, slot: 6 })
    expect(cellPlace(5, 4, 10)).toMatchObject({ block: { x: 0, y: 0 }, slot: 29 })
    expect(cellPlace(6, 0, 10)).toMatchObject({ block: { x: 1, y: 0 }, slot: 0 })
    expect(cellPlace(-1, -1, 10)).toMatchObject({ block: { x: -1, y: -1 }, slot: 29 })
    expect(cellPlace(-6, -5, 10)).toMatchObject({ block: { x: -1, y: -1 }, slot: 0 })
  })

  it('shows page 0 in the centre block and the spiral index modulo the page count elsewhere', () => {
    expect(cellPlace(2, 3, 7).page).toBe(0)
    expect(pageForBlock({ x: 1, y: 0 }, 7)).toBe(1)
    expect(pageForBlock({ x: 2, y: -1 }, 7)).toBe(spiralIndex(2, -1) % 7)
    expect(pageForBlock({ x: -3, y: 4 }, 1)).toBe(0)
  })

  it('leaves the page unknown, without dividing by zero, until the page count is known and non-zero', () => {
    expect(pageForBlock({ x: 1, y: 1 }, null)).toBeNull()
    expect(pageForBlock({ x: 1, y: 1 }, 0)).toBeNull()
    expect(cellPlace(7, 0, 0).page).toBeNull()
  })
})

describe('cellPosition', () => {
  it('centres block (0, 0) on the world origin', () => {
    const first = cellPosition(0, 0, tile)
    const last = cellPosition(BLOCK_COLUMNS - 1, BLOCK_ROWS - 1, tile)
    expect(first.x).toBe(-(last.x + tile.width))
    expect(first.y).toBe(-(last.y + tile.height))
    expect(first).toEqual({ x: -325, y: -170 })
  })

  it('steps one pitch (tile plus gap) per cell in both directions', () => {
    expect(cellPosition(1, 0, tile)).toEqual({ x: -215, y: -170 })
    expect(cellPosition(-1, 2, tile)).toEqual({ x: -435, y: -30 })
  })
})

describe('cameraOffset', () => {
  it('puts the camera point at the centre of the viewport', () => {
    expect(cameraOffset({ x: 0, y: 0 }, { width: 800, height: 600 })).toEqual({ x: 400, y: 300 })
    expect(cameraOffset({ x: 150, y: -40 }, { width: 800, height: 600 })).toEqual({ x: 250, y: 340 })
  })
})

describe('visibleCells', () => {
  const viewport = { width: 330, height: 140 }

  it('returns exactly the cells whose tiles overlap the viewport, keyed by cell coordinates', () => {
    // Camera at the origin: world x from -165 to 165, y from -70 to 70.
    // Columns 0 to 5 span [-325, -225], [-215, -115], [-105, -5], [5, 105], [115, 215], [225, 325]:
    // 1 to 4 overlap. Rows 0 to 4 span [-170, -110], [-100, -40], [-30, 30], [40, 100], [110, 170]: 1 to 3.
    const cells = visibleCells({ x: 0, y: 0 }, viewport, { tile, overscan: 0, pageCount: 3 })
    const cols = [...new Set(cells.map((c) => c.col))].sort((a, b) => a - b)
    const rows = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b)
    expect(cols).toEqual([1, 2, 3, 4])
    expect(rows).toEqual([1, 2, 3])
    expect(cells).toHaveLength(12)
    expect(cells.find((c) => c.key === '2:2')).toEqual({
      key: '2:2',
      col: 2,
      row: 2,
      block: { x: 0, y: 0 },
      page: 0,
      slot: 14,
      x: -105,
      y: -30,
    })
  })

  it('leaves out a tile that only touches the viewport edge or sits wholly in a gap', () => {
    // World x from -115 to 215: col 1 ends exactly at -115, so it is out.
    const cells = visibleCells({ x: 50, y: 0 }, viewport, { tile, overscan: 0, pageCount: 3 })
    expect(Math.min(...cells.map((c) => c.col))).toBe(2)
  })

  it('adds the overscan in whole cells on every side', () => {
    const cells = visibleCells({ x: 0, y: 0 }, viewport, { tile, overscan: 2, pageCount: 3 })
    const cols = [...new Set(cells.map((c) => c.col))].sort((a, b) => a - b)
    const rows = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b)
    expect(cols).toEqual([-1, 0, 1, 2, 3, 4, 5, 6])
    expect(rows).toEqual([-1, 0, 1, 2, 3, 4, 5])
    expect(cells.find((c) => c.key === '6:5')).toMatchObject({ block: { x: 1, y: 1 }, page: spiralIndex(1, 1) % 3, slot: 0 })
  })

  it('keeps going far from the centre and repeats pages there', () => {
    const far = { x: 1_000_000, y: -2_500_000 }
    const cells = visibleCells(far, viewport, { tile, overscan: 0, pageCount: 4 })
    expect(cells.length).toBeGreaterThan(0)
    for (const c of cells) {
      expect(c.page).toBeGreaterThanOrEqual(0)
      expect(c.page).toBeLessThan(4)
      expect(c.x + tile.width).toBeGreaterThan(far.x - viewport.width / 2)
      expect(c.x).toBeLessThan(far.x + viewport.width / 2)
    }
  })

  it('reports the page as unknown while the page count is not known', () => {
    const cells = visibleCells({ x: 0, y: 0 }, viewport, { tile, overscan: 3, pageCount: null })
    expect(cells.every((c) => c.page === null)).toBe(true)
  })
})
