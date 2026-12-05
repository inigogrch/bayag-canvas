import { motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CardPlaceholder } from './Card'
import { lightVec, paperColor, printInk, type EnvelopeConfig } from './config'
import { flipY, toD, wobblePoints, type Pt } from './geometry'
import { Crease, Paper, useSvgId } from './Paper'
import { rng } from './rand'
import { EASE_IN_OUT, EASE_OUT, useRunner } from './runner'
import { InkFilter, Inked, MLetter } from './Stamp'
import { StampMarks } from './StampMarks'

export const CATALOG_W = 340
export const CATALOG_H = 480
const W = CATALOG_W
const H = CATALOG_H
const CX = 12
const CY = 32
const CW = W - 24
const CH = H - 40
const SETTLE = 120

const face: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
}

/** Catalog envelope (opaque, thumb cut, side seams) and its glassine sleeve variant. */
export function CatalogEnvelope({ cfg, open, reduced }: { cfg: EnvelopeConfig; open: boolean; reduced: boolean }) {
  const sleeve = cfg.mode === 'sleeve'
  const FH = sleeve ? Math.round(H * 0.2) : Math.round(H * 0.36)
  const [lx, ly] = lightVec(cfg)
  const printId = useSvgId()

  const geo = useMemo(() => {
    const wob = 0.35 + cfg.edgeWear * 1.3
    const r = cfg.cornerRadius
    const sheet = (pts: Pt[], salt: string, radius = r) =>
      wobblePoints(pts, { radius, wobble: wob, nicks: cfg.edgeWear, rand: rng(cfg.seed, salt) })
    const far = sheet([[0, 0], [W, 0], [W, H], [0, H]], 'far', r * 0.6)
    const nearTop = sleeve ? 0 : 6
    const nearPoly: Pt[] = sleeve
      ? [[0, 0], [W, 0], [W, H], [0, H]]
      : [[0, nearTop], [W / 2 - 34, nearTop], [W / 2, nearTop + 30], [W / 2 + 34, nearTop], [W, nearTop], [W, H], [0, H]]
    const near = sheet(nearPoly, 'near', r * 0.6)
    const flapPoly: Pt[] = sleeve
      ? [[0, 0], [W, 0], [W, FH * 0.8], [W - 8, FH], [8, FH], [0, FH * 0.8]]
      : [[0, 0], [W, 0], [W - 3, FH * 0.22], [W - 28, FH], [28, FH], [3, FH * 0.22]]
    const flap = sheet(flapPoly, 'flap', r + 4)
    const seamL = sheet([[-2, FH * 0.45], [34, FH * 0.55], [34, H - 10], [-2, H - 10]], 'seamL', 18)
    const seamR = sheet([[W - 34, FH * 0.55], [W + 2, FH * 0.45], [W + 2, H - 10], [W - 34, H - 10]], 'seamR', 18)
    return {
      farD: toD(far),
      nearD: toD(near),
      flapD: toD(flap),
      flapBackD: toD(flipY(flap, FH)),
      seamLD: toD(seamL),
      seamRD: toD(seamR),
    }
  }, [cfg.seed, cfg.edgeWear, cfg.cornerRadius, sleeve, FH])

  const flap = useMotionValue(0)
  const envY = useMotionValue(0)
  const cardY = useMotionValue(0)
  const cardScale = useMotionValue(1)
  const press = useMotionValue(1)
  const fade = useMotionValue(1)
  const [cardFront, setCardFront] = useState(false)
  const flapZ = useTransform(flap, (a) => (a < 160 ? 4 : 1))
  const shade = useTransform(flap, (a) => 0.32 * Math.abs(Math.sin((a * Math.PI) / 180)))
  const flapShadow = useTransform(flap, (a) => 0.3 * Math.max(0, 1 - a / 45))
  const cardTotal = useTransform([envY, cardY], ([a, b]: number[]) => a + b)
  const start = useRunner()
  const shown = useRef(open)

  const rise = -cfg.cardRise * CH
  const finalEnv = SETTLE + H * 0.45
  const finalCard = (H - CH) / 2 - CY - finalEnv

  useEffect(() => {
    // Run only when open actually changes, not on mount.
    if (shown.current === open) return
    shown.current = open
    const { alive, go } = start()
    const d = cfg.duration
    const spring = { type: 'spring' as const, duration: d, bounce: cfg.bounce }
    const run = async () => {
      if (reduced) {
        await go(fade, 0, { duration: 0.18 })
        if (!alive()) return
        flap.set(open ? 180 : 0)
        envY.set(open ? finalEnv : 0)
        cardY.set(open ? finalCard : 0)
        cardScale.set(open ? 1.04 : 1)
        setCardFront(open)
        await go(fade, 1, { duration: 0.3 })
        return
      }
      if (open) {
        await go(press, [1, 0.985, 1], { duration: 0.32, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all([go(flap, 180, spring), go(envY, SETTLE, { duration: d, ease: EASE_IN_OUT })])
        if (!alive()) return
        await go(cardY, rise, { duration: d * 0.85, ease: EASE_OUT, delay: cfg.stagger })
        if (!alive()) return
        setCardFront(true)
        await Promise.all([
          go(envY, finalEnv, { duration: d, ease: EASE_IN_OUT, delay: cfg.stagger }),
          go(cardY, finalCard, { duration: d, ease: EASE_IN_OUT, delay: cfg.stagger }),
          go(cardScale, 1.04, { duration: d, ease: EASE_IN_OUT, delay: cfg.stagger }),
        ])
      } else {
        const q = d * 0.6
        await Promise.all([
          go(envY, SETTLE, { duration: q, ease: EASE_IN_OUT }),
          go(cardY, rise, { duration: q, ease: EASE_IN_OUT }),
          go(cardScale, 1, { duration: q, ease: EASE_IN_OUT }),
        ])
        if (!alive()) return
        setCardFront(false)
        await go(cardY, 0, { duration: q, ease: EASE_IN_OUT })
        if (!alive()) return
        await Promise.all([go(flap, 0, { duration: q, ease: EASE_IN_OUT }), go(envY, 0, { duration: q, ease: EASE_IN_OUT })])
      }
    }
    run()
    // Only the open state starts a sequence; knob changes apply on the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const tone = sleeve ? 'glassine' : 'outside'
  const alpha = sleeve ? 1 - cfg.translucency : 1
  const sealX = W * 0.3 + cfg.stampX * W
  const sealY = FH + cfg.stampY * H
  const postX = W * 0.72 + cfg.stampX * W
  const postY = FH + 80 + cfg.stampY * H
  const stampAt = cfg.stampKind === 'seal' ? { x: sealX, y: sealY } : { x: postX, y: postY }
  const blur = 6 + cfg.shadowSoft * 30
  const dist = 6 + cfg.shadowSoft * 14

  return (
    <motion.div style={{ position: 'relative', width: W, height: H, scale: press, opacity: fade }}>
      {/* Shadow on the table */}
      <motion.div
        style={{
          position: 'absolute',
          inset: 2,
          y: envY,
          zIndex: 0,
          borderRadius: 4,
          boxShadow: `${-lx * dist}px ${-ly * dist}px ${blur}px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.6)`,
        }}
      />

      {/* Far panel: its inside shows through the thumb cut (or through the glassine) */}
      <motion.div style={{ position: 'absolute', inset: 0, y: envY, zIndex: 0 }}>
        <Paper w={W} h={H} d={geo.farD} cfg={cfg} salt="far" tone={sleeve ? 'glassine' : 'inside'} alpha={alpha} />
      </motion.div>

      {/* Flap, hinged on the far panel's top edge */}
      <motion.div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: FH,
          y: envY,
          rotateX: flap,
          transformPerspective: 1600,
          originY: 0,
          transformStyle: 'preserve-3d',
          zIndex: flapZ,
          willChange: 'transform',
        }}
      >
        <div style={face}>
          <Paper w={W} h={FH} d={geo.flapD} cfg={cfg} salt="flap" tone={tone} alpha={alpha}>
            <Crease x1={0} y1={1.2} x2={W} y2={1.2} strength={cfg.crease * 0.8} cfg={cfg} />
            {cfg.stampKind === 'seal' && <StampMarks cfg={cfg} x={sealX} y={sealY} shape="quatrefoil" />}
            <motion.path d={geo.flapD} fill="#000" style={{ opacity: shade }} />
          </Paper>
        </div>
        <div style={{ ...face, transform: 'rotateX(180deg)' }}>
          <Paper w={W} h={FH} d={geo.flapBackD} cfg={cfg} salt="flapIn" tone={sleeve ? 'glassine' : 'inside'} alpha={alpha}>
            <Crease x1={0} y1={FH - 1.2} x2={W} y2={FH - 1.2} strength={cfg.crease} cfg={cfg} />
            <motion.path d={geo.flapBackD} fill="#000" style={{ opacity: shade }} />
          </Paper>
        </div>
      </motion.div>

      {/* The card */}
      <motion.div
        style={{
          position: 'absolute',
          left: CX,
          top: CY,
          y: cardTotal,
          scale: cardScale,
          zIndex: cardFront ? 5 : 2,
          filter: `drop-shadow(${-lx * 4}px ${-ly * 6}px ${8 + cfg.shadowSoft * 14}px rgba(0,0,0,0.55))`,
        }}
      >
        <CardPlaceholder w={CW} h={CH} cfg={cfg} />
      </motion.div>

      {/* Near panel: the side we see, with seams, print and stamp */}
      <motion.div
        style={{
          position: 'absolute',
          inset: 0,
          y: envY,
          zIndex: 3,
          ...(sleeve ? { backdropFilter: 'blur(1.6px)', WebkitBackdropFilter: 'blur(1.6px)', clipPath: `path('${geo.nearD}')` } : {}),
        }}
      >
        <Paper w={W} h={H} d={geo.nearD} cfg={cfg} salt="near" tone={tone} alpha={alpha} creases>
          {[geo.seamLD, geo.seamRD].map((d, i) => (
            <path key={i} d={d} fill={paperColor(cfg, sleeve ? 0.06 : 0.025)} opacity={sleeve ? 0.55 : 0.45} />
          ))}
          <Crease x1={34} y1={FH * 0.55 + 6} x2={34} y2={H - 26} strength={cfg.crease * 0.6} cfg={cfg} />
          <Crease x1={W - 34} y1={FH * 0.55 + 6} x2={W - 34} y2={H - 26} strength={cfg.crease * 0.6} cfg={cfg} />
          <defs>
            <InkFilter id={`print${printId}`} seed={cfg.seed} salt="print" spread={0.12} breakup={0.12} />
          </defs>
          <Inked filterId={`print${printId}`} opacity={0.9}>
            <g transform={`translate(${W / 2} ${H - 96})`}>
              <MLetter size={24} color={printInk} />
            </g>
            <text x={W / 2} y={H - 64} textAnchor="middle" fontFamily="'EB Garamond', serif" fontSize={10.5} letterSpacing={1.8} fill={printInk}>
              THE MUSEUM CARD
            </text>
            <text x={W / 2} y={H - 50} textAnchor="middle" fontFamily="'EB Garamond', serif" fontSize={9} letterSpacing={1.6} fill={printInk}>
              FIFTH AVENUE · NEW YORK
            </text>
          </Inked>
          <StampMarks cfg={cfg} x={stampAt.x} y={stampAt.y} shape="quatrefoil" excludeD={geo.flapD} />
          <motion.path
            d={geo.flapD}
            transform={`translate(${-lx * 3} ${-ly * 3 + 1})`}
            fill="#000"
            style={{ opacity: flapShadow, filter: 'blur(2px)' }}
          />
        </Paper>
      </motion.div>
    </motion.div>
  )
}
