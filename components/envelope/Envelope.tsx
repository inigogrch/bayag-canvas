'use client'

import { motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { envelopeCopy } from '@/content/envelope-copy'
import type { ArtSource } from '@/lib/contracts/artwork'
import { SANS, SERIF, envelopeConfig, LAB_CARD_WIDTH, lightVec, printInk, type EnvelopeConfig } from './envelope.config'
import { blurredGradientImage, dropShadowImage, paddedStyle, type Padded } from './flat'
import { flipX, flipY, toD, wobblePoints, type Pt } from './geometry'
import { InkFilter, Inked, SealMarks } from './ink'
import { Crease, Paper, useSvgId } from './paper'
import { rng } from './random'
import { EASE_IN_OUT, useRunner } from './runner'
import styles from './envelope.module.css'

/** The card slot inside the folder, in px. The card is laid out at this size. */
export const CARD_WIDTH = 300
export const CARD_HEIGHT = 400

const K = CARD_WIDTH / LAB_CARD_WIDTH
const BW = CARD_WIDTH + 12 * K
const BH = CARD_HEIGHT + 12 * K
const FS = Math.round(BW * 0.58)
const FT = Math.round(BH * 0.55)
const MARGIN = 24
/** One shared camera for every flap, so depth reads the same across the folder. Smaller is stronger. */
const PERSPECTIVE = 950 * K

/** The space the envelope needs once all four flaps lie open. */
/** The sealed folder itself, centred in ENVELOPE_SIZE. */
export const FOLDER_SIZE = { width: BW, height: BH }

export const ENVELOPE_SIZE = { width: BW + 2 * FS + MARGIN * 2, height: BH + 2 * FT + MARGIN * 2 }

type Key = 'left' | 'right' | 'bottom' | 'top'
interface FlapDef {
  key: Key
  axis: 'X' | 'Y'
  closed: number
  z: number
  box: { left: number; top: number; w: number; h: number }
  origin: { originX?: number; originY?: number }
}

const FLAPS: FlapDef[] = [
  { key: 'left', axis: 'Y', closed: 180, z: 20, box: { left: -FS, top: 0, w: FS, h: BH }, origin: { originX: 1 } },
  { key: 'right', axis: 'Y', closed: -180, z: 30, box: { left: BW, top: 0, w: FS, h: BH }, origin: { originX: 0 } },
  { key: 'bottom', axis: 'X', closed: 180, z: 40, box: { left: 0, top: BH, w: BW, h: FT }, origin: { originY: 0 } },
  { key: 'top', axis: 'X', closed: -180, z: 50, box: { left: 0, top: -FT, w: BW, h: FT }, origin: { originY: 1 } },
]
const OPEN_ORDER: Key[] = ['top', 'bottom', 'right', 'left']
const closedAngle = (k: Key) => FLAPS.find((f) => f.key === k)!.closed

const face: CSSProperties = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
  // Its own stacking context, so the shadow drawn under the paper stays inside the face.
  isolation: 'isolate',
}

export interface EnvelopeProps {
  /** Closed: the card is sealed inside. Open: the four flaps lie flat around it. */
  open: boolean
  onOpen(): void
  to: string | null
  from: string | null
  /** Titles of the chosen pieces, in pick order. */
  titles: (string | null)[]
  /** Which museum each chosen piece came from, in pick order: the envelope's wording names them. */
  sources: ArtSource[]
  /** The card, laid out at CARD_WIDTH × CARD_HEIGHT. */
  children: ReactNode
  /** Called once the flaps have finished opening. */
  onOpened?(): void
  /** Lift the card slightly once open (off when the cards are dealt out instead). */
  liftCard?: boolean
  /** The seal's ink, as a hue in degrees, when the card takes its look from its pieces. */
  inkHue?: number
}

/**
 * A four-flap folder of laid paper, sealed with an inked stamp. Clicking the closed envelope
 * asks to open it; the flaps then open in turn (top, bottom, right, left) to show the card.
 * With reduced motion it crossfades between closed and open instead.
 */
