'use client'

import { useId, type CSSProperties, type ReactNode } from 'react'
import { turb } from '@/components/envelope/random'

/**
 * Makes the HTML text inside look printed on the paper: edges wander a hair, ink bleeds very
 * slightly into the fibres, a few specks don't take, and the ink multiplies into the paper so its
 * grain shows through. Static, so it is drawn once and never per frame.
 */
export function Printed({ seed, style, children }: { seed: number; style?: CSSProperties; children: ReactNode }) {
  const id = `print-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <>
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id={id} x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
          {/* Wander: the edges of each letter move a fraction of a pixel, like ink on uneven paper. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={turb(seed, 'print-warp')} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="0.9" xChannelSelector="R" yChannelSelector="G" result="wander" />
          {/* Bleed: a faint soft halo where the ink spread into the fibres. */}
          <feGaussianBlur in="wander" stdDeviation="0.35" result="soft" />
          <feComponentTransfer in="soft" result="bleed">
            <feFuncA type="linear" slope="0.55" />
          </feComponentTransfer>
          {/* Specks: a few tiny spots where the ink didn't take. */}
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed={turb(seed, 'print-speck')} result="speck" />
          <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.2 0 0 0 -0.55" result="take" />
          <feComposite in="wander" in2="take" operator="in" result="inked" />
          <feMerge>
            <feMergeNode in="bleed" />
            <feMergeNode in="inked" />
          </feMerge>
        </filter>
      </svg>
      <div style={{ ...style, filter: `url(#${id})`, mixBlendMode: 'multiply' }}>{children}</div>
    </>
  )
}
