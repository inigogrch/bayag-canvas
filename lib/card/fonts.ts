import type { FontPairing } from '@/lib/contracts/taste-card'

export const FONT_IDS = [
  'shippori-mincho',
  'ibm-plex-sans',
  'zen-old-mincho',
  'noto-sans',
  'newsreader',
  'source-sans-3',
  'fraunces',
  'atkinson-hyperlegible',
  'instrument-serif',
  'geist',
  'playfair-display',
  'cormorant-garamond',
  'karla',
  'libre-baskerville',
  'libre-franklin',
] as const

export type FontId = (typeof FONT_IDS)[number]

// The CSS font-family value for each font id: the variable styles/fonts.ts loads that family under
// (set on <html> by app/layout.tsx). A plain module, no next/font import, so it loads anywhere.
export const fontFamily: Record<FontId, string> = {
  'shippori-mincho': 'var(--font-shippori-mincho)',
  'ibm-plex-sans': 'var(--font-ibm-plex-sans)',
  'zen-old-mincho': 'var(--font-zen-old-mincho)',
  'noto-sans': 'var(--font-noto-sans)',
  newsreader: 'var(--font-newsreader)',
  'source-sans-3': 'var(--font-source-sans-3)',
  fraunces: 'var(--font-fraunces)',
  'atkinson-hyperlegible': 'var(--font-atkinson-hyperlegible)',
  'instrument-serif': 'var(--font-instrument-serif)',
  geist: 'var(--font-geist)',
  'playfair-display': 'var(--font-playfair-display)',
  'cormorant-garamond': 'var(--font-cormorant-garamond)',
  karla: 'var(--font-karla)',
  'libre-baskerville': 'var(--font-libre-baskerville)',
  'libre-franklin': 'var(--font-libre-franklin)',
}

// The eight curated heading + body pairings, in order. A reading picks one by id.
export const fontPairings: readonly FontPairing[] = [
  { id: 'pairing-1', headingId: 'shippori-mincho', bodyId: 'ibm-plex-sans' },
  { id: 'pairing-2', headingId: 'zen-old-mincho', bodyId: 'noto-sans' },
  { id: 'pairing-3', headingId: 'newsreader', bodyId: 'source-sans-3' },
  { id: 'pairing-4', headingId: 'fraunces', bodyId: 'atkinson-hyperlegible' },
  { id: 'pairing-5', headingId: 'instrument-serif', bodyId: 'geist' },
  { id: 'pairing-6', headingId: 'playfair-display', bodyId: 'source-sans-3' },
  { id: 'pairing-7', headingId: 'cormorant-garamond', bodyId: 'karla' },
  { id: 'pairing-8', headingId: 'libre-baskerville', bodyId: 'libre-franklin' },
]

export const DEFAULT_PAIRING_ID = 'pairing-3'

export function isFontId(id: string): id is FontId {
  return (FONT_IDS as readonly string[]).includes(id)
}

export function getFontPairing(id: string): FontPairing {
  const pairing = fontPairings.find((p) => p.id === id)
  if (!pairing) throw new Error(`Unknown font pairing "${id}"`)
  return pairing
}
