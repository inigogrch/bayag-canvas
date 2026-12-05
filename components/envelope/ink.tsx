'use client'

import type { ReactNode } from 'react'
import { ENVELOPE_FONT, inkColor, type EnvelopeConfig } from './envelope.config'
import { useSvgId } from './paper'
import { turb } from './random'

/**
 * Hand-inked look: edges wobble and bleed, the impression breaks up where the paper is raised,
 * and density pools unevenly. Seeded, and computed in the parent's coordinates, so one stamp
 * drawn across two sheets breaks up identically and the halves meet.
 */
export function InkFilter({ id, seed, salt, spread, breakup }: { id: string; seed: number; salt: string; spread: number; breakup: number }) {
  const k = 1 + 9 * breakup
  const b = 1 - 0.4 * breakup - 0.5 * k + 0.5 * (1 - breakup)
  return (
    <filter id={id} filterUnits="userSpaceOnUse" x="-800" y="-800" width="2600" height="2600" colorInterpolationFilters="sRGB">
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

export function Inked({ filterId, opacity, children }: { filterId: string; opacity: number; children: ReactNode }) {
  return (
    <g filter={`url(#${filterId})`} opacity={opacity} style={{ mixBlendMode: 'multiply' }}>
      {children}
    </g>
  )
}

/** A capital M built from straight strokes and serifs, after the geometric Renaissance letter. */
export function MLetter({ size, color }: { size: number; color: string }) {
  return (
    <g transform={`scale(${size / 100}) translate(-50 -50)`} fill={color}>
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

/** Round accession-style seal, centred on 0,0. */
function SealArt({ size: S, color, uid, ring }: { size: number; color: string; uid: string; ring: string }) {
  const sw = Math.max(0.9, S * 0.012)
  const fs = S * 0.058
  const R = S / 2
  const rt = R - S * 0.1
  const text = { fontFamily: ENVELOPE_FONT, fill: color, dominantBaseline: 'central' as const }
  return (
    <g>
      <circle r={R - sw} fill="none" stroke={color} strokeWidth={sw * 1.6} />
      <circle r={R - S * 0.045} fill="none" stroke={color} strokeWidth={sw * 0.7} />
      <circle r={R - S * 0.155} fill="none" stroke={color} strokeWidth={sw * 0.9} />
      <defs>
        <path id={`${uid}c`} d={`M ${-rt} 0 A ${rt} ${rt} 0 1 1 ${rt} 0 A ${rt} ${rt} 0 1 1 ${-rt} 0`} />
      </defs>
      <text {...text} fontSize={fs * 1.05}>
        <textPath href={`#${uid}c`} textLength={2 * Math.PI * rt * 0.97} lengthAdjust="spacing">
          {ring}
        </textPath>
      </text>
      <MLetter size={S * 0.36} color={color} />
      <text {...text} y={S * 0.25} textAnchor="middle" fontStyle="italic" fontSize={fs} letterSpacing={fs * 0.3}>
        1870
      </text>
    </g>
  )
}

/**
 * The seal as it lands on one sheet. `excludeD` leaves out the part that landed on the sheet
 * above, so the seal breaks along the flap's edge when the flap lifts.
 */
export function SealMarks({ cfg, x, y, size, ring, excludeD }: { cfg: EnvelopeConfig; x: number; y: number; size: number; ring: string; excludeD?: string }) {
  const id = useSvgId()
  const filter = `seal${id}`
  const mask = `ex${id}`
  return (
    <>
      <defs>
        <InkFilter id={filter} seed={cfg.seed} salt="seal" spread={cfg.inkSpread} breakup={cfg.inkBreakup} />
        {excludeD && (
          <mask id={mask} maskUnits="userSpaceOnUse" x="-800" y="-800" width="2600" height="2600">
            <rect x="-800" y="-800" width="2600" height="2600" fill="#fff" />
            <path d={excludeD} fill="#000" />
          </mask>
        )}
      </defs>
      <g mask={excludeD ? `url(#${mask})` : undefined}>
        <Inked filterId={filter} opacity={cfg.inkAmount}>
          <g transform={`translate(${x} ${y}) rotate(${cfg.stampRotation})`}>
            <SealArt size={size} color={inkColor(cfg)} uid={`sa${id}`} ring={ring} />
          </g>
        </Inked>
      </g>
    </>
  )
}
