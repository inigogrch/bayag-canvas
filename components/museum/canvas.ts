import type { Artwork } from '@/lib/contracts/artwork'
import { museumConfig } from './museum.config'

// What the canvas needs from each piece. The page sends only this, not the whole record.
export type CanvasPiece = Pick<Artwork, 'id' | 'title' | 'artist' | 'dateText' | 'thumb' | 'width' | 'height' | 'colors'>

export interface Camera {
  x: number // screen position of world (0, 0)
  y: number
  scale: number
}

export interface CellRange {
  col0: number
  col1: number
  row0: number
  row1: number
}

export const cell = {
  width: museumConfig.tile.width + museumConfig.tile.gap,
  height: museumConfig.tile.height + museumConfig.tile.gap,
}

export function clampScale(scale: number): number {
  return Math.min(museumConfig.zoom.max, Math.max(museumConfig.zoom.min, scale))
}

// Which piece hangs in a cell. A hash, so the wall never visibly repeats in a pattern and the same
// cell always shows the same piece, however far you wander.
export function pieceIndexAt(col: number, row: number, count: number): number {
  let h = Math.imul(col | 0, 0x27d4eb2d) ^ Math.imul(row | 0, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) % count
}

// The cells that cover the viewport, with one cell to spare on every side.
export function visibleCells(camera: Camera, viewWidth: number, viewHeight: number): CellRange {
  const left = -camera.x / camera.scale
  const top = -camera.y / camera.scale
  const right = left + viewWidth / camera.scale
  const bottom = top + viewHeight / camera.scale
  return {
    col0: Math.floor(left / cell.width) - 1,
    col1: Math.ceil(right / cell.width) + 1,
    row0: Math.floor(top / cell.height) - 1,
    row1: Math.ceil(bottom / cell.height) + 1,
  }
}

export function sameRange(a: CellRange, b: CellRange): boolean {
  return a.col0 === b.col0 && a.col1 === b.col1 && a.row0 === b.row0 && a.row1 === b.row1
}

// Zooms to `scale` while keeping the world point under (px, py) where it is on screen.
export function zoomAt(camera: Camera, scale: number, px: number, py: number): Camera {
  const next = clampScale(scale)
  const ratio = next / camera.scale
  return { scale: next, x: px - (px - camera.x) * ratio, y: py - (py - camera.y) * ratio }
}

// The piece's box inside its tile: as large as fits, keeping its proportions.
export function fitInTile(width: number, height: number): { width: number; height: number } {
  const { width: tw, height: th } = museumConfig.tile
  const ratio = width / height
  if (ratio > tw / th) return { width: tw, height: Math.round(tw / ratio) }
  return { width: Math.round(th * ratio), height: th }
}
