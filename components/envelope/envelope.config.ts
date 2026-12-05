// The envelope, as saved from the lab (lab/envelope/configs/folio-seal-9023.json).
// Every imperfection comes from `seed`, so the same values always draw the same envelope.
// Re-tune in the lab, save, and paste the new values here.
export const envelopeConfig = {
  seed: 9023,
  paperHue: 97,
  paperChroma: 0.02,
  paperLightness: 0.76,
  grain: 0.7,
  fibers: 0.34,
  cockle: 0.82,
  edgeWear: 0,
  cornerRadius: 0,
  wearCreases: 1,
  crease: 0.55,
  lightAngle: 123,
  shadowSoft: 0.67,
  stampSize: 90,
  stampRotation: -6,
  stampX: 0,
  stampY: 0,
  inkAmount: 1,
  inkSpread: 0.4,
  inkBreakup: 0.15,
  inkHue: 28,
  duration: 1,
  stagger: 0.02,
  bounce: 0.28,
} as const

export type EnvelopeConfig = { -readonly [K in keyof typeof envelopeConfig]: number }

/** The lab drew a 240 px wide card; the app's card slot is larger, and everything scales with it. */
export const LAB_CARD_WIDTH = 240

export function lightVec(cfg: EnvelopeConfig): [number, number] {
  const a = (cfg.lightAngle * Math.PI) / 180
  // Rounded so the server and the browser compute identical numbers (no hydration mismatch).
  const r = (n: number) => Math.round(n * 1000) / 1000
  return [r(Math.cos(a)), r(Math.sin(a))]
}

export function paperColor(cfg: EnvelopeConfig, dl = 0, chromaScale = 1) {
  const l = Math.min(0.97, Math.max(0.3, cfg.paperLightness + dl))
  return `oklch(${l.toFixed(3)} ${(cfg.paperChroma * chromaScale).toFixed(4)} ${cfg.paperHue})`
}

export const inkColor = (cfg: EnvelopeConfig) => `oklch(0.52 0.15 ${cfg.inkHue})`
export const printInk = 'oklch(0.3 0.012 80)'
/** Headings and names printed on the envelope and cards. */
export const SERIF = "var(--font-geist-serif), 'Times New Roman', serif"
/** Everything else printed on them: labels, captions, small print. */
export const SANS = 'var(--font-geist), system-ui, sans-serif'
