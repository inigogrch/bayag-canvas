import type { Catalog } from '@/lib/art/catalog'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { buildCard } from './build'
import { getFontPairing } from './fonts'
import { CardLinkError, decodeCardPayload, type CardPayload } from './link'

export type OpenedCard = { ok: true; card: TasteCard } | { ok: false; message: string }

function missingMessage(missing: number, total: number): string {
  const ending = 'no longer in the museum, so the card cannot be opened.'
  if (total === 1) return `The piece on this card is ${ending}`
  if (missing === total) return `The ${total} pieces on this card are ${ending}`
  return `${missing} of the ${total} pieces on this card ${missing === 1 ? 'is' : 'are'} ${ending}`
}

// Rebuilds the card a link was made from: the pieces come from the catalog (so palette and facts are
// rebuilt from them), and the reading, font pairing, names and lines come from the link.
export function openCardLink(payload: string, catalog: Catalog): OpenedCard {
  let link: CardPayload
  try {
    link = decodeCardPayload(payload)
  } catch (error) {
    if (error instanceof CardLinkError) return { ok: false, message: error.message }
    throw error
  }
  // The app never puts a piece on a card twice, so a link that does was made or changed by hand.
  if (new Set(link.pieces).size !== link.pieces.length) return { ok: false, message: new CardLinkError().message }

  const pieces = catalog.byIds(link.pieces)
  if (pieces.length < link.pieces.length) {
    return { ok: false, message: missingMessage(link.pieces.length - pieces.length, link.pieces.length) }
  }

  const card = buildCard(pieces, { from: link.from, to: link.to, message: link.message })
  return { ok: true, card: { ...card, reading: link.reading, fonts: getFontPairing(link.fontPairingId) } }
}
