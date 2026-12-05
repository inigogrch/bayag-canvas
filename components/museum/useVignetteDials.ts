'use client'

import { useDialKitController, type DialConfig, type ResolvedValues } from 'dialkit'
import { museumConfig, type Vignette } from './museum.config'

const d = museumConfig.vignette

const dials = {
  on: d.on,
  fade: {
    sides: [d.sides, 0, 400, 1],
    topBottom: [d.topBottom, 0, 400, 1],
    edge: [d.edge, 0, 1, 0.01],
    curve: [d.curve, 0, 1, 0.01],
  },
  corners: {
    darkness: [d.corners, 0, 1, 0.01],
    reach: [d.cornerReach, 0, 100, 1],
  },
  copy: { type: 'action', label: 'Copy values' },
} satisfies DialConfig

function toVignette(v: ResolvedValues<typeof dials>): Vignette {
  return {
    on: v.on,
    sides: v.fade.sides,
    topBottom: v.fade.topBottom,
    edge: v.fade.edge,
    curve: v.fade.curve,
    corners: v.corners.darkness,
    cornerReach: v.corners.reach,
  }
}

// Live dials for the wall's edge fade. The panel only shows in development (DialRoot's default);
// in production these resolve to the values in museum.config.ts. When a setting feels right,
// press "Copy values" and paste them into museumConfig.vignette.
export function useVignetteDials(): Vignette {
  const controller = useDialKitController('Wall edges', dials, {
    persist: { key: 'museum-card:vignette-dials' },
    onAction: (action) => {
      if (action !== 'copy') return
      const text = JSON.stringify(toVignette(controller.getValues()), null, 2)
      console.info(`museumConfig.vignette = ${text}`)
      void navigator.clipboard?.writeText(text).catch(() => {})
    },
  })
  return toVignette(controller.values)
}
