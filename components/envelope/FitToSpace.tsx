'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Scales a fixed-size child down (never up past `max`) so it fits the space it is given. */
export function FitToSpace({ width, height, max = 1, children }: { width: number; height: number; max?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (w > 0 && h > 0) setScale(Math.min(w / width, h / height, max))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [width, height, max])

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width,
          height,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  )
}
