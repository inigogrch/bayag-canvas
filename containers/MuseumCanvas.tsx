'use client'

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { ArtTile } from '@/components/museum/ArtTile'
import { museumConfig } from '@/components/museum/museum.config'
import { MuseumStatus } from '@/components/museum/MuseumStatus'
import { PieceLabel } from '@/components/museum/PieceLabel'
import { TilePlaceholder } from '@/components/museum/TilePlaceholder'
import { copy } from '@/content/copy'
import { FRAME_MS, glideStep, GLIDE_MIN_SPEED } from '@/lib/canvas/glide'
import { cameraOffset, cellPlace, cellPosition, PAGE_SIZE, pageForBlock, visibleCells, type GridCell, type Point, type Size } from '@/lib/canvas/grid'
import { apiErrorSchema, artworkPageSchema, type ArtworkPage } from '@/lib/contracts/api'
import type { Artwork } from '@/lib/contracts/artwork'
import { MAX_PICKS } from '@/lib/flow/reducer'
import { flowStore, useFlowStore } from '@/lib/flow/store'

const { tile } = museumConfig
const PITCH = { x: tile.width + tile.gap, y: tile.height + tile.gap }
// Whole cells mounted beyond each edge of the view, so a tile is in place before it shows.
const OVERSCAN = 1
// A press that travels less than this many pixels is a click, not a drag.
const DRAG_THRESHOLD = 6
// The release speed is measured over the last moments of a drag; a pointer held still for
// longer than this before letting go does not glide.
const VELOCITY_WINDOW_MS = 80
const MAX_SPEED = 6 // px/ms
// The camera follows the active tile when it comes closer than this to an edge of the view.
const FOLLOW_MARGIN = 80
// Share of the remaining distance the follow covers per frame at 60 frames a second.
const FOLLOW_RATE = 0.2

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

interface CellRef {
  col: number
  row: number
}

type PageReply = { ok: true; value: ArtworkPage } | { ok: false; message: string }

// One catalog page, or a message a person can read. Never a parse error.
async function fetchPage(page: number): Promise<PageReply> {
  let response: Response
  try {
    response = await fetch(`/api/artworks?page=${page}&size=${PAGE_SIZE}`)
  } catch {
    return { ok: false, message: copy.errors.network }
  }
  const json: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(json)
    const message = error.success ? error.data.error.message.trim() : ''
    return { ok: false, message: message || copy.errors.unexpected }
  }
  const parsed = artworkPageSchema.safeParse(json)
  if (!parsed.success) return { ok: false, message: copy.errors.unexpected }
  if (parsed.data.pageCount === 0 || parsed.data.items.length === 0) return { ok: false, message: copy.errors.catalogNotBuilt }
  return { ok: true, value: parsed.data }
}

// The cell whose tile centre is nearest to a world point.
function nearestCell(point: Point): CellRef {
  const origin = cellPosition(0, 0, tile)
  return {
    col: Math.round((point.x - origin.x - tile.width / 2) / PITCH.x),
    row: Math.round((point.y - origin.y - tile.height / 2) / PITCH.y),
  }
}

// Along one axis: where the camera must be for a tile spanning [start, start + length] to sit
// inside the view with the margin, or null when it already does.
function followAxis(camera: number, view: number, start: number, length: number): number | null {
  const half = view / 2
  if (length + 2 * FOLLOW_MARGIN >= view) return start + length / 2
  if (start - FOLLOW_MARGIN < camera - half) return start - FOLLOW_MARGIN + half
  if (start + length + FOLLOW_MARGIN > camera + half) return start + length + FOLLOW_MARGIN - half
  return null
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

interface CellHandlers {
  click(cell: CellRef, artwork: Artwork): void
  hover(event: ReactPointerEvent, cell: CellRef): void
}

interface CellProps {
  id: string
  col: number
  row: number
  x: number
  y: number
  artwork: Artwork | null
  picked: boolean
  pickNumber: number | null
  canPick: boolean
  active: boolean
  focusRing: boolean
  handlers: CellHandlers
}

// One box in the world, sized and placed by the canvas. Memoised so that only cells whose
// piece, pick or active state changed render again.
const Cell = memo(function Cell({ id, col, row, x, y, artwork, picked, pickNumber, canPick, active, focusRing, handlers }: CellProps) {
  const controls = useMemo<ComponentPropsWithRef<'button'>>(
    () =>
      artwork
        ? {
            id,
            tabIndex: -1,
            onClick: () => handlers.click({ col, row }, artwork),
            onPointerMove: (event) => handlers.hover(event, { col, row }),
          }
        : {},
    [id, col, row, artwork, handlers],
  )
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: tile.width,
        height: tile.height,
        borderRadius: 'var(--radius-1)',
        outline: focusRing ? '2px solid var(--focus)' : undefined,
        outlineOffset: 2,
      }}
    >
      {artwork ? (
        <ArtTile artwork={artwork} picked={picked} pickNumber={pickNumber} canPick={canPick} active={active} controls={controls} />
      ) : (
        <TilePlaceholder />
      )}
    </div>
  )
})

