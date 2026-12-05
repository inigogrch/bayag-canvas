import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { CardPlaceholder } from './Card'
import { lightVec, printInk, type EnvelopeConfig } from './config'
import { flipX, flipY, toD, wobblePoints, type Pt } from './geometry'
import { Crease, Paper, useSvgId } from './Paper'
import { rng } from './rand'
import { EASE_IN_OUT, useRunner } from './runner'
import { InkFilter, Inked } from './Stamp'
import { StampMarks } from './StampMarks'

const CW = 240
const CH = 320
const BW = 252
const BH = 332
const FS = Math.round(BW * 0.58)
const FT = Math.round(BH * 0.55)
export const FOLIO_W = BW
export const FOLIO_H = BH
const SERIF = "'EB Garamond', serif"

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
  { key: 'left', axis: 'Y', closed: 180, z: 11, box: { left: -FS, top: 0, w: FS, h: BH }, origin: { originX: 1 } },
  { key: 'right', axis: 'Y', closed: -180, z: 12, box: { left: BW, top: 0, w: FS, h: BH }, origin: { originX: 0 } },
  { key: 'bottom', axis: 'X', closed: 180, z: 13, box: { left: 0, top: BH, w: BW, h: FT }, origin: { originY: 0 } },
  { key: 'top', axis: 'X', closed: -180, z: 14, box: { left: 0, top: -FT, w: BW, h: FT }, origin: { originY: 1 } },
]
const OPEN_ORDER: Key[] = ['top', 'bottom', 'right', 'left']

const face: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
}

