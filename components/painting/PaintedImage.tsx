'use client'

import { useEffect, useRef, useState } from 'react'
import { paintConfig, type PaintTiming } from './paint.config'
import { createPainter, type PaintSettings } from './painter'

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * A painterly copy of an image, laid exactly over it (same box, same object-fit: cover crop).
 * The brush grows smoothly from fine to full while the painting fades in over the photo.
 * Draws nothing where WebGL2 is missing or fails, so the photo shows.
 */
export function PaintedImage({
  src,
  reduced,
  delayMs = paintConfig.delayMs,
  settings = paintConfig.settings,
  timing = paintConfig,
  displayScale = 1,
  onDone,
  replay = 0,
}: {
  src: string
  reduced: boolean
  delayMs?: number
  settings?: PaintSettings
  timing?: PaintTiming
  /** How much the image is scaled up on screen (by a transform), so it is painted at that size. */
  displayScale?: number
  /** Called once the painting has finished, or straight away if it cannot paint. */
  onDone?: () => void
  /** Change this number to play the build-up again. */
  replay?: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [opacity, setOpacity] = useState(0)
  const done = useRef(onDone)
  const live = useRef(settings)
  // The finished painting, kept so a settings change can repaint it without replaying.
  const still = useRef<{ repaint: () => void } | null>(null)
  useEffect(() => {
    done.current = onDone
    live.current = settings
  })
  const settingsKey = JSON.stringify(settings)
  useEffect(() => {
    still.current?.repaint()
  }, [settingsKey])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let cancelled = false
    let painter: ReturnType<typeof createPainter> = null
    let frame = 0
    let timer = 0
    const cssW = el.offsetWidth
    const cssH = el.offsetHeight
    if (!cssW || !cssH) return
    // Paint at the size it is shown, up to the image's own resolution.
    const shownW = cssW * displayScale
    const scale = Math.min(displayScale, paintConfig.maxWidth / cssW)
    el.width = Math.round(cssW * scale)
    el.height = Math.round(cssH * scale)
    // Brush sizes are in on-screen px; convert to canvas px.
    const toCanvas = el.width / shownW
    const finish = () => {
      if (cancelled) return
      still.current = { repaint: () => paintAt(1) }
      done.current?.()
    }
    const paintAt = (share: number) => {
      const s = live.current
      painter?.paint({ ...s, radius: s.radius * share * toCanvas })
    }

    const image = new Image()
    image.decoding = 'async'
    image.src = src
    image
      .decode()
      .then(() => {
        if (cancelled) return
        try {
          painter = createPainter(el, image, { w: cssW, h: cssH })
        } catch (error) {
          console.warn('The painting effect could not start:', error)
          return finish()
        }
        if (!painter) return finish()
        if (reduced) {
          paintAt(1)
          setOpacity(1)
          return finish()
        }
        timer = window.setTimeout(() => {
          const start = performance.now()
          const tick = (now: number) => {
            if (cancelled) return
            const elapsed = now - start
            const t = Math.min(1, elapsed / timing.durationMs)
            // The brush widens from fine to full; the painting fades in over the photo meanwhile.
            paintAt(timing.startShare + (1 - timing.startShare) * easeInOut(t))
            setOpacity(Math.min(1, elapsed / timing.fadeMs))
            if (t < 1) frame = requestAnimationFrame(tick)
            else finish()
          }
          frame = requestAnimationFrame(tick)
        }, delayMs)
      })
      .catch(finish)

    return () => {
      cancelled = true
      still.current = null
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      painter?.dispose()
      setOpacity(0)
    }
    // Live settings are read through a ref; only these restart the painting.
  }, [src, reduced, delayMs, displayScale, replay, timing.durationMs, timing.startShare, timing.fadeMs])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity }}
    />
  )
}
