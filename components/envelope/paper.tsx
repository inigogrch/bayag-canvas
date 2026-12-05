'use client'

import { useId, useMemo, type ReactNode } from 'react'
import { lightVec, paperColor, type EnvelopeConfig } from './envelope.config'
import { svgUrl } from './flat'
import { rng, turb } from './random'

export type Tone = 'outside' | 'inside'

interface PaperProps {
  w: number
  h: number
  d: string
  cfg: EnvelopeConfig
  salt: string
  tone?: Tone
  /** Opacity of the paper body only (print on top stays opaque). */
  alpha?: number
  /** Stray creases across the sheet. */
  creases?: boolean
  children?: ReactNode
}

/** Room around the sheet inside its texture image, so a wobbled edge past the box is not cut off. */
const PAD = 2

export function useSvgId() {
  return useId().replace(/[^a-zA-Z0-9]/g, '')
}

/** A sheet of paper: base tone, wrinkling lit from one side, laid lines, grain, fibres, worn edges. */
export function Paper({ w, h, d, cfg, salt, tone = 'outside', alpha = 1, creases = false, children }: PaperProps) {
  const id = useSvgId()
  const seed = cfg.seed
  const [lx, ly] = lightVec(cfg)
  const base = tone === 'inside' ? paperColor(cfg, -0.045, 1.1) : paperColor(cfg)

  const fibers = useMemo(() => {
    const r = rng(seed, salt + ':fib')
    const count = Math.round(cfg.fibers * ((w * h) / 2200))
    return Array.from({ length: count }, () => {
      const x = r() * w
      const y = r() * h
      const len = 2 + r() * 8
      const a = r() * Math.PI * 2
      const bend = (r() - 0.5) * 4
      const x2 = x + Math.cos(a) * len
      const y2 = y + Math.sin(a) * len
      const cx = (x + x2) / 2 - Math.sin(a) * bend
      const cy = (y + y2) / 2 + Math.cos(a) * bend
      const dark = r() < 0.55
      return { d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`, dark, o: 0.08 + r() * 0.2 }
    })
  }, [seed, salt, cfg.fibers, w, h])

  const foxing = useMemo(() => {
    const r = rng(seed, salt + ':fox')
    const count = Math.floor(cfg.edgeWear * 5 * r())
    return Array.from({ length: count }, () => ({
      x: r() < 0.5 ? r() * w * 0.2 : w - r() * w * 0.2,
      y: r() * h,
      r: 0.6 + r() * 2.2,
      o: 0.05 + r() * 0.12,
    }))
  }, [seed, salt, cfg.edgeWear, w, h])

  const strays = useMemo(() => {
    if (!creases) return []
    const r = rng(seed, salt + ':crease')
    return Array.from({ length: cfg.wearCreases }, () => {
      const horizontal = r() < 0.6
      const t1 = 0.15 + r() * 0.7
      const t2 = t1 + (r() - 0.5) * 0.25
      const from = horizontal ? [-4, t1 * h] : [t1 * w, -4]
      const to = horizontal ? [w * (0.35 + r() * 0.65), t2 * h] : [t2 * w, h * (0.35 + r() * 0.65)]
      return { x1: from[0], y1: from[1], x2: to[0], y2: to[1], s: 0.3 + r() * 0.5 }
    })
  }, [creases, seed, salt, cfg.wearCreases, w, h])

  const body = useMemo(() => {
    // Remap lit wrinkles so a flat area lands on the soft-light neutral (0.5).
    const flat = Math.sin((60 * Math.PI) / 180)
    const slope = 3
    const intercept = 0.5 - slope * flat
    const box = `filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"`
    const fn = (c: string) => `<feFunc${c} type="linear" slope="${slope}" intercept="${intercept}"/>`
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * PAD}" height="${h + 2 * PAD}" viewBox="${-PAD} ${-PAD} ${w + 2 * PAD} ${h + 2 * PAD}">` +
      '<defs>' +
      `<clipPath id="k"><path d="${d}"/></clipPath>` +
      `<filter id="g" ${box}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="${turb(seed, salt + 'g')}"/>` +
      '<feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1"/></filter>' +
      `<filter id="l" ${box}><feTurbulence type="fractalNoise" baseFrequency="0.01 0.42" numOctaves="2" seed="${turb(seed, salt + 'l')}"/>` +
      '<feColorMatrix type="matrix" values="1.8 0 0 0 -0.4  1.8 0 0 0 -0.4  1.8 0 0 0 -0.4  0 0 0 0 1"/></filter>' +
      `<filter id="c" ${box}><feTurbulence type="fractalNoise" baseFrequency="0.007" numOctaves="3" seed="${turb(seed, salt + 'c')}" result="t"/>` +
      `<feDiffuseLighting in="t" surfaceScale="${1 + cfg.cockle * 7}" diffuseConstant="1" lighting-color="#fff"><feDistantLight azimuth="${cfg.lightAngle}" elevation="60"/></feDiffuseLighting>` +
      `<feComponentTransfer>${fn('R')}${fn('G')}${fn('B')}</feComponentTransfer></filter>` +
      '<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5"/></filter>' +
      `<linearGradient id="n" gradientUnits="objectBoundingBox" x1="${0.5 + lx * 0.5}" y1="${0.5 + ly * 0.5}" x2="${0.5 - lx * 0.5}" y2="${0.5 - ly * 0.5}">` +
      '<stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.14"/></linearGradient>' +
      '</defs>' +
      '<g clip-path="url(#k)">' +
      `<rect width="${w}" height="${h}" fill="${base}"/>` +
      `<rect width="${w}" height="${h}" filter="url(#c)" opacity="${0.25 + cfg.cockle * 0.75}" style="mix-blend-mode:soft-light"/>` +
      `<rect width="${w}" height="${h}" filter="url(#l)" opacity="${cfg.fibers * 0.22}" style="mix-blend-mode:soft-light"/>` +
      `<rect width="${w}" height="${h}" filter="url(#g)" opacity="${cfg.grain * 0.55}" style="mix-blend-mode:overlay"/>` +
      '<g fill="none" stroke-width="0.45" stroke-linecap="round">' +
      fibers.map((f) => `<path d="${f.d}" stroke="${f.dark ? '#3a3326' : '#fffdf6'}" opacity="${f.o}"/>`).join('') +
      '</g>' +
      foxing.map((f) => `<circle cx="${f.x}" cy="${f.y}" r="${f.r}" fill="oklch(0.55 0.06 60)" opacity="${f.o}"/>`).join('') +
      `<rect width="${w}" height="${h}" fill="url(#n)"/>` +
      `<path d="${d}" fill="none" stroke="oklch(0.32 0.03 70)" stroke-width="10" filter="url(#s)" opacity="${0.08 + cfg.edgeWear * 0.4}"/>` +
      '</g></svg>'
    return svgUrl(svg)
  }, [w, h, d, seed, salt, base, lx, ly, cfg.cockle, cfg.fibers, cfg.grain, cfg.edgeWear, cfg.lightAngle, fibers, foxing])

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <defs>
        <clipPath id={`clip${id}`}>
          <path d={d} />
        </clipPath>
      </defs>

      {/* The texture is drawn once as a flat image, so moving the sheet never re-runs its filters. */}
      <image href={body} x={-PAD} y={-PAD} width={w + 2 * PAD} height={h + 2 * PAD} opacity={alpha} preserveAspectRatio="none" />
      <g clipPath={`url(#clip${id})`}>
        {strays.map((c, i) => (
          <Crease key={i} x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} strength={c.s * cfg.crease} cfg={cfg} />
        ))}
        {children}
      </g>
      <path d={d} fill="none" stroke="#fff" strokeOpacity={0.22 * alpha + 0.05} strokeWidth="0.6" />
    </svg>
  )
}

/** A fold line: a highlight on the side facing the light, a shadow on the other. */
export function Crease({
  x1, y1, x2, y2, strength, cfg,
}: { x1: number; y1: number; x2: number; y2: number; strength: number; cfg: EnvelopeConfig }) {
  const [lx, ly] = lightVec(cfg)
  const dx = x2 - x1
  const dy = y2 - y1
  const l = Math.hypot(dx, dy) || 1
  let nx = -dy / l
  let ny = dx / l
  if (nx * lx + ny * ly < 0) {
    nx = -nx
    ny = -ny
  }
  const o = (k: number) => `${x1 + nx * k} ${y1 + ny * k} L ${x2 + nx * k} ${y2 + ny * k}`
  return (
    <g fill="none" strokeLinecap="round">
      <path d={`M ${o(-2)}`} stroke="#000" strokeWidth="5" opacity={0.07 * strength} />
      <path d={`M ${o(-0.7)}`} stroke="#1c1a14" strokeWidth="1.1" opacity={0.4 * strength} />
      <path d={`M ${o(0.6)}`} stroke="#fff" strokeWidth="0.9" opacity={0.55 * strength} />
    </g>
  )
}
