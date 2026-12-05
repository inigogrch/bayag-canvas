import type { ReactNode } from 'react'
import { inkColor, lightVec, postmarkInk, type EnvelopeConfig } from './config'
import { turb } from './rand'

const SERIF = "'EB Garamond', 'Iowan Old Style', Georgia, serif"

/**
 * Hand-inked look: edges wobble and bleed, the impression breaks up where the paper is raised,
 * and density pools unevenly. Seeded, and computed in the parent's coordinates so two halves of a
 * stamp split across separate sheets line up exactly.
 */
export function InkFilter({
  id, seed, salt, spread, breakup,
}: { id: string; seed: number; salt: string; spread: number; breakup: number }) {
  const k = 1 + 9 * breakup
  const b = 1 - 0.4 * breakup - 0.5 * k + 0.5 * (1 - breakup)
  return (
    <filter id={id} filterUnits="userSpaceOnUse" x="-600" y="-600" width="2000" height="2000" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={0.15 + spread * 0.5} result="bled" />
      <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed={turb(seed, salt + 'w')} result="warp" />
      <feDisplacementMap in="bled" in2="warp" scale={0.6 + spread * 3.4} xChannelSelector="R" yChannelSelector="G" result="wob" />
      <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed={turb(seed, salt + 's')} result="speck" />
      <feColorMatrix in="speck" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${k} 0 0 0 ${b}`} result="speckA" />
      <feComposite in="wob" in2="speckA" operator="in" result="broken" />
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="1" seed={turb(seed, salt + 'p')} result="pool" />
      <feColorMatrix in="pool" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 0.05" result="poolA" />
      <feComposite in="broken" in2="poolA" operator="in" />
    </filter>
  )
}

/** Wraps stamp art in the ink filter and multiplies it into the paper. */
export function Inked({ filterId, opacity, children }: { filterId: string; opacity: number; children: ReactNode }) {
  return (
    <g filter={`url(#${filterId})`} opacity={opacity} style={{ mixBlendMode: 'multiply' }}>
      {children}
    </g>
  )
}

/** A capital M built from straight strokes and serifs, after the geometric Renaissance letter. */
export function MLetter({ size, color }: { size: number; color: string }) {
  const s = size / 100
  return (
    <g transform={`scale(${s}) translate(-50 -50)`} fill={color}>
      <polygon points="18,14 23,14 23,86 18,86" />
      <polygon points="19,14 33,14 55,86 46,86" />
      <polygon points="46,86 50,86 80,14 76,14" />
      <polygon points="75,14 88,14 88,86 75,86" />
      <polygon points="10,85 31,85 31,90 10,90" />
      <polygon points="67,85 95,85 95,90 67,90" />
      <polygon points="10,10 34,10 34,14 10,14" />
      <polygon points="74,10 95,10 95,14 74,14" />
    </g>
  )
}

const pt = (cx: number, cy: number, r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`
}
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, sweep: 0 | 1) =>
  `M ${pt(cx, cy, r, a0)} A ${r} ${r} 0 0 ${sweep} ${pt(cx, cy, r, a1)}`

function quatrefoil(d: number, r: number) {
  const a = (d + Math.sqrt(2 * r * r - d * d)) / 2
  return `M ${-a} ${-a} A ${r} ${r} 0 1 1 ${a} ${-a} A ${r} ${r} 0 1 1 ${a} ${a} A ${r} ${r} 0 1 1 ${-a} ${a} A ${r} ${r} 0 1 1 ${-a} ${-a} Z`
}

/** Accession-style seal, centred on 0,0. Quatrefoil for the catalog flap, round for the folder. */
export function SealArt({ size: S, shape, color, uid }: { size: number; shape: 'quatrefoil' | 'circle'; color: string; uid: string }) {
  const sw = Math.max(0.9, S * 0.012)
  const fs = S * 0.058
  const text = { fontFamily: SERIF, fontSize: fs, letterSpacing: fs * 0.12, fill: color, dominantBaseline: 'central' as const, textAnchor: 'middle' as const }
  if (shape === 'quatrefoil') {
    const d = S * 0.26
    const r = S * 0.23
    const rt = r - S * 0.068
    const lobes: { id: string; d: string; t: string }[] = [
      { id: 't', d: arc(0, -d, rt, 200, 340, 1), t: 'PUBLIC DOMAIN' },
      { id: 'r', d: arc(d, 0, rt, 290, 70, 1), t: 'FIFTH AVENUE' },
      { id: 'b', d: arc(0, d, rt, 160, 20, 0), t: 'THE MUSEUM CARD' },
      { id: 'l', d: arc(-d, 0, rt, 110, 250, 1), t: 'NEW YORK' },
    ]
    return (
      <g>
        <path d={quatrefoil(d, r)} fill="none" stroke={color} strokeWidth={sw * 1.5} />
        <path d={quatrefoil(d, r - S * 0.035)} fill="none" stroke={color} strokeWidth={sw * 0.8} />
        <defs>
          {lobes.map((l) => (
            <path key={l.id} id={`${uid}${l.id}`} d={l.d} />
          ))}
        </defs>
        {lobes.map((l) => (
          <text key={l.id} {...text}>
            <textPath href={`#${uid}${l.id}`} startOffset="50%">{l.t}</textPath>
          </text>
        ))}
        <MLetter size={S * 0.3} color={color} />
        <text {...text} x={-S * 0.19} y={S * 0.02} fontStyle="italic" fontSize={fs * 1.15} letterSpacing={0}>18</text>
        <text {...text} x={S * 0.19} y={S * 0.02} fontStyle="italic" fontSize={fs * 1.15} letterSpacing={0}>70</text>
        <circle cx={0} cy={-S * 0.205} r={sw * 0.9} fill={color} />
        <circle cx={0} cy={S * 0.205} r={sw * 0.9} fill={color} />
      </g>
    )
  }
  const R = S / 2
  const rt = R - S * 0.1
  const circ = 2 * Math.PI * rt
  return (
    <g>
      <circle r={R - sw} fill="none" stroke={color} strokeWidth={sw * 1.6} />
      <circle r={R - S * 0.045} fill="none" stroke={color} strokeWidth={sw * 0.7} />
      <circle r={R - S * 0.155} fill="none" stroke={color} strokeWidth={sw * 0.9} />
      <defs>
        <path id={`${uid}c`} d={`M ${-rt} 0 A ${rt} ${rt} 0 1 1 ${rt} 0 A ${rt} ${rt} 0 1 1 ${-rt} 0`} />
      </defs>
      <text {...text} textAnchor="start" fontSize={fs * 1.05}>
        <textPath href={`#${uid}c`} textLength={circ * 0.97} lengthAdjust="spacing">
          THE MUSEUM CARD · PUBLIC DOMAIN · FIFTH AVENUE ·
        </textPath>
      </text>
      <MLetter size={S * 0.36} color={color} />
      <text {...text} y={S * 0.25} fontStyle="italic" fontSize={fs} letterSpacing={fs * 0.3}>1870</text>
    </g>
  )
}

