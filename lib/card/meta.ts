import { copy } from '@/content/copy'
import { CardLinkError, decodeCardPayload, type CardPayload } from './link'

export interface CardLinkMeta {
  title: string
  description: string
}

// The note's first sentence, or the whole note when it has no sentence break.
function firstSentence(text: string): string {
  return (text.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? text).trim()
}

// What a pasted card link is called, read from the link alone: the note's name and who the card is for.
// A link that cannot be read keeps the fixed title; the page itself says why it cannot open.
export function cardLinkMeta(payload: string): CardLinkMeta {
  let card: CardPayload
  try {
    card = decodeCardPayload(payload)
  } catch (error) {
    if (error instanceof CardLinkError) return { title: copy.sharedCard.linkTitle, description: copy.sharedCard.linkDescription }
    throw error
  }
  return {
    title: copy.sharedCard.linkTitleFor(card.reading?.name ?? copy.sharedCard.linkTitle, card.to),
    description: card.reading ? firstSentence(card.reading.text) : copy.sharedCard.linkDescription,
  }
}
