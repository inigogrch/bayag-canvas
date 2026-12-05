'use client'

import { useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { mulberry32, hashSeed } from '@/components/envelope/random'
import { PaintedImage } from '@/components/painting/PaintedImage'
import { paintConfig } from '@/components/painting/paint.config'
import { stackConfig, type StackConfig } from './stack.config'
import styles from './details.module.css'

/** Loose spots, as % of the table, for one to five pieces. */
const SPOTS: [number, number][][] = [
  [[50, 48]],
  [[32, 46], [68, 52]],
  [[25, 34], [73, 30], [50, 72]],
  [[28, 30], [72, 28], [30, 72], [71, 72]],
  [[20, 30], [50, 26], [80, 32], [34, 72], [67, 74]],
]

/** Share of the window the table takes beside the form (matches the panel's width in the CSS). */
const TABLE_SHARE = 0.535

const round = (n: number) => Math.round(n * 100) / 100

export type BoardMode = 'details' | 'making' | 'leaving'

/** The stack's exit when the card is ready: each piece fades and lifts, back to front. */
const LEAVE = { ms: 220, staggerMs: 40, rise: 16 }
/** How long the whole exit takes for this many pieces (ms); the page waits this long before moving on. */
export const leaveMs = (count: number) => LEAVE.ms + Math.max(0, count - 1) * LEAVE.staggerMs

interface Measured {
  w: number
  h: number
  wide: boolean
  items: { w: number; h: number }[]
  imgH: number
}

/**
 * The chosen pieces laid loose on the dark table, with their title, artist and date.
 * While the card is being made they glide into a stack in the middle (the first pick in front, each
 * one behind peeking out), and every piece paints itself in; `onPainted` fires once all the
 * paintings have finished (and been on screen for a moment).
 */
export function PicksBoard({
  picks,
  mode = 'details',
  status,
  onPainted,
  stack: cfg = stackConfig,
}: {
  picks: Artwork[]
  mode?: BoardMode
  status?: string
  onPainted?: () => void
  /** How the pieces stack while making; defaults to the saved settings. */
  stack?: StackConfig
}) {
  const reduced = useReducedMotion() ?? false
  const board = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLLIElement | null)[]>([])
  const [m, setM] = useState<Measured | null>(null)
  // The first placement after measuring is instant; only later moves (and the gathering) glide.
  const [ready, setReady] = useState(false)
  const placedOnce = useRef(false)

  useLayoutEffect(() => {
    const el = board.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const r = el.getBoundingClientRect()
      const sizes = items.current.map((li) => ({ w: li?.offsetWidth ?? 0, h: li?.offsetHeight ?? 0 }))
      const img = items.current[0]?.querySelector('img')
      setM({ w: r.width, h: r.height, wide: window.innerWidth > 860, items: sizes, imgH: img?.offsetHeight ?? 0 })
      if (!placedOnce.current) {
        placedOnce.current = true
        requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)))
      }
    }
    // Measure straight away too: the first observer callback waits for a rendered frame.
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    items.current.forEach((li) => li && ro.observe(li))
    return () => ro.disconnect()
  }, [picks.length])

  // Once every piece has painted itself (and been seen for a moment), tell the page.
  const painted = useRef(new Set<string>())
  const reported = useRef(false)
  const onPaintedRef = useRef(onPainted)
  useEffect(() => {
    onPaintedRef.current = onPainted
  })
  const isMaking = mode !== 'details'
  useEffect(() => {
    if (isMaking) return
    painted.current.clear()
    reported.current = false
  }, [isMaking])
  const markPainted = (id: string) => {
    painted.current.add(id)
    if (reported.current || painted.current.size < picks.length) return
    reported.current = true
    window.setTimeout(() => onPaintedRef.current?.(), reduced ? 0 : paintConfig.holdMs)
  }

  const spots = SPOTS[Math.min(picks.length, SPOTS.length) - 1] ?? []
  const placed = picks.map((artwork, i) => {
    // Seeded by the piece, so the server and the browser agree on every nudge.
    const rand = mulberry32(hashSeed(i + 1, artwork.id))
    const [x, y] = spots[i] ?? [50, 50]
    return { left: round(x + (rand() - 0.5) * 6), top: round(y + (rand() - 0.5) * 6) }
  })

  // Where each piece sits, in px from the table's top-left, once the table has been measured.
  const making = mode !== 'details'
  const leaving = mode === 'leaving'
  // The stack: the first pick in front, the others behind it (size, offset, tilt and dimming from the settings).
  let stack: { x: number; y: number; scale: number; tilt: number; dim: number; hidden: boolean }[] = []
  let frontScale = 1
  if (m) {
    const front = m.items[0] ?? { w: 1, h: 1 }
    frontScale = Math.min((m.h * cfg.frontHeight) / Math.max(1, m.imgH), (m.w * cfg.frontMaxWidth) / Math.max(1, front.w))
    const cx = m.w / 2
    const cy = m.h * 0.5
    stack = m.items.map((it, i) => {
      const scale = frontScale * Math.pow(cfg.backScale, i)
      // Scaling is about each piece's centre; line up the centres of the images, not the captions.
      const dx = i * cfg.peekX
      const dy = i * cfg.peekY
      return {
        x: cx + dx - it.w / 2,
        y: cy + dy - it.h / 2 - (m.imgH / 2 - it.h / 2) * scale,
        scale,
        tilt: i === 0 ? 0 : (i % 2 ? 1 : -1) * cfg.backTilt * Math.ceil(i / 2),
        dim: i === 0 ? 1 : cfg.backDim,
        hidden: i > cfg.visibleBehind,
      }
    })
  }
  const tableW = m ? (m.wide ? m.w * TABLE_SHARE : m.w) : 0

  // Pieces move with CSS transitions: placed at once on first measure, gliding after that.
  const glideCss = (delay: number, withLook = false) => {
    if (!ready || reduced) return 'none'
    if (withLook) return `filter 0.6s ease ${delay}s, opacity 0.4s ease ${delay}s`
    return `transform 0.8s cubic-bezier(0.32, 0.72, 0, 1) ${delay}s`
  }

  return (
    <div ref={board} className={styles.board} data-count={picks.length} data-mode={mode}>
      <ul className={styles.boardList} aria-label="Your picks">
        {picks.map((artwork, i) => {
          const p = placed[i]
          const ratio = Math.min(1.8, Math.max(0.5, artwork.width / artwork.height))
          const size = m?.items[i]
          const loose = size && { x: (p.left / 100) * tableW - size.w / 2, y: (p.top / 100) * m!.h - size.h / 2 }
          const target = size ? (making ? stack[i] : { ...loose!, scale: 1, tilt: 0, dim: 1, hidden: false }) : null
          return (
            <li
              key={artwork.id}
              ref={(el) => {
                items.current[i] = el
              }}
              className={styles.spot}
              data-placed={target ? '' : undefined}
              // Captions stay on the table; the stack is pictures only.
              data-stacked={making ? '' : undefined}
              style={
                {
                  // Before measuring, place by percentage so the first paint already looks right.
                  ...(target
                    ? {
                        transform: `translate(${round(target.x)}px, ${round(target.y)}px) scale(${round(target.scale)}) rotate(${round(target.tilt)}deg)`,
                      }
                    : { left: `${round(p.left * TABLE_SHARE)}%`, top: `${p.top}%` }),
                  transition: glideCss(making ? 0.12 + i * 0.04 : 0),
                  // The first pick sits on top of the stack.
                  zIndex: making ? picks.length - i : i + 1,
                  animationDelay: `${i * 70}ms`,
                  ['--ratio' as string]: ratio,
                } as CSSProperties
              }
            >
              <figure
                className={styles.pick}
                title={[artwork.title, artwork.artist, artwork.dateText].filter(Boolean).join(' · ')}
                // Pieces behind the front one are dimmed, and those past the visible few fade out.
                // When the card is ready, the stack leaves quietly: back pieces first, the front one last.
                style={
                  leaving
                    ? {
                        filter: target && target.dim < 1 ? `brightness(${target.dim})` : 'brightness(1)',
                        opacity: 0,
                        transform: `translateY(-${LEAVE.rise}px) scale(0.97)`,
                        transition: reduced
                          ? 'none'
                          : `opacity ${LEAVE.ms}ms cubic-bezier(0.55, 0, 1, 0.45) ${(picks.length - 1 - i) * LEAVE.staggerMs}ms, transform ${LEAVE.ms}ms cubic-bezier(0.55, 0, 1, 0.45) ${(picks.length - 1 - i) * LEAVE.staggerMs}ms`,
                      }
                    : {
                        filter: target && target.dim < 1 ? `brightness(${target.dim})` : 'brightness(1)',
                        opacity: target?.hidden ? 0 : 1,
                        transition: glideCss(making ? 0.12 + i * 0.04 : 0, true),
                      }
                }
              >
                <div className={styles.frame}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
                  <img src={artwork.thumb} alt="" width={artwork.width} height={artwork.height} />
                  {/* While the card is made, every piece turns into a painting of itself, front first. */}
                  {making && target && (
                    <PaintedImage
                      src={artwork.thumb}
                      reduced={reduced}
                      delayMs={paintConfig.delayMs + i * 180}
                      displayScale={target.scale}
                      onDone={() => markPainted(artwork.id)}
                    />
                  )}
                </div>
                <figcaption className={styles.caption}>
                  <span className={styles.title}>{artwork.title}</span>
                  {artwork.artist && <span>{artwork.artist}</span>}
                  {artwork.dateText && <span>{artwork.dateText}</span>}
                </figcaption>
              </figure>
            </li>
          )
        })}
      </ul>

      {/* Read out while the card is made; not shown. */}
      {making && (
        <p className={styles.visuallyHidden} role="status">
          {status}
        </p>
      )}
    </div>
  )
}
