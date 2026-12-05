import { toOklch } from '@/lib/card/color'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { envelopeConfig } from '@/components/envelope/envelope.config'
import type { ArtStyle, SpreadLayout } from './cards.config'
import { lookConfig } from './look.config'

/** What one card's own pieces decide about how it looks. The rules are in look.config.ts. */
export interface CardLook {
  /** Paper grain, edges and where the cards land: different for every selection, the same every time for one. */
  seed: number
  layout: SpreadLayout
  /** The hue the paper leans toward, in degrees: the palette's primary colour. */
  paperHue: number
  /** How much colour the note's paper and the piece cards' paper carry. */
  noteChroma: number
  pieceChroma: number
  /** The hue of the seal's ink, in degrees: the palette's accent colour. */
  inkHue: number
  /** Each piece's frame, by piece id. */
  frames: Record<string, ArtStyle>
  /** How worn each piece's card is, 0 to 1, by piece id. */
  wear: Record<string, number>
}

// A steady number from a piece list (FNV-1a), so one selection always draws the same card.
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0) % 1_000_000
}

function wearOf(year: number | null): number {
  if (year === null) return 0
  return lookConfig.wear.find((step) => year < step.before)?.wear ?? 0
}

export function cardLook(card: TasteCard): CardLook {
  const kinds = new Set(card.pieces.map((piece) => piece.kind))
  const layout = card.pieces.length <= 1 ? lookConfig.layouts.single : kinds.size === 1 ? lookConfig.layouts.alike : lookConfig.layouts.mixed

  const primary = toOklch(card.palette.primary.hex)
  const accent = toOklch(card.palette.accent.hex)
  const coloured = primary.c >= lookConfig.minChroma

  return {
    seed: hash(card.pieces.map((piece) => piece.id).join(',')),
    layout,
    paperHue: coloured ? Math.round(primary.h) : envelopeConfig.paperHue,
    noteChroma: coloured ? lookConfig.noteTint : envelopeConfig.paperChroma,
    pieceChroma: coloured ? lookConfig.pieceTint : envelopeConfig.paperChroma,
    inkHue: accent.c >= lookConfig.minChroma ? Math.round(accent.h) : envelopeConfig.inkHue,
    frames: Object.fromEntries(card.pieces.map((piece) => [piece.id, lookConfig.frames[piece.kind]])),
    wear: Object.fromEntries(card.pieces.map((piece) => [piece.id, wearOf(piece.dateStart)])),
  }
}