interface Drag {
  pointerId: number
  start: Point
  last: Point
  moved: boolean
  samples: Array<{ t: number; x: number; y: number }>
}

export interface MuseumCanvasProps {
  interactive: boolean
}

// The live museum: an endless grid that fills its parent. Only the cells near the view are
// mounted; the camera moves by writing a transform, so React renders again only when the set
// of mounted cells, the loaded pages, the picks or the active tile change.
export function MuseumCanvas({ interactive }: MuseumCanvasProps) {
  const idPrefix = useId()
  const hintId = `${idPrefix}hint`
  const tileId = useCallback((cell: CellRef) => `${idPrefix}tile-${cell.col}_${cell.row}`, [idPrefix])

  const picks = useFlowStore((s) => s.picks)

  const rootRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)

  // Camera and motion live in refs: moving never renders.
  const camera = useRef<Point>({ x: 0, y: 0 })
  const viewport = useRef<Size | null>(null)
  const rangeKey = useRef('')
  const motion = useRef<{ velocity: Point | null; target: Point | null; frame: number | null; last: number }>({
    velocity: null,
    target: null,
    frame: null,
    last: 0,
  })
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const pressing = useRef(false)

  const [cells, setCells] = useState<GridCell[]>([])
  const [active, setActiveState] = useState<CellRef | null>(null)
  const activeRef = useRef<CellRef | null>(null)
  const [focusRing, setFocusRing] = useState(false)

  // Pages, loaded on demand and kept.
  const [pages, setPages] = useState<ReadonlyMap<number, Artwork[]>>(() => new Map())
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const inFlight = useRef(new Set<number>())
  const alive = useRef(false)

  const setActive = useCallback((cell: CellRef | null) => {
    const prev = activeRef.current
    if (prev && cell && prev.col === cell.col && prev.row === cell.row) return
    activeRef.current = cell
    setActiveState(cell)
  }, [])

  // Puts the layer under the camera and remounts cells when the visible range changes.
  const sync = useCallback(() => {
    const view = viewport.current
    const layer = layerRef.current
    if (!view || !layer) return
    const offset = cameraOffset(camera.current, view)
    layer.style.transform = `translate3d(${offset.x}px, ${offset.y}px, 0)`
    const next = visibleCells(camera.current, view, { tile, overscan: OVERSCAN, pageCount: null })
    const key = next.length ? `${next[0].key}/${next[next.length - 1].key}` : ''
    if (key !== rangeKey.current) {
      rangeKey.current = key
      setCells(next)
    }
  }, [])

  // One animation loop for the glide after a drag and for following the active tile.
  const startMotion = useCallback(() => {
    const m = motion.current
    if (m.frame !== null) return
    m.last = performance.now()
    const tick = (now: number) => {
      const dt = Math.max(0, now - m.last)
      m.last = now
      if (m.velocity) {
        const step = glideStep(camera.current, m.velocity, museumConfig.drag.friction, dt)
        camera.current = step.camera
        m.velocity = step.moving ? step.velocity : null
      } else if (m.target) {
        const share = 1 - (1 - FOLLOW_RATE) ** (dt / FRAME_MS)
        const c = camera.current
        const next = { x: c.x + (m.target.x - c.x) * share, y: c.y + (m.target.y - c.y) * share }
        if (Math.hypot(m.target.x - next.x, m.target.y - next.y) < 0.5) {
          camera.current = m.target
          m.target = null
        } else {
          camera.current = next
        }
      }
      sync()
      m.frame = m.velocity || m.target ? requestAnimationFrame(tick) : null
    }
    m.frame = requestAnimationFrame(tick)
  }, [sync])

  const stopMotion = useCallback(() => {
    const m = motion.current
    if (m.frame !== null) cancelAnimationFrame(m.frame)
    m.frame = null
    m.velocity = null
    m.target = null
  }, [])

  // Measure the parent's box, now and whenever it changes.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const measure = () => {
      viewport.current = { width: root.clientWidth, height: root.clientHeight }
      sync()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [sync])

  useEffect(() => stopMotion, [stopMotion])

  // Load page 0 first; once its page count is known, the page of every mounted block.
  // One request per page at a time; a failure stops loading until the retry.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (loadError) return
    const wanted = new Set<number>()
    if (pageCount === null) wanted.add(0)
    else for (const cell of cells) wanted.add(pageForBlock(cell.block, pageCount)!)
    for (const page of wanted) {
      if (pages.has(page) || inFlight.current.has(page)) continue
      inFlight.current.add(page)
      void fetchPage(page).then((reply) => {
        inFlight.current.delete(page)
        if (!alive.current) return
        if (!reply.ok) {
          setLoadError(reply.message)
          return
        }
        setPages((prev) => new Map(prev).set(page, reply.value.items))
        setPageCount(reply.value.pageCount)
      })
    }
  }, [cells, pageCount, pages, loadError])

  const artworkAt = useCallback(
    (cell: CellRef): Artwork | null => {
      const { block, slot } = cellPlace(cell.col, cell.row, null)
      const page = pageForBlock(block, pageCount)
      return page === null ? null : (pages.get(page)?.[slot] ?? null)
    },
    [pages, pageCount],
  )

  const togglePick = useCallback((artwork: Artwork) => flowStore.getState().togglePick(artwork), [])

  const handlers = useMemo<CellHandlers>(
    () => ({
      click(cell, artwork) {
        if (!interactive) return
        setActive(cell)
        togglePick(artwork)
      },
      // Only a mouse that really moved makes its tile active. A tile gliding under a resting
      // pointer, while the camera follows the keyboard, must not take the active tile away.
      hover(event, cell) {
        if (!interactive || event.pointerType !== 'mouse' || drag.current) return
        if (event.movementX === 0 && event.movementY === 0) return
        setActive(cell)
      },
    }),
    [interactive, setActive, togglePick],
  )

  // Wheel and trackpad pan on both axes. Registered by hand: a passive React listener could not
  // stop the page from scrolling.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !interactive) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return // a pinch stays the browser's zoom
      event.preventDefault()
      stopMotion()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1
      const speed = museumConfig.wheel.speed * unit
      camera.current = { x: camera.current.x + event.deltaX * speed, y: camera.current.y + event.deltaY * speed }
      sync()
    }
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => root.removeEventListener('wheel', onWheel)
  }, [interactive, stopMotion, sync])

  // Leaving the museum step stops any glide or drag in progress.
  useEffect(() => {
    if (interactive) return
    stopMotion()
    drag.current = null
  }, [interactive, stopMotion])

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    // No text selection or image drag; focus comes to the grid itself, never to a tile.
    event.preventDefault()
    pressing.current = true
    rootRef.current?.focus({ preventScroll: true })
    pressing.current = false
    if (focusRing) setFocusRing(false)
    // A press that stops a glide only stops it: its click picks nothing.
    suppressClick.current = motion.current.velocity !== null
    stopMotion()
    const at = { x: event.clientX, y: event.clientY }
    drag.current = { pointerId: event.pointerId, start: at, last: at, moved: false, samples: [{ t: performance.now(), ...at }] }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || event.pointerId !== d.pointerId) return
    // The release happened where the grid could not see it: the drag is over, without a glide.
    if (event.pointerType === 'mouse' && (event.buttons & 1) === 0) {
      drag.current = null
      if (d.moved) {
        event.currentTarget.style.cursor = 'grab'
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
      }
      return
    }
    const at = { x: event.clientX, y: event.clientY }
    if (!d.moved) {
      if (Math.hypot(at.x - d.start.x, at.y - d.start.y) < DRAG_THRESHOLD) return
      d.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.style.cursor = 'grabbing'
    }
    camera.current = { x: camera.current.x - (at.x - d.last.x), y: camera.current.y - (at.y - d.last.y) }
    d.last = at
    const t = performance.now()
    d.samples.push({ t, ...at })
    while (d.samples.length > 2 && t - d.samples[0].t > VELOCITY_WINDOW_MS) d.samples.shift()
    sync()
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>, glide: boolean) {
    const d = drag.current
    if (!d || event.pointerId !== d.pointerId) return
    drag.current = null
    if (!d.moved) return
    suppressClick.current = true
    event.currentTarget.style.cursor = 'grab'
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (!glide || prefersReducedMotion()) return

    const t = performance.now()
    const first = d.samples[0]
    const last = d.samples[d.samples.length - 1]
    const span = last.t - first.t
    if (span <= 0 || t - last.t > VELOCITY_WINDOW_MS) return
    let velocity = { x: -(last.x - first.x) / span, y: -(last.y - first.y) / span }
    const speed = Math.hypot(velocity.x, velocity.y)
    if (speed < GLIDE_MIN_SPEED) return
    if (speed > MAX_SPEED) velocity = { x: (velocity.x / speed) * MAX_SPEED, y: (velocity.y / speed) * MAX_SPEED }
    motion.current.velocity = velocity
    startMotion()
  }

  // The click that ends a drag, or that ends a press which stopped a glide, is not a pick.
  // Every click clears the guard, so it never outlives the click it was armed for.
  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current) return
    suppressClick.current = false
    event.stopPropagation()
  }

  // Brings a cell into view: a glide to it, or a jump with reduced motion.
  function follow(cell: CellRef) {
    const view = viewport.current
    if (!view) return
    const at = cellPosition(cell.col, cell.row, tile)
    const c = camera.current
    const x = followAxis(c.x, view.width, at.x, tile.width)
    const y = followAxis(c.y, view.height, at.y, tile.height)
    if (x === null && y === null) return
    const target = { x: x ?? c.x, y: y ?? c.y }
    stopMotion()
    if (prefersReducedMotion()) {
      camera.current = target
      sync()
      return
    }
    motion.current.target = target
    startMotion()
  }

  // Whether a cell is in view, or will be once the camera reaches the tile it is following.
  function inView(cell: CellRef): boolean {
    const view = viewport.current
    if (!view) return false
    const at = cellPosition(cell.col, cell.row, tile)
    const c = motion.current.target ?? camera.current
    return (
      at.x + tile.width > c.x - view.width / 2 &&
      at.x < c.x + view.width / 2 &&
      at.y + tile.height > c.y - view.height / 2 &&
      at.y < c.y + view.height / 2
    )
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Keys pressed on a control inside the grid, such as the retry button, are that control's.
    if (!interactive || event.target !== event.currentTarget) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      setFocusRing(true)
      const current = activeRef.current
      // From the active tile, or from the centre of the view when it has moved out of sight.
      const next = current && inView(current) ? { col: current.col + arrow.x, row: current.row + arrow.y } : nearestCell(camera.current)
      setActive(next)
      follow(next)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setFocusRing(true)
      const current = activeRef.current
      // Like the arrows: when the active piece has moved out of sight, the press only brings
      // the active piece back to the centre of the view.
      if (!current || !inView(current)) {
        setActive(nearestCell(camera.current))
        return
      }
      const artwork = artworkAt(current)
      if (artwork) togglePick(artwork)
    }
  }

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (!activeRef.current || !inView(activeRef.current)) setActive(nearestCell(camera.current))
    // The ring shows when focus came from the keyboard, not from a press on the grid.
    setFocusRing(!pressing.current)
  }

  const pickIndex = useMemo(() => new Map(picks.map((p, i) => [p.id, i])), [picks])
  const canPickMore = picks.length < MAX_PICKS
  const activeArtwork = active ? artworkAt(active) : null

  const status: 'loading' | 'error' | null = loadError ? 'error' : pageCount === null ? 'loading' : null

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={copy.museum.label}
      aria-describedby={hintId}
      aria-activedescendant={active && activeArtwork ? tileId(active) : undefined}
      tabIndex={interactive ? 0 : -1}
      inert={!interactive}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endDrag(event, true)}
      onPointerCancel={(event) => endDrag(event, false)}
      onClickCapture={onClickCapture}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={() => setFocusRing(false)}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        touchAction: 'none',
        overscrollBehavior: 'none',
        userSelect: 'none',
        cursor: 'grab',
        outline: 'none',
      }}
    >
      <div ref={layerRef} style={{ position: 'absolute', left: 0, top: 0, willChange: 'transform' }}>
        {cells.map((cell) => {
          const artwork = artworkAt(cell)
          const index = artwork ? pickIndex.get(artwork.id) : undefined
          const isActive = active !== null && active.col === cell.col && active.row === cell.row
          return (
            <Cell
              key={cell.key}
              id={tileId(cell)}
              col={cell.col}
              row={cell.row}
              x={cell.x}
              y={cell.y}
              artwork={artwork}
              picked={index !== undefined}
              pickNumber={index === undefined ? null : index + 1}
              canPick={index !== undefined || canPickMore}
              active={isActive}
              focusRing={isActive && focusRing}
              handlers={handlers}
            />
          )
        })}
      </div>

      {/* Overlays never take the pointer, except the retry button of a failed load. */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' }}>
        <PieceLabel artwork={activeArtwork} />
      </div>

      {status && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          <div style={{ pointerEvents: status === 'error' ? 'auto' : 'none' }}>
            <MuseumStatus
              status={status}
              message={status === 'error' ? loadError : null}
              onRetry={status === 'error' ? () => setLoadError(null) : null}
            />
          </div>
        </div>
      )}

      <p
        id={hintId}
        style={{ position: 'absolute', width: 1, height: 1, margin: -1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' }}
      >
        {copy.museum.instructions}
      </p>
    </div>
  )
}