/** An engraved-look postage stamp with perforated edges, centred on 0,0. */
export function PostageArt({ size: S, cfg, uid, inkFilter }: { size: number; cfg: EnvelopeConfig; uid: string; inkFilter: string }) {
  const W = S * 0.46
  const H = S * 0.56
  const p = W * 0.034
  const gap = p * 2.7
  const holes: [number, number][] = []
  for (let x = -W / 2; x <= W / 2 + 0.01; x += W / Math.round(W / gap)) {
    holes.push([x, -H / 2], [x, H / 2])
  }
  for (let y = -H / 2; y <= H / 2 + 0.01; y += H / Math.round(H / gap)) {
    holes.push([-W / 2, y], [W / 2, y])
  }
  const [lx, ly] = lightVec(cfg)
  const sh = 1.5 + cfg.shadowSoft * 2
  const ink = inkColor(cfg)
  const m = W * 0.1
  const ax0 = -W / 2 + m + 2
  const ax1 = W / 2 - m - 2
  const ay0 = -H / 2 + m + W * 0.13
  const ay1 = H / 2 - m - W * 0.12
  const aw = ax1 - ax0
  const baseY = ay1
  const stepH = (ay1 - ay0) * 0.05
  const colTop = ay0 + (ay1 - ay0) * 0.42
  const colBot = baseY - stepH * 3
  const cols = 6
  const hatch: number[] = []
  for (let y = ay0 + 0.8; y < colTop; y += 1.25) hatch.push(y)
  return (
    <g>
      <defs>
        <mask id={`${uid}perf`} maskUnits="userSpaceOnUse" x={-S} y={-S} width={S * 2} height={S * 2}>
          <rect x={-W / 2} y={-H / 2} width={W} height={H} fill="#fff" />
          {holes.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={p} fill="#000" />
          ))}
        </mask>
        <filter id={`${uid}sh`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={0.6 + cfg.shadowSoft * 2} />
        </filter>
        <clipPath id={`${uid}art`}>
          <rect x={ax0} y={ay0} width={aw} height={ay1 - ay0} />
        </clipPath>
      </defs>
      <g mask={`url(#${uid}perf)`}>
        <rect x={-W / 2 - lx * sh} y={-H / 2 - ly * sh} width={W} height={H} fill="#000" opacity={0.35} filter={`url(#${uid}sh)`} />
      </g>
      <g mask={`url(#${uid}perf)`}>
        <rect x={-W / 2} y={-H / 2} width={W} height={H} fill="oklch(0.95 0.012 90)" />
      </g>
      <Inked filterId={inkFilter} opacity={0.95}>
        <g stroke={ink} fill="none">
          <rect x={-W / 2 + m} y={-H / 2 + m} width={W - 2 * m} height={H - 2 * m} strokeWidth={0.9} />
          <rect x={ax0} y={ay0} width={aw} height={ay1 - ay0} strokeWidth={0.5} />
          <g clipPath={`url(#${uid}art)`} strokeWidth={0.45}>
            {hatch.map((y, i) => (
              <line key={i} x1={ax0} y1={y} x2={ax1} y2={y} opacity={0.5 + 0.5 * ((y - ay0) / (colTop - ay0))} />
            ))}
          </g>
        </g>
        <g fill={ink}>
          <polygon points={`${ax0 + aw * 0.08},${colTop - 3} ${ax1 - aw * 0.08},${colTop - 3} 0,${colTop - (ay1 - ay0) * 0.2}`} fill="oklch(0.95 0.012 90)" stroke={ink} strokeWidth={0.9} />
          <rect x={ax0 + aw * 0.08} y={colTop - 3} width={aw * 0.84} height={3} />
          {Array.from({ length: cols }, (_, i) => {
            const cw = (aw * 0.72) / cols
            const x = ax0 + aw * 0.14 + i * ((aw * 0.72) / (cols - 1)) - cw * 0.3
            return (
              <g key={i}>
                <rect x={x} y={colTop + 0.6} width={cw * 0.6} height={colBot - colTop - 0.6} />
                <line x1={x + cw * 0.3} y1={colTop + 1} x2={x + cw * 0.3} y2={colBot} stroke="oklch(0.95 0.012 90)" strokeWidth={0.35} />
              </g>
            )
          })}
          {[0, 1, 2].map((i) => (
            <rect key={i} x={ax0 + aw * (0.06 - i * 0.03)} y={colBot + i * stepH} width={aw * (0.88 + i * 0.06)} height={stepH * 0.7} />
          ))}
        </g>
        <text x={0} y={-H / 2 + m + W * 0.075} textAnchor="middle" dominantBaseline="central" fontFamily={SERIF} fontSize={W * 0.085} letterSpacing={W * 0.012} fill={ink}>
          MUSEUM CARD
        </text>
        <text x={0} y={H / 2 - m - W * 0.06} textAnchor="middle" dominantBaseline="central" fontFamily={SERIF} fontSize={W * 0.068} letterSpacing={W * 0.01} fill={ink}>
          PUBLIC DOMAIN · 1870
        </text>
      </Inked>
    </g>
  )
}

