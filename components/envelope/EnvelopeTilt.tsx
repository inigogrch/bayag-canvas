'use client'

import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { FOLDER_SIZE } from './Envelope'

/*
 * The sealed envelope leans toward the cursor, like a card picked up off a table, with a soft
 * light that follows. Values tuned with live dials; change them here.
 */
const TILT = {
  enabled: true,
  /** Off: the side nearest the cursor dips away, like pressing on it. On: it rises toward you. */
  invert: false,
  /** Lean at the edge of the reach, in degrees. */
  maxTilt: 9,
  /** Camera distance in px; smaller is more dramatic. */
  perspective: 1100,
  /** How far past the envelope's edges the cursor still steers it (× its half-size). */
  reach: 2.4,
  /** Scale while the cursor is over the envelope. */
  lift: 1.02,
  /** Strength of the light that follows the cursor. */
  glare: 0.11,
  /** How the tilt follows the cursor. */
  spring: { visualDuration: 0.5, bounce: 0.15 },
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v))

export function EnvelopeTilt({ active, children }: { active: boolean; children: ReactNode }) {
  const reduced = useReducedMotion() ?? false
  const box = useRef<HTMLDivElement>(null)

  const springOpts = TILT.spring
  const rotateX = useSpring(0, springOpts)
  const rotateY = useSpring(0, springOpts)
  const scale = useSpring(1, springOpts)
  const near = useSpring(0, springOpts)
  // Where the light sits on the folder, as percentages.
  const gx = useMotionValue(50)
  const gy = useMotionValue(50)
  const glareOpacity = useTransform(near, (n) => n * TILT.glare)
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.9), rgba(255,255,255,0) 55%)`

  const on = active && TILT.enabled && !reduced

  useEffect(() => {
    const rest = () => {
      rotateX.set(0)
      rotateY.set(0)
      scale.set(1)
      near.set(0)
    }
    // Only where there is a real pointer that hovers; touch screens keep the envelope still.
    const hovers = typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (!on || !hovers) {
      rest()
      return
    }
    const onMove = (e: PointerEvent) => {
      const el = box.current
      if (!el) return
      const s = TILT
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      // Measure against the folder, not the larger box that leaves room for open flaps.
      const halfW = (FOLDER_SIZE.width * (r.width / el.offsetWidth)) / 2
      const halfH = (FOLDER_SIZE.height * (r.height / el.offsetHeight)) / 2
      const nx = clamp((e.clientX - cx) / (halfW * s.reach))
      const ny = clamp((e.clientY - cy) / (halfH * s.reach))
      const dir = s.invert ? -1 : 1
      rotateY.set(nx * s.maxTilt * dir)
      rotateX.set(-ny * s.maxTilt * dir)
      const over = Math.abs(e.clientX - cx) <= halfW && Math.abs(e.clientY - cy) <= halfH
      scale.set(over ? s.lift : 1)
      near.set(over ? 1 : Math.max(0, 1 - Math.hypot(nx, ny)) * 0.5)
      gx.set(50 + ((e.clientX - cx) / halfW) * 50)
      gy.set(50 + ((e.clientY - cy) / halfH) * 50)
    }
    const onLeave = () => rest()
    window.addEventListener('pointermove', onMove)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      rest()
    }
  }, [on, rotateX, rotateY, scale, near, gx, gy])

  return (
    <motion.div ref={box} style={{ position: 'relative', rotateX, rotateY, scale, transformPerspective: TILT.perspective }}>
      {children}
      <motion.div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: FOLDER_SIZE.width,
          height: FOLDER_SIZE.height,
          marginLeft: -FOLDER_SIZE.width / 2,
          marginTop: -FOLDER_SIZE.height / 2,
          pointerEvents: 'none',
          mixBlendMode: 'soft-light',
          background: glare,
          opacity: glareOpacity,
          zIndex: 70,
        }}
      />
    </motion.div>
  )
}
