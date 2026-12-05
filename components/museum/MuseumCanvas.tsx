'use client'

import { memo, useCallback, type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useReducedMotion } from 'motion/react'
import { cell, clampScale, detailFor, fitInTile, sameRange, touchMinScale, visibleCells, wallLayout, zoomAt, type Camera, type CanvasPiece, type CellRange } from './canvas'
import { museumConfig, type Vignette } from './museum.config'
import styles from './canvas.module.css'

export interface MuseumCanvasProps {
  pieces: CanvasPiece[]
  pickedIds: string[]
  maxPicks: number
  initialCamera: Camera | null
  onToggle(id: string): void
  onCameraSettle(camera: Camera): void
}

// The vignette's numbers as the CSS variables canvas.module.css reads.
function vignetteVars(v: Vignette): CSSProperties {
  return {
    '--vx': `${v.sides}px`,
    '--vy': `${v.topBottom}px`,
    '--ve': v.edge,
    '--vm': v.edge + (1 - v.edge) * v.curve,
    '--vc': v.corners,
    '--vr': `${v.cornerReach}%`,
  } as CSSProperties
}

const DRAG_THRESHOLD = 5 // px a pointer moves before a press becomes a drag
const KEY_PAN = 160

// An endless wall of pieces in every direction. Drag or scroll to wander, pinch or ⌘-scroll to zoom,
// tap a piece to pick it. Only the cells on screen are rendered.
export function MuseumCanvas({ pieces, pickedIds, maxPicks, initialCamera, onToggle, onCameraSettle }: MuseumCanvasProps) {
  const reduceMotion = useReducedMotion() ?? false
  const viewportRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const camera = useRef<Camera>(initialCamera ?? { x: 0, y: 0, scale: museumConfig.zoom.initial })
  // How far out this screen may zoom. A touch screen stops sooner than the wall's own limit (see touchMinScale).
  const minScale = useRef(museumConfig.zoom.min)
  // The size the pieces are drawn at: full, or half once the wall is zoomed well out (see detailFor).
  // The state resizes the tiles; the ref is what the tiles on screen were last drawn at, so the layer's
  // scale and the tiles' size always change in the same frame.
  const [detail, setDetail] = useState(() => detailFor(initialCamera?.scale ?? museumConfig.zoom.initial))
  const drawnDetail = useRef(detail)
  const [range, setRange] = useState<CellRange | null>(null)
  const [zoomLabel, setZoomLabel] = useState(() => Math.round((initialCamera?.scale ?? museumConfig.zoom.initial) * 100))
  const [hovered, setHovered] = useState<CanvasPiece | null>(null)
  const frame = useRef(0)
  const glide = useRef(0)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onSettleRef = useRef(onCameraSettle)
  useEffect(() => {
    onSettleRef.current = onCameraSettle
  })

  const picked = useMemo(() => new Map(pickedIds.map((id, i) => [id, i + 1])), [pickedIds])
  const full = pickedIds.length >= maxPicks

  // Writes the camera to the layer and re-renders only when a new row or column comes into view.
  const apply = useCallback(() => {
    frame.current = 0
    const view = viewportRef.current
    const layer = layerRef.current
    if (!view || !layer) return
    const { x, y, scale } = camera.current
    // The tiles are drawn at `drawn` of their full size, so the layer is scaled by the rest.
    const drawn = drawnDetail.current
    layer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale / drawn})`
    layer.style.setProperty('--zoom', String(scale / drawn))
    setDetail(detailFor(scale, drawn))
    const next = visibleCells(camera.current, view.clientWidth, view.clientHeight)
    setRange((current) => (current && sameRange(current, next) ? current : next))
    setZoomLabel(Math.round(scale * 100))
    if (settleTimer.current) clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => onSettleRef.current({ ...camera.current }), 300)
  }, [])

  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(apply)
  }, [apply])

  const stopGlide = useCallback(() => {
    if (glide.current) cancelAnimationFrame(glide.current)
    glide.current = 0
  }, [])

  // Eases the camera to a target; jumps when motion is reduced.
  const animateTo = useCallback(
    (target: Camera) => {
      stopGlide()
      if (reduceMotion) {
        camera.current = target
        schedule()
        return
      }
      const from = { ...camera.current }
      const start = performance.now()
      const duration = 260
      const step = (now: number) => {
        // A frame's timestamp can fall just before `start`; never run the ease backwards.
        const t = Math.min(1, Math.max(0, (now - start) / duration))
        const e = 1 - Math.pow(1 - t, 3)
        // Interpolate scale geometrically so the zoom feels even.
        const scale = from.scale * Math.pow(target.scale / from.scale, e)
        const k = (scale - from.scale) / (target.scale - from.scale || 1)
        camera.current = {
          scale,
          x: from.x + (target.x - from.x) * (target.scale === from.scale ? e : k),
          y: from.y + (target.y - from.y) * (target.scale === from.scale ? e : k),
        }
        apply()
        glide.current = t < 1 ? requestAnimationFrame(step) : 0
      }
      glide.current = requestAnimationFrame(step)
    },
    [apply, reduceMotion, schedule, stopGlide],
  )

  // Sets how far out this screen may zoom, and brings a camera that is further out (a saved one, or
  // one from before the screen turned) back within it, around the middle of the screen.
  const fitZoomLimit = useCallback(() => {
    const view = viewportRef.current
    if (!view) return
    const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
    // Some browsers say how much memory the device has (in GB, capped at 8): a small phone gets a
    // smaller budget and a large one a bigger one. Where the browser will not say, the budget stands.
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    const budget = museumConfig.zoom.touchMemoryBudget * (memory ? Math.min(1.5, Math.max(0.5, memory / 4)) : 1)
    minScale.current = touch ? touchMinScale(view.clientWidth, view.clientHeight, window.devicePixelRatio || 1, budget) : museumConfig.zoom.min
    if (camera.current.scale < minScale.current) {
      camera.current = zoomAt(camera.current, minScale.current, view.clientWidth / 2, view.clientHeight / 2, minScale.current)
    }
  }, [])

  // The tiles have just been redrawn at a new size: rescale the layer to match before the browser paints.
  useLayoutEffect(() => {
    if (drawnDetail.current === detail) return
    drawnDetail.current = detail
    apply()
  }, [detail, apply])

  // First placement: centre the world origin unless a saved camera came in.
  useLayoutEffect(() => {
    const view = viewportRef.current
    if (!view) return
    if (!initialCamera) {
      const scale = camera.current.scale
      camera.current = { scale, x: view.clientWidth / 2 - (cell.width * scale) / 2, y: view.clientHeight / 2 - (cell.height * scale) / 2 }
    }
    fitZoomLimit()
    apply()
    const observer = new ResizeObserver(() => {
      fitZoomLimit()
      schedule()
    })
    observer.observe(view)
    return () => {
      observer.disconnect()
      if (frame.current) cancelAnimationFrame(frame.current)
      stopGlide()
      if (settleTimer.current) clearTimeout(settleTimer.current)
    }
    // Runs once: the camera lives in a ref after this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Wheel and Safari's gesture events need non-passive listeners to keep the page itself from zooming.
  useEffect(() => {
    const view = viewportRef.current
    if (!view) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      stopGlide()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.clientHeight : 1
      const rect = view.getBoundingClientRect()
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * unit * 0.01)
        camera.current = zoomAt(camera.current, camera.current.scale * factor, event.clientX - rect.left, event.clientY - rect.top, minScale.current)
      } else {
        const speed = museumConfig.wheel.speed
        camera.current = { ...camera.current, x: camera.current.x - event.deltaX * unit * speed, y: camera.current.y - event.deltaY * unit * speed }
      }
      schedule()
    }
    let gestureStart = 1
    const onGestureStart = (event: Event) => {
      event.preventDefault()
      gestureStart = camera.current.scale
    }
    const onGestureChange = (event: Event) => {
      event.preventDefault()
      const e = event as Event & { scale: number; clientX: number; clientY: number }
      const rect = view.getBoundingClientRect()
      camera.current = zoomAt(camera.current, gestureStart * e.scale, e.clientX - rect.left, e.clientY - rect.top, minScale.current)
      schedule()
    }
    view.addEventListener('wheel', onWheel, { passive: false })
    view.addEventListener('gesturestart', onGestureStart)
    view.addEventListener('gesturechange', onGestureChange)
    return () => {
      view.removeEventListener('wheel', onWheel)
      view.removeEventListener('gesturestart', onGestureStart)
      view.removeEventListener('gesturechange', onGestureChange)
    }
  }, [schedule, stopGlide])

  // Drag to pan (with a glide on release), two fingers to pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef({ active: false, startX: 0, startY: 0, lastT: 0, vx: 0, vy: 0, pinchDist: 0 })
  const suppressClick = useRef(false)

  function onPointerDown(event: ReactPointerEvent) {
    if (event.button !== 0) return
    stopGlide()
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const d = drag.current
    d.startX = event.clientX
    d.startY = event.clientY
    d.lastT = performance.now()
    d.vx = 0
    d.vy = 0
    d.active = false
    suppressClick.current = false
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      d.pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
      d.active = true
    }
  }

  function onPointerMove(event: ReactPointerEvent) {
    const prev = pointers.current.get(event.pointerId)
    if (!prev) return
    const d = drag.current
    const view = viewportRef.current!
    const now = performance.now()

    if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)![1]
      const midBefore = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 }
      const midAfter = { x: (event.clientX + other.x) / 2, y: (event.clientY + other.y) / 2 }
      const dist = Math.hypot(event.clientX - other.x, event.clientY - other.y)
      const rect = view.getBoundingClientRect()
      const zoomed = zoomAt(camera.current, camera.current.scale * (dist / (d.pinchDist || dist)), midAfter.x - rect.left, midAfter.y - rect.top, minScale.current)
      camera.current = { ...zoomed, x: zoomed.x + midAfter.x - midBefore.x, y: zoomed.y + midAfter.y - midBefore.y }
      d.pinchDist = dist
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      suppressClick.current = true
      schedule()
      return
    }

    if (!d.active && Math.hypot(event.clientX - d.startX, event.clientY - d.startY) > DRAG_THRESHOLD) {
      d.active = true
      suppressClick.current = true
      view.setPointerCapture(event.pointerId)
      view.dataset.dragging = 'true'
    }
    if (d.active) {
      const dx = event.clientX - prev.x
      const dy = event.clientY - prev.y
      const dt = Math.max(1, now - d.lastT)
      d.vx = 0.8 * (dx / dt) + 0.2 * d.vx
      d.vy = 0.8 * (dy / dt) + 0.2 * d.vy
      d.lastT = now
      camera.current = { ...camera.current, x: camera.current.x + dx, y: camera.current.y + dy }
      schedule()
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  function onPointerUp(event: ReactPointerEvent) {
    const wasDragging = drag.current.active && pointers.current.size === 1
    pointers.current.delete(event.pointerId)
    const view = viewportRef.current!
    if (view.hasPointerCapture(event.pointerId)) view.releasePointerCapture(event.pointerId)
    if (pointers.current.size > 0) return
    delete view.dataset.dragging
    drag.current.active = false
    const { vx, vy } = drag.current
    const idle = performance.now() - drag.current.lastT
    if (!wasDragging || reduceMotion || idle > 80 || Math.hypot(vx, vy) < 0.05) return
    // Glide: velocity in px/ms, decaying by the configured friction each 16 ms frame.
    let velX = vx * 16
    let velY = vy * 16
    const friction = museumConfig.drag.friction
    const step = () => {
      velX *= friction
      velY *= friction
      camera.current = { ...camera.current, x: camera.current.x + velX, y: camera.current.y + velY }
      apply()
      glide.current = Math.hypot(velX, velY) > 0.2 ? requestAnimationFrame(step) : 0
    }
    glide.current = requestAnimationFrame(step)
  }

  // A press that turned into a drag is not a pick.
  function onClickCapture(event: React.MouseEvent) {
    if (suppressClick.current) {
      event.stopPropagation()
      event.preventDefault()
      suppressClick.current = false
    }
  }

  const zoomBy = useCallback(
    (factor: number) => {
      const view = viewportRef.current
      if (!view) return
      animateTo(zoomAt(camera.current, clampScale(camera.current.scale * factor, minScale.current), view.clientWidth / 2, view.clientHeight / 2, minScale.current))
    },
    [animateTo],
  )

  function onKeyDown(event: React.KeyboardEvent) {
    const pan = (dx: number, dy: number) => animateTo({ ...camera.current, x: camera.current.x + dx, y: camera.current.y + dy })
    switch (event.key) {
      case 'ArrowLeft': pan(KEY_PAN, 0); break
      case 'ArrowRight': pan(-KEY_PAN, 0); break
      case 'ArrowUp': pan(0, KEY_PAN); break
      case 'ArrowDown': pan(0, -KEY_PAN); break
      case '+': case '=': zoomBy(museumConfig.zoom.step); break
      case '-': case '_': zoomBy(1 / museumConfig.zoom.step); break
      default: return
    }
    event.preventDefault()
  }

  // A tile reached with Tab is brought fully into view.
  const onTileFocus = useCallback(
    (target: HTMLElement) => {
      const view = viewportRef.current
      if (!view) return
      const box = target.getBoundingClientRect()
      const frameBox = view.getBoundingClientRect()
      const margin = 48
      let dx = 0
      let dy = 0
      if (box.left < frameBox.left + margin) dx = frameBox.left + margin - box.left
      else if (box.right > frameBox.right - margin) dx = frameBox.right - margin - box.right
      if (box.top < frameBox.top + margin) dy = frameBox.top + margin - box.top
      else if (box.bottom > frameBox.bottom - margin) dy = frameBox.bottom - margin - box.bottom
      if (dx || dy) animateTo({ ...camera.current, x: camera.current.x + dx, y: camera.current.y + dy })
    },
    [animateTo],
  )

  const layout = useMemo(() => wallLayout(pieces.length), [pieces.length])
  const cells = useMemo(() => {
    if (!range || pieces.length === 0) return []
    const out: { key: string; col: number; row: number; piece: CanvasPiece }[] = []
    for (let row = range.row0; row <= range.row1; row++) {
      for (let col = range.col0; col <= range.col1; col++) {
        out.push({ key: `${col}:${row}`, col, row, piece: pieces[layout(col, row)] })
      }
    }
    return out
  }, [range, pieces, layout])

  return (
    <div className={styles.root} style={vignetteVars(museumConfig.vignette)} data-vignette={museumConfig.vignette.on}>
      <div
        ref={viewportRef}
        className={styles.viewport}
        role="region"
        aria-roledescription="canvas"
        aria-label="The museum. Drag or use the arrow keys to wander, plus and minus to zoom, and choose a piece to pick it."
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
      >
        <div className={styles.wall}>
        <div ref={layerRef} className={styles.layer}>
          {cells.map(({ key, col, row, piece }) => {
            const number = picked.get(piece.id) ?? null
            return (
              <Tile
                key={key}
                col={col}
                row={row}
                piece={piece}
                detail={detail}
                pickNumber={number}
                canPick={number !== null || !full}
                onToggle={onToggle}
                onHover={setHovered}
                onFocusTile={onTileFocus}
              />
            )
          })}
        </div>
        </div>
      </div>
      <div className={styles.corners} aria-hidden="true" />

      <header className={styles.masthead}>
        <h1 className={styles.wordmark}>Bayag Canvas</h1>
        <p className={styles.hint}>Pick up to {maxPicks} pieces for someone</p>
      </header>

      <div className={styles.zoom} role="group" aria-label="Zoom">
        <button type="button" className={styles.zoomButton} onClick={() => zoomBy(1 / museumConfig.zoom.step)} aria-label="Zoom out">
          −
        </button>
        <span className={styles.zoomValue} aria-live="polite">{zoomLabel}%</span>
        <button type="button" className={styles.zoomButton} onClick={() => zoomBy(museumConfig.zoom.step)} aria-label="Zoom in">
          +
        </button>
      </div>

      <p className={styles.caption} aria-hidden={!hovered}>
        {hovered && (
          <>
            <span className={styles.captionTitle}>{hovered.title}</span>
            {hovered.artist && <span>{hovered.artist}</span>}
            {hovered.dateText && <span>{hovered.dateText}</span>}
          </>
        )}
      </p>
    </div>
  )
}

interface TileProps {
  col: number
  row: number
  piece: CanvasPiece
  /** The size the tile is drawn at: 1 is full size, 0.5 is half (the layer is scaled up to make up for it). */
  detail: number
  pickNumber: number | null
  canPick: boolean
  onToggle(id: string): void
  onHover(piece: CanvasPiece | null): void
  onFocusTile(target: HTMLElement): void
}

const Tile = memo(function Tile({ col, row, piece, detail, pickNumber, canPick, onToggle, onHover, onFocusTile }: TileProps) {
  const [loaded, setLoaded] = useState(false)
  const fit = fitInTile(piece.width, piece.height)
  const box = { width: fit.width * detail, height: fit.height * detail }
  const picked = pickNumber !== null
  const label = [piece.title, piece.artist, piece.dateText].filter(Boolean).join(', ')

  return (
    <div
      className={styles.cell}
      style={{ width: cell.width * detail, height: cell.height * detail, transform: `translate(${col * cell.width * detail}px, ${row * cell.height * detail}px)` }}
    >
      <button
        type="button"
        className={styles.tile}
        style={{ width: box.width, height: box.height, backgroundColor: piece.colors[0] }}
        data-picked={picked}
        data-can-pick={canPick}
        aria-pressed={picked}
        aria-label={picked ? `${label}. Picked, number ${pickNumber}` : label}
        onClick={() => onToggle(piece.id)}
        onPointerEnter={() => onHover(piece)}
        onPointerLeave={() => onHover(null)}
        onFocus={(event) => {
          onHover(piece)
          onFocusTile(event.currentTarget)
        }}
        onBlur={() => onHover(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
        <img
          src={piece.thumb}
          alt=""
          width={box.width}
          height={box.height}
          draggable={false}
          decoding="async"
          data-loaded={loaded}
          onLoad={() => setLoaded(true)}
        />
        {picked && <span className={styles.pickNumber}>{pickNumber}</span>}
      </button>
    </div>
  )
})
