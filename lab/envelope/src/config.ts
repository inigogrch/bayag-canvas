export type Mode = 'catalog' | 'sleeve' | 'folio'
export type StampKind = 'seal' | 'postage'

export interface EnvelopeConfig {
  mode: Mode
  stampKind: StampKind
  seed: number
  // Paper
  paperHue: number
  paperChroma: number
  paperLightness: number
  grain: number
  fibers: number
  cockle: number
  edgeWear: number
  cornerRadius: number
  translucency: number
  wearCreases: number
  // Folds and light
  crease: number
  lightAngle: number
  shadowSoft: number
  // Stamp
  stampSize: number
  stampRotation: number
  stampX: number
  stampY: number
  inkAmount: number
  inkSpread: number
  inkBreakup: number
  inkHue: number
  postmark: boolean
  // Opening
  duration: number
  stagger: number
  bounce: number
  cardRise: number
}

export const defaults: EnvelopeConfig = {
  mode: 'catalog',
  stampKind: 'seal',
  seed: 1870,
  paperHue: 100,
  paperChroma: 0.02,
  paperLightness: 0.76,
  grain: 0.35,
  fibers: 0.4,
  cockle: 0.45,
  edgeWear: 0.35,
  cornerRadius: 6,
  translucency: 0.45,
  wearCreases: 2,
  crease: 0.55,
  lightAngle: 235,
  shadowSoft: 0.5,
  stampSize: 150,
  stampRotation: -6,
  stampX: 0,
  stampY: 0,
  inkAmount: 0.85,
  inkSpread: 0.4,
  inkBreakup: 0.35,
  inkHue: 28,
  postmark: true,
  duration: 0.9,
  stagger: 0.12,
  bounce: 0.15,
  cardRise: 0.6,
}

export type NumberKey = {
  [K in keyof EnvelopeConfig]: EnvelopeConfig[K] extends number ? K : never
}[keyof EnvelopeConfig]

export interface Knob {
  key: NumberKey
  label: string
  min: number
  max: number
  step: number
  note?: string
}

export const knobGroups: { title: string; knobs: Knob[] }[] = [
  {
    title: 'Paper',
    knobs: [
      { key: 'paperHue', label: 'Tone', min: 40, max: 140, step: 1 },
      { key: 'paperChroma', label: 'Warmth', min: 0, max: 0.06, step: 0.002 },
      { key: 'paperLightness', label: 'Lightness', min: 0.62, max: 0.94, step: 0.005 },
      { key: 'grain', label: 'Grain', min: 0, max: 0.8, step: 0.01 },
      { key: 'fibers', label: 'Fibres', min: 0, max: 1, step: 0.01 },
      { key: 'cockle', label: 'Wrinkling', min: 0, max: 1, step: 0.01 },
      { key: 'edgeWear', label: 'Edge wear', min: 0, max: 1, step: 0.01 },
      { key: 'cornerRadius', label: 'Corner softness', min: 0, max: 20, step: 0.5 },
      { key: 'wearCreases', label: 'Stray creases', min: 0, max: 5, step: 1 },
      { key: 'translucency', label: 'See-through', min: 0.1, max: 0.8, step: 0.01, note: 'Sleeve only' },
    ],
  },
  {
    title: 'Folds and light',
    knobs: [
      { key: 'crease', label: 'Crease depth', min: 0, max: 1, step: 0.01 },
      { key: 'lightAngle', label: 'Light angle', min: 0, max: 360, step: 1 },
      { key: 'shadowSoft', label: 'Shadow softness', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    title: 'Stamp',
    knobs: [
      { key: 'stampSize', label: 'Size', min: 90, max: 210, step: 1 },
      { key: 'stampRotation', label: 'Tilt', min: -25, max: 25, step: 0.5 },
      { key: 'stampX', label: 'Nudge across', min: -0.2, max: 0.2, step: 0.005 },
      { key: 'stampY', label: 'Nudge down', min: -0.12, max: 0.12, step: 0.005 },
      { key: 'inkAmount', label: 'Ink amount', min: 0.3, max: 1, step: 0.01 },
      { key: 'inkSpread', label: 'Ink spread', min: 0, max: 1, step: 0.01 },
      { key: 'inkBreakup', label: 'Broken print', min: 0, max: 1, step: 0.01 },
      { key: 'inkHue', label: 'Ink colour', min: 0, max: 360, step: 1 },
    ],
  },
  {
    title: 'Opening',
    knobs: [
      { key: 'duration', label: 'Speed (s)', min: 0.3, max: 2, step: 0.05 },
      { key: 'stagger', label: 'Gap between steps (s)', min: 0, max: 0.5, step: 0.01 },
      { key: 'bounce', label: 'Springiness', min: 0, max: 0.5, step: 0.01 },
      { key: 'cardRise', label: 'Card rise', min: 0.2, max: 0.9, step: 0.01 },
    ],
  },
]

export const modeLabels: Record<Mode, string> = {
  catalog: 'Catalog',
  sleeve: 'Glassine sleeve',
  folio: 'Four-flap folder',
}

/** Light direction as a unit vector pointing toward the light, in screen space (y down). */
export function lightVec(cfg: EnvelopeConfig): [number, number] {
  const a = (cfg.lightAngle * Math.PI) / 180
  return [Math.cos(a), Math.sin(a)]
}

export function paperColor(cfg: EnvelopeConfig, dl = 0, chromaScale = 1) {
  const l = Math.min(0.97, Math.max(0.3, cfg.paperLightness + dl))
  return `oklch(${l.toFixed(3)} ${(cfg.paperChroma * chromaScale).toFixed(4)} ${cfg.paperHue})`
}

export function inkColor(cfg: EnvelopeConfig) {
  return `oklch(0.52 0.15 ${cfg.inkHue})`
}

export const printInk = 'oklch(0.3 0.012 80)'
export const postmarkInk = 'oklch(0.27 0.012 270)'
