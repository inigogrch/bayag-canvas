import { animate, type AnimationPlaybackControlsWithThen, type MotionValue, type ValueAnimationTransition } from 'motion/react'
import { useRef } from 'react'

export const EASE_OUT = [0.22, 1, 0.36, 1] as const
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const

/**
 * Each call to the returned function starts a new sequence: it stops whatever was running, and
 * `alive()` turns false for the old one so it bails out at its next await.
 */
export function useRunner() {
  const run = useRef(0)
  const live = useRef<AnimationPlaybackControlsWithThen[]>([])
  return () => {
    run.current += 1
    const id = run.current
    live.current.forEach((c) => c.stop())
    live.current = []
    const alive = () => run.current === id
    const go = (mv: MotionValue<number>, to: number | number[], opts: ValueAnimationTransition<number>) => {
      const c = animate(mv, to as number, opts)
      live.current.push(c)
      return c
    }
    return { alive, go }
  }
}