/** One cut sheet whose four flaps fold over the card and open in turn. */
export function FolioEnvelope({ cfg, open, reduced }: { cfg: EnvelopeConfig; open: boolean; reduced: boolean }) {
  const [lx, ly] = lightVec(cfg)
  const printId = useSvgId()

  const geo = useMemo(() => {
    const wob = 0.35 + cfg.edgeWear * 1.3
    const r = cfg.cornerRadius * 1.6 + 6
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
    const out = {} as Record<Key, { front: string; back: string }>
    for (const f of FLAPS) {
      const p = pts[f.key]
      out[f.key] = { front: toD(p), back: toD(f.axis === 'X' ? flipY(p, FT) : flipX(p, FS)) }
    }
    const base = toD(sheet([[0, 0], [BW, 0], [BW, BH], [0, BH]], 'base', 3))
    return { flaps: out, base }
  }, [cfg.seed, cfg.edgeWear, cfg.cornerRadius])

  const angles: Record<Key, MotionValue<number>> = {
    left: useMotionValue(180),
    right: useMotionValue(-180),
    bottom: useMotionValue(180),
    top: useMotionValue(-180),
  }
  const press = useMotionValue(1)
  const fade = useMotionValue(1)
  const cardScale = useMotionValue(1)
  const start = useRunner()
  const shown = useRef(open)

  useEffect(() => {
    // Run only when open actually changes, not on mount.
    if (shown.current === open) return
    shown.current = open
    const { alive, go } = start()
    const d = cfg.duration
    const spring = { type: 'spring' as const, duration: d, bounce: cfg.bounce }
    const closedOf = (k: Key) => FLAPS.find((f) => f.key === k)!.closed
    const run = async () => {
      if (reduced) {
        await go(fade, 0, { duration: 0.18 })
        if (!alive()) return
        OPEN_ORDER.forEach((k) => angles[k].set(open ? 0 : closedOf(k)))
        cardScale.set(open ? 1.03 : 1)
        await go(fade, 1, { duration: 0.3 })
        return
      }
      if (open) {
        await go(press, [1, 0.985, 1], { duration: 0.32, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all(
          OPEN_ORDER.map((k, i) => go(angles[k], 0, { ...spring, delay: i * (d * 0.4 + cfg.stagger) })),
        )
        if (!alive()) return
        await go(cardScale, 1.03, { duration: d * 0.7, ease: EASE_IN_OUT, delay: cfg.stagger })
      } else {
        await go(cardScale, 1, { duration: d * 0.4, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all(
          [...OPEN_ORDER].reverse().map((k, i) =>
            go(angles[k], closedOf(k), { duration: d * 0.6, ease: EASE_IN_OUT, delay: i * d * 0.28 }),
          ),
        )
      }
    }
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const blur = 6 + cfg.shadowSoft * 30
  const dist = 6 + cfg.shadowSoft * 14
  const flapShadow = `drop-shadow(${(-lx * 1.5).toFixed(2)}px ${(-ly * 1.5).toFixed(2)}px ${1 + cfg.shadowSoft * 3}px rgba(0,0,0,0.35))`

  const sealX = BW / 2 + cfg.stampX * BW
  const sealY = cfg.stampKind === 'seal' ? FT - 6 + cfg.stampY * BH : FT * 0.5 + cfg.stampY * BH

  const inside: Record<Key, ReactNode> = {
    top: (
      <>
        <text x={BW / 2} y={FT * 0.46} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize={17} fill={printInk}>For Ada</text>
        <text x={BW / 2} y={FT * 0.62} textAnchor="middle" fontFamily={SERIF} fontSize={8} letterSpacing={1.6} fill={printInk}>A CARD FROM THE COLLECTION</text>
      </>
    ),
    bottom: (
      <text x={BW / 2} y={FT * 0.5} textAnchor="middle" fontFamily={SERIF} fontStyle="italic" fontSize={15} fill={printInk}>from Sam</text>
    ),
    left: (
      <text fontFamily={SERIF} fontSize={9} fill={printInk}>
        {['Five works, chosen', 'from the public-domain', 'collection of a museum', 'on Fifth Avenue, and', 'put together as a card', 'for one person.'].map((l, i) => (
          <tspan key={i} x={FS * 0.22} y={BH / 2 - 30 + i * 12.5}>{l}</tspan>
        ))}
      </text>
    ),
    right: (
      <text fontFamily={SERIF} fontSize={9} fill={printInk}>
        <tspan x={22} y={BH / 2 - 40} fontSize={7.5} letterSpacing={1.4}>SELECTED WORKS</tspan>
        {['I.', 'II.', 'III.', 'IV.', 'V.'].map((n, i) => (
          <tspan key={n} x={22} y={BH / 2 - 20 + i * 13}>{n} ——————</tspan>
        ))}
      </text>
    ),
  }

  return (
    <motion.div style={{ position: 'relative', width: BW, height: BH, scale: press, opacity: fade }}>
      <div
        style={{
          position: 'absolute',
          inset: 2,
          zIndex: 0,
          borderRadius: 4,
          boxShadow: `${-lx * dist}px ${-ly * dist}px ${blur}px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)`,
        }}
      />
      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <Paper w={BW} h={BH} d={geo.base} cfg={cfg} salt="base" tone="inside" />
      </div>
      <motion.div
        style={{
          position: 'absolute',
          left: (BW - CW) / 2,
          top: (BH - CH) / 2,
          zIndex: 3,
          scale: cardScale,
          filter: `drop-shadow(${-lx * 2}px ${-ly * 3}px ${4 + cfg.shadowSoft * 8}px rgba(0,0,0,0.4))`,
        }}
      >
        <CardPlaceholder w={CW} h={CH} cfg={cfg} />
      </motion.div>

      {FLAPS.map((f) => (
        <Flap key={f.key} def={f} angle={angles[f.key]}>
          {(shade) => (
            <>
              <div style={{ ...face, filter: flapShadow }}>
                <Paper w={f.box.w} h={f.box.h} d={geo.flaps[f.key].front} cfg={cfg} salt={`in${f.key}`} tone="inside">
                  <HingeCrease def={f} cfg={cfg} side="front" />
                  <defs>
                    <InkFilter id={`print${printId}${f.key}`} seed={cfg.seed} salt={`print${f.key}`} spread={0.1} breakup={0.1} />
                  </defs>
                  <Inked filterId={`print${printId}${f.key}`} opacity={0.85}>{inside[f.key]}</Inked>
                  <motion.path d={geo.flaps[f.key].front} fill="#000" style={{ opacity: shade }} />
                </Paper>
              </div>
              <div style={{ ...face, filter: flapShadow, transform: f.axis === 'X' ? 'rotateX(180deg)' : 'rotateY(180deg)' }}>
                <Paper w={f.box.w} h={f.box.h} d={geo.flaps[f.key].back} cfg={cfg} salt={`out${f.key}`} tone="outside" creases={f.key === 'top'}>
                  <HingeCrease def={f} cfg={cfg} side="back" />
                  {f.key === 'top' && <StampMarks cfg={cfg} x={sealX} y={sealY} shape="circle" />}
                  {f.key === 'bottom' && cfg.stampKind === 'seal' && (
                    <g transform={`translate(0 ${-(BH - FT)})`}>
                      <StampMarks cfg={cfg} x={sealX} y={sealY} shape="circle" excludeD={geo.flaps.top.back} />
                    </g>
                  )}
                  <motion.path d={geo.flaps[f.key].back} fill="#000" style={{ opacity: shade }} />
                </Paper>
              </div>
            </>
          )}
        </Flap>
      ))}
    </motion.div>
  )
}

function Flap({ def, angle, children }: { def: FlapDef; angle: MotionValue<number>; children: (shade: MotionValue<number>) => ReactNode }) {
  const z = useTransform(angle, (a) => (Math.abs(a) > 25 ? def.z : 1))
  const shade = useTransform(angle, (a) => 0.3 * Math.abs(Math.sin((a * Math.PI) / 180)))
  return (
    <motion.div
      style={{
        position: 'absolute',
        left: def.box.left,
        top: def.box.top,
        width: def.box.w,
        height: def.box.h,
        transformPerspective: 1600,
        transformStyle: 'preserve-3d',
        zIndex: z,
        willChange: 'transform',
        ...def.origin,
        ...(def.axis === 'X' ? { rotateX: angle } : { rotateY: angle }),
      }}
    >
      {children(shade)}
    </motion.div>
  )
}

/** The fold line along each flap's hinge. */
function HingeCrease({ def, cfg, side }: { def: FlapDef; cfg: EnvelopeConfig; side: 'front' | 'back' }) {
  const { w, h } = def.box
  const k = cfg.crease
  // Hinge edge in this face's own coordinates.
  const edge = (() => {
    const front = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[def.key]
    const flip: Record<string, string> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }
    return side === 'front' ? front : flip[front]
  })()
  const i = 1.2
  if (edge === 'right') return <Crease x1={w - i} y1={0} x2={w - i} y2={h} strength={k} cfg={cfg} />
  if (edge === 'left') return <Crease x1={i} y1={0} x2={i} y2={h} strength={k} cfg={cfg} />
  if (edge === 'bottom') return <Crease x1={0} y1={h - i} x2={w} y2={h - i} strength={k} cfg={cfg} />
  return <Crease x1={0} y1={i} x2={w} y2={i} strength={k} cfg={cfg} />
}
