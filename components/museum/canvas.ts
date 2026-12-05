import type { Artwork } from '@/lib/contracts/artwork'
import { museumConfig } from './museum.config'

// What the canvas needs from each piece. The page sends only this, not the whole record.
export type CanvasPiece = Pick<Artwork, 'id' | 'source' | 'kind' | 'title' | 'artist' | 'dateText' | 'thumb' | 'width' | 'height' | 'colors'>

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

export function clampScale(scale: number, min: number = museumConfig.zoom.min): number {
  return Math.min(museumConfig.zoom.max, Math.max(min, scale))
}

// Zoomed out past this, the wall is drawn at half size and scaled up by less. The pieces are small
// on screen by then, so nothing is lost to the eye, and the browser holds a quarter of the pixels.
export const HALF_DETAIL_BELOW = 0.5

// The size the wall is drawn at for a zoom: 1 is full size, 0.5 is half. `current` is what it is drawn
// at now; there is a little slack either side of the line so a pinch resting on it does not flip back
// and forth.
export function detailFor(scale: number, current = 1): number {
  if (current === 1) return scale < HALF_DETAIL_BELOW - 0.02 ? 0.5 : 1
  return scale > HALF_DETAIL_BELOW + 0.02 ? 1 : 0.5
}

/** Roughly what one decoded piece costs the browser: a 480 px wide picture at four bytes a pixel. */
export const PIECE_BYTES = 1_200_000

// The furthest a touch screen may zoom out. A phone's browser draws the whole wall layer at the
// screen's full pixel density however small the zoom makes it, and keeps every piece on it decoded,
// so fully zoomed out at full size it held over a gigabyte and the browser reloaded the page. This is
// the smallest scale at which the drawn wall and its pieces stay within `budget` bytes: never further
// out than the wall's own limit, never closer than where the wall opens.
export function touchMinScale(viewWidth: number, viewHeight: number, pixelRatio: number, budget: number = museumConfig.zoom.touchMemoryBudget): number {
  const { min, initial } = museumConfig.zoom
  for (let step = Math.round(min * 100); step < Math.round(initial * 100); step++) {
    const scale = step / 100
    // The most cells visibleCells can ask for at this scale, spare ones included.
    const cols = Math.ceil(viewWidth / (scale * cell.width)) + 4
    const rows = Math.ceil(viewHeight / (scale * cell.height)) + 4
    const detail = detailFor(scale)
    const layerBytes = cell.width * cell.height * pixelRatio * pixelRatio * detail * detail * 4
    if (cols * rows * (layerBytes + PIECE_BYTES) <= budget) return scale
  }
  return initial
}

const mod = (n: number, m: number) => ((n % m) + m) % m

// A fixed shuffle of 0..count-1, so neighbours on the wall are unrelated pieces.
function shuffled(count: number, seed: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  let s = seed >>> 0
  for (let i = count - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296
    const j = Math.floor(r * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

// Each row is the shuffled catalog shifted by `stride`. The stride is chosen so that the nearest
// repeat of any piece is as far away as it can be.
function bestStride(count: number): number {
  let best = 1
  let bestDistance = -1
  for (let q = 1; q < count; q++) {
    let nearest = Infinity
    for (let dr = 1; dr <= 64 && nearest > bestDistance; dr++) {
      let dc = mod(-q * dr, count)
      if (dc > count / 2) dc -= count
      nearest = Math.min(nearest, Math.hypot(dc * cell.width, dr * cell.height))
    }
    if (nearest > bestDistance) {
      bestDistance = nearest
      best = q
    }
  }
  return best
}

export type WallLayout = (col: number, row: number) => number

// Which piece hangs in each cell. The same cell always shows the same piece, however far you
// wander, and no piece appears twice on one screen.
export function wallLayout(count: number, seed = 0x5eed): WallLayout {
  if (count <= 0) return () => 0
  const order = shuffled(count, seed)
  const stride = bestStride(count)
  return (col, row) => order[mod(col + row * stride, count)]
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

// Zooms to `scale` while keeping the world point under (px, py) where it is on screen. `min` is how
// far out this screen may go, when that is less far than the wall's own limit.
export function zoomAt(camera: Camera, scale: number, px: number, py: number, min?: number): Camera {
  const next = clampScale(scale, min)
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
