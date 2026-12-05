import { spiralIndex } from './spiral'

// The museum plane: an endless grid of equal cells, grouped into blocks of six columns by five
// rows. Each block shows one catalog page of thirty, slots filled row by row. Block (x, y) shows
// page spiralIndex(x, y) mod pageCount, so block (0, 0) holds page 0 and far blocks repeat pages.
//
// World coordinates are pixels with block (0, 0) centred on the origin. The camera is the world
// point shown at the centre of the viewport.

export const BLOCK_COLUMNS = 6
export const BLOCK_ROWS = 5
export const PAGE_SIZE = BLOCK_COLUMNS * BLOCK_ROWS

export interface TileSize {
  width: number
  height: number
  gap: number
}
export interface Point {
  x: number
  y: number
}
export interface Size {
  width: number
  height: number
}

export interface CellPlace {
  block: Point
  page: number | null // null while the page count is unknown or zero
  slot: number // 0 to 29, row by row inside the block
}

export interface GridCell extends CellPlace {
  key: string // the cell's coordinates, stable as the camera moves
  col: number
  row: number
  x: number // world position of the tile's top-left corner
  y: number
}

export function pageForBlock(block: Point, pageCount: number | null): number | null {
  if (!pageCount) return null
  return spiralIndex(block.x, block.y) % pageCount
}

export function cellPlace(col: number, row: number, pageCount: number | null): CellPlace {
  const block = { x: Math.floor(col / BLOCK_COLUMNS), y: Math.floor(row / BLOCK_ROWS) }
  const slot = (row - block.y * BLOCK_ROWS) * BLOCK_COLUMNS + (col - block.x * BLOCK_COLUMNS)
  return { block, page: pageForBlock(block, pageCount), slot }
}

function pitch(tile: TileSize): Point {
  return { x: tile.width + tile.gap, y: tile.height + tile.gap }
}

// Distance from the centre of block (0, 0) to the outer edge of its first tile.
function halfBlock(tile: TileSize): Point {
  const p = pitch(tile)
  return { x: (BLOCK_COLUMNS * p.x - tile.gap) / 2, y: (BLOCK_ROWS * p.y - tile.gap) / 2 }
}

export function cellPosition(col: number, row: number, tile: TileSize): Point {
  const p = pitch(tile)
  const half = halfBlock(tile)
  return { x: col * p.x - half.x, y: row * p.y - half.y }
}

// The translation that puts the world under a viewport-sized layer so the camera point sits at
// its centre.
export function cameraOffset(camera: Point, viewport: Size): Point {
  return { x: viewport.width / 2 - camera.x, y: viewport.height / 2 - camera.y }
}

export interface VisibleCellsOptions {
  tile: TileSize
  overscan: number // whole cells added on every side
  pageCount: number | null
}

// The cells whose tiles overlap the viewport, plus the overscan, in row-major order.
export function visibleCells(camera: Point, viewport: Size, { tile, overscan, pageCount }: VisibleCellsOptions): GridCell[] {
  const p = pitch(tile)
  const half = halfBlock(tile)
  const left = camera.x - viewport.width / 2 + half.x
  const top = camera.y - viewport.height / 2 + half.y
  const right = left + viewport.width
  const bottom = top + viewport.height

  // A tile at col spans [col * p.x, col * p.x + width] in these shifted coordinates.
  const firstCol = Math.floor((left - tile.width) / p.x) + 1 - overscan
  const lastCol = Math.ceil(right / p.x) - 1 + overscan
  const firstRow = Math.floor((top - tile.height) / p.y) + 1 - overscan
  const lastRow = Math.ceil(bottom / p.y) - 1 + overscan

  const cells: GridCell[] = []
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      cells.push({ key: `${col}:${row}`, col, row, ...cellPlace(col, row, pageCount), ...cellPosition(col, row, tile) })
    }
  }
  return cells
}