export function Envelope({ open, onOpen, to, from, titles, sources, children, onOpened, liftCard = true, inkHue }: EnvelopeProps) {
  const cfg: EnvelopeConfig = useMemo(() => (inkHue === undefined ? envelopeConfig : { ...envelopeConfig, inkHue }), [inkHue])
  const [lx, ly] = lightVec(cfg)
  const printId = useSvgId()
  const reduced = useReducedMotion() ?? false

  const geo = useMemo(() => {
    const wob = 0.35 + cfg.edgeWear * 1.3
    const r = (cfg.cornerRadius * 1.6 + 6) * K
    const sheet = (pts: Pt[], salt: string, radius = r) =>
      wobblePoints(pts, { radius, wobble: wob, nicks: cfg.edgeWear, rand: rng(cfg.seed, salt) })
    const leftRaw: Pt[] = [[FS, 0], [FS * 0.36, BH * 0.07], [0, BH * 0.25], [0, BH * 0.75], [FS * 0.36, BH * 0.93], [FS, BH]]
    const topRaw: Pt[] = [[0, FT], [BW * 0.13, 0], [BW * 0.87, 0], [BW, FT]]
    const pts: Record<Key, Pt[]> = {
      left: sheet(leftRaw, 'fl'),
      right: sheet(flipX(leftRaw, FS), 'fr'),
      top: sheet(topRaw, 'ft'),
      bottom: sheet(flipY(topRaw, FT), 'fb'),
    }
    const flaps = {} as Record<Key, { front: string; back: string }>
    // Each face casts a small shadow onto what lies under it, drawn once into an image that turns with the face.
    const shadows = {} as Record<Key, { front: Padded; back: Padded }>
    const cast = (d: string, f: FlapDef) =>
      dropShadowImage(d, f.box.w, f.box.h, round2(-lx * 1.5 * K), round2(-ly * 1.5 * K), round2((1 + cfg.shadowSoft * 3) * K), 'rgba(0,0,0,0.35)')
    for (const f of FLAPS) {
      const p = pts[f.key]
      flaps[f.key] = { front: toD(p), back: toD(f.axis === 'X' ? flipY(p, FT) : flipX(p, FS)) }
      shadows[f.key] = { front: cast(flaps[f.key].front, f), back: cast(flaps[f.key].back, f) }
    }
    const base = toD(sheet([[0, 0], [BW, 0], [BW, BH], [0, BH]], 'base', 3 * K))
    return { flaps, shadows, base }
  }, [cfg.seed, cfg.edgeWear, cfg.cornerRadius, cfg.shadowSoft, lx, ly])

  const angles: Record<Key, MotionValue<number>> = {
    left: useMotionValue(open ? 0 : 180),
    right: useMotionValue(open ? 0 : -180),
    bottom: useMotionValue(open ? 0 : 180),
    top: useMotionValue(open ? 0 : -180),
  }
  const press = useMotionValue(1)
  // While a sequence runs, the folder and the flap faces get their own layers: they are drawn once and
  // then only moved. At rest they are dropped again so the page is drawn sharp at its final size.
  const promote = useMotionValue('auto')
  const fade = useMotionValue(1)
  const lifted = liftCard ? 1.03 : 1
  const cardScale = useMotionValue(open ? lifted : 1)
  const opened = useRef(onOpened)
  useEffect(() => {
    opened.current = onOpened
  })
  const start = useRunner()
  const shown = useRef(open)

  useEffect(() => {
    // Run only when `open` changes, not on mount: a card restored after a refresh appears as it was.
    if (shown.current === open) return
    shown.current = open
    const { alive, go } = start()
    promote.set('transform')
    const d = cfg.duration
    const spring = { type: 'spring' as const, duration: d, bounce: cfg.bounce }
    const run = async () => {
      if (reduced) {
        await go(fade, 0, { duration: 0.18 })
        if (!alive()) return
        OPEN_ORDER.forEach((k) => angles[k].set(open ? 0 : closedAngle(k)))
        cardScale.set(open ? lifted : 1)
        await go(fade, 1, { duration: 0.3 })
        if (open && alive()) opened.current?.()
        return
      }
      if (open) {
        await go(press, [1, 0.985, 1], { duration: 0.32, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all(OPEN_ORDER.map((k, i) => go(angles[k], 0, { ...spring, delay: i * (d * 0.4 + cfg.stagger) })))
        if (!alive()) return
        opened.current?.()
        if (liftCard) await go(cardScale, lifted, { duration: d * 0.7, ease: EASE_IN_OUT, delay: cfg.stagger })
      } else {
        await go(cardScale, 1, { duration: d * 0.4, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all(
          [...OPEN_ORDER].reverse().map((k, i) => go(angles[k], closedAngle(k), { duration: d * 0.6, ease: EASE_IN_OUT, delay: i * d * 0.28 })),
        )
      }
    }
    run().then(() => {
      if (alive()) promote.set('auto')
    })
    // Motion values are stable; only `open` starts a sequence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const blur = (6 + cfg.shadowSoft * 30) * K
  const dist = (6 + cfg.shadowSoft * 14) * K
  const sealX = BW / 2 + cfg.stampX * BW
  const sealY = FT - 6 * K + cfg.stampY * BH
  const sealSize = cfg.stampSize * K

  const fromLine = envelopeCopy.fromLine(from)
  const forLine = envelopeCopy.forLine(to)
  const aboutLines = wrap(envelopeCopy.about(titles.length, to, sources), 24)
  const sealRing = envelopeCopy.sealRing(sources)
  const t = (px: number) => px * K

  const inside: Record<Key, ReactNode> = {
    top: (
      <>
        <text x={BW / 2} y={FT * 0.46} textAnchor="middle" fontFamily={SERIF} fontSize={fit(forLine, t(18), BW * 0.62)} fill={printInk}>
          {forLine}
        </text>
        <text x={BW / 2} y={FT * 0.62} textAnchor="middle" fontFamily={SANS} fontSize={t(7)} letterSpacing={t(1.4)} fill={printInk}>
          {envelopeCopy.kicker}
        </text>
      </>
    ),
    bottom: fromLine ? (
      <text x={BW / 2} y={FT * 0.5} textAnchor="middle" fontFamily={SERIF} fontSize={fit(fromLine, t(16), BW * 0.6)} fill={printInk}>
        {fromLine}
      </text>
    ) : null,
    left: (
      <text fontFamily={SANS} fontSize={t(8.5)} fill={printInk}>
        {aboutLines.map((l, i) => (
          <tspan key={i} x={FS * 0.22} y={BH / 2 - t(6.25) * aboutLines.length + i * t(12.5)}>
            {l}
          </tspan>
        ))}
      </text>
    ),
    right: (
      <text fontFamily={SANS} fontSize={t(8.5)} fill={printInk}>
        <tspan x={t(22)} y={BH / 2 - t(40)} fontSize={t(7.5)} letterSpacing={t(1.4)}>
          {envelopeCopy.worksHeading}
        </tspan>
        {titles.map((title, i) => (
          <tspan key={i} x={t(22)} y={BH / 2 - t(20) + i * t(13)}>
            {ROMAN[i]}. {clip(title ?? envelopeCopy.untitled, 26)}
          </tspan>
        ))}
      </text>
    ),
  }

  return (
    <div className={styles.root} style={{ width: ENVELOPE_SIZE.width, height: ENVELOPE_SIZE.height }}>
      <motion.div className={styles.folder} style={{ width: BW, height: BH, scale: press, opacity: fade, perspective: PERSPECTIVE, willChange: promote }}>
        <div
          className={styles.tableShadow}
          style={{ boxShadow: `${px(-lx * dist)} ${px(-ly * dist)} ${px(blur)} rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)` }}
        />
        <div className={styles.layer} style={{ zIndex: 2 }}>
          <Paper w={BW} h={BH} d={geo.base} cfg={cfg} salt="base" tone="inside" />
        </div>
        <motion.div
          className={styles.cardSlot}
          inert={!open}
          style={{
            left: (BW - CARD_WIDTH) / 2,
            top: (BH - CARD_HEIGHT) / 2,
            width: CARD_WIDTH,
            height: CARD_HEIGHT,
            scale: cardScale,
            filter: `drop-shadow(${px(-lx * 2 * K)} ${px(-ly * 3 * K)} ${px((4 + cfg.shadowSoft * 8) * K)} rgba(0,0,0,0.4))`,
          }}
        >
          {children}
        </motion.div>

        {FLAPS.map((f) => (
          <Flap key={f.key} def={f} angle={angles[f.key]} light={[lx, ly]}>
            {(shade) => (
              <>
                <motion.div style={{ ...face, willChange: promote }}>
                  <div style={{ ...paddedStyle(geo.shadows[f.key].front, f.box.w, f.box.h), zIndex: -1 }} />
                  <Paper w={f.box.w} h={f.box.h} d={geo.flaps[f.key].front} cfg={cfg} salt={`in${f.key}`} tone="inside">
                    <HingeCrease def={f} cfg={cfg} side="front" />
                    <defs>
                      <InkFilter id={`print${printId}${f.key}`} seed={cfg.seed} salt={`print${f.key}`} spread={0.1} breakup={0.1} />
                    </defs>
                    <Inked filterId={`print${printId}${f.key}`} opacity={0.85}>
                      {inside[f.key]}
                    </Inked>
                  </Paper>
                  <Shade w={f.box.w} h={f.box.h} d={geo.flaps[f.key].front} shade={shade} />
                </motion.div>
                <motion.div style={{ ...face, willChange: promote, transform: f.axis === 'X' ? 'rotateX(180deg)' : 'rotateY(180deg)' }}>
                  <div style={{ ...paddedStyle(geo.shadows[f.key].back, f.box.w, f.box.h), zIndex: -1 }} />
                  <Paper w={f.box.w} h={f.box.h} d={geo.flaps[f.key].back} cfg={cfg} salt={`out${f.key}`} tone="outside" creases={f.key === 'top'}>
                    <HingeCrease def={f} cfg={cfg} side="back" />
                    {f.key === 'top' && <SealMarks cfg={cfg} x={sealX} y={sealY} size={sealSize} ring={sealRing} />}
                    {f.key === 'bottom' && (
                      <g transform={`translate(0 ${-(BH - FT)})`}>
                        <SealMarks cfg={cfg} x={sealX} y={sealY} size={sealSize} ring={sealRing} excludeD={geo.flaps.top.back} />
                      </g>
                    )}
                  </Paper>
                  <Shade w={f.box.w} h={f.box.h} d={geo.flaps[f.key].back} shade={shade} />
                </motion.div>
              </>
            )}
          </Flap>
        ))}

        {!open && <button type="button" className={styles.openButton} aria-label={envelopeCopy.openLabel(to)} onClick={onOpen} />}
      </motion.div>
    </div>
  )
}

function Flap({ def, angle, light, children }: { def: FlapDef; angle: MotionValue<number>; light: [number, number]; children: (shade: MotionValue<number>) => ReactNode }) {
  // A spring overshoots past flat; paper cannot go through the table, so the overshoot becomes
  // a small rebound off it instead.
  const shown = useTransform(angle, (a) => (def.closed > 0 ? Math.abs(a) : -Math.abs(a)))
  // Closed flaps stack above the card; once nearly flat they drop beneath it.
  const z = useTransform(shown, (a) => (Math.abs(a) > 25 ? def.z : 1))
  const shade = useTransform(shown, (a) => 0.3 * Math.abs(Math.sin((a * Math.PI) / 180)))
  // While the flap is still over the folder, it casts a soft shadow on what it covered.
  const lift = useTransform(shown, (a) => {
    const t = Math.abs(a)
    return t > 90 ? 0.55 * Math.sin((t * Math.PI) / 180) : 0
  })
  const reach = useTransform(lift, (o) => o * 14 * K)
  const sx = useTransform(reach, (r) => -light[0] * r)
  const sy = useTransform(reach, (r) => -light[1] * r)
  const fall = ({ left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const)[def.key]
  const area: CSSProperties =
    def.axis === 'X'
      ? { left: 0, width: BW, height: FT, ...(def.key === 'top' ? { top: 0 } : { bottom: 0 }) }
      : { top: 0, height: BH, width: FS, ...(def.key === 'left' ? { left: 0 } : { right: 0 }) }
  // The soft shadow is blurred once into an image; only its opacity and offset change as the flap turns.
  const w = def.axis === 'X' ? BW : FS
  const h = def.axis === 'X' ? FT : BH
  const soft = useMemo(() => blurredGradientImage(w, h, fall, [[0, 0.55], [0.55, 0.18], [1, 0]], 6), [w, h, fall])
  return (
    <>
      <motion.div
        aria-hidden="true"
        className={styles.liftShadow}
        style={{ ...area, zIndex: def.z - 1, opacity: lift, x: sx, y: sy }}
      >
        <div style={paddedStyle(soft, w, h)} />
      </motion.div>
      <motion.div
        className={styles.flap}
        style={{
          left: def.box.left,
          top: def.box.top,
          width: def.box.w,
          height: def.box.h,
          zIndex: z,
          ...def.origin,
          ...(def.axis === 'X' ? { rotateX: shown } : { rotateY: shown }),
        }}
      >
        {children(shade)}
      </motion.div>
    </>
  )
}

/** The fold line along each flap's hinge. */
function HingeCrease({ def, cfg, side }: { def: FlapDef; cfg: EnvelopeConfig; side: 'front' | 'back' }) {
  const { w, h } = def.box
  const opposite: Record<string, string> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }
  const hinge = opposite[def.key]
  const edge = side === 'front' ? hinge : opposite[hinge]
  const i = 1.2
  if (edge === 'right') return <Crease x1={w - i} y1={0} x2={w - i} y2={h} strength={cfg.crease} cfg={cfg} />
  if (edge === 'left') return <Crease x1={i} y1={0} x2={i} y2={h} strength={cfg.crease} cfg={cfg} />
  if (edge === 'bottom') return <Crease x1={0} y1={h - i} x2={w} y2={h - i} strength={cfg.crease} cfg={cfg} />
  return <Crease x1={0} y1={i} x2={w} y2={i} strength={cfg.crease} cfg={cfg} />
}

const px = (n: number) => `${n.toFixed(2)}px`
const round2 = (n: number) => Math.round(n * 100) / 100

/** Darkens a face as it turns away from the light, on its own layer so the face is never redrawn for it. */
function Shade({ w, h, d, shade }: { w: number; h: number; d: string; shade: MotionValue<number> }) {
  return (
    <motion.svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none', opacity: shade, willChange: 'opacity' }}
    >
      <path d={d} fill="#000" />
    </motion.svg>
  )
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V']

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

/** Shrinks a line's font size until it fits the width (serif caps average about half an em). */
function fit(text: string, size: number, width: number) {
  return Math.min(size, width / (text.length * 0.48))
}

function wrap(text: string, max: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  if (line) lines.push(line)
  return lines
}