/** Circular date stamp with wavy cancellation bars, centred on the circle. */
export function PostmarkArt({ size: S, uid }: { size: number; uid: string }) {
  const R = S * 0.2
  const rt = R - S * 0.045
  const color = postmarkInk
  const sw = Math.max(0.9, S * 0.011)
  const waves = [-2, -1, 0, 1, 2].map((k) => {
    const y = k * R * 0.34
    let d = `M ${-R - 4} ${y}`
    const L = S * 0.62
    for (let x = 0; x <= L; x += 2) {
      d += ` L ${(-R - 4 - x).toFixed(1)} ${(y + Math.sin(x / 7) * 2.6).toFixed(1)}`
    }
    return d
  })
  return (
    <g>
      <circle r={R} fill="none" stroke={color} strokeWidth={sw * 1.4} />
      <circle r={R - S * 0.085} fill="none" stroke={color} strokeWidth={sw * 0.8} />
      <defs>
        <path id={`${uid}pm`} d={`M ${-rt} 0 A ${rt} ${rt} 0 1 1 ${rt} 0 A ${rt} ${rt} 0 1 1 ${-rt} 0`} />
      </defs>
      <text fontFamily={SERIF} fontSize={S * 0.05} letterSpacing={S * 0.008} fill={color} dominantBaseline="central">
        <textPath href={`#${uid}pm`} textLength={2 * Math.PI * rt * 0.48} startOffset="1%">
          NEW YORK, N.Y.
        </textPath>
      </text>
      <text textAnchor="middle" dominantBaseline="central" fontFamily={SERIF} fontSize={S * 0.055} fill={color} y={-S * 0.022}>DEC 5</text>
      <text textAnchor="middle" dominantBaseline="central" fontFamily={SERIF} fontSize={S * 0.055} fill={color} y={S * 0.04}>2026</text>
      <g fill="none" stroke={color} strokeWidth={sw * 1.2}>
        {waves.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </g>
  )
}
