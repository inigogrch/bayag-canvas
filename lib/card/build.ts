import type { Artwork } from '@/lib/contracts/artwork'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { flowConfig } from '@/components/flow/flow.config'
import { DEFAULT_PAIRING_ID, getFontPairing } from './fonts'
import { buildFacts } from './facts'
import { buildPalette } from './palette'

// What the sender typed. Any of it may be missing.
export interface CardNames {
  from?: string | null
  to?: string | null
  message?: string | null
}

// A card's id, derived from its piece ids in pick order.
export function cardId(pieceIds: readonly string[]): string {
  return `card-${pieceIds.join('-')}`
}

// Trimmed and capped at `max` UTF-16 units (what a text input's maxLength counts), without leaving
// half of a character behind. Blank becomes null.
function cleanText(value: string | null | undefined, max: number): string | null {
  let text = (value ?? '').trim()
  if (text.length > max) {
    text = text.slice(0, max)
    const last = text.charCodeAt(text.length - 1)
    if (last >= 0xd800 && last <= 0xdbff) text = text.slice(0, -1)
    text = text.trimEnd()
  }
  return text === '' ? null : text
}

// A card from one to five chosen pieces, in pick order: palette and facts from the pieces themselves,
// the default font pairing, and no reading yet. Pure: nothing is fetched and no pixels are read.
export function buildCard(pieces: readonly Artwork[], names: CardNames = {}): TasteCard {
  if (pieces.length < 1 || pieces.length > 5) throw new Error(`A card holds one to five pieces, not ${pieces.length}`)
  return {
    id: cardId(pieces.map((p) => p.id)),
    pieces: [...pieces],
    palette: buildPalette(pieces, flowConfig.cardGround),
    facts: buildFacts(pieces),
    fonts: getFontPairing(DEFAULT_PAIRING_ID),
    reading: null,
    from: cleanText(names.from, flowConfig.nameMaxLength),
    to: cleanText(names.to, flowConfig.nameMaxLength),
    message: cleanText(names.message, flowConfig.messageMaxLength),
  }
}
