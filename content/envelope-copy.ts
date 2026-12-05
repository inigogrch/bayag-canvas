// Words printed on the envelope. Reword freely.

import type { ArtSource } from '@/lib/contracts/artwork'

const numberWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five']

/** Where the card's pieces came from: the left flap's words and the seal's. */
const collections = {
  met: { about: 'the public-domain collection of a museum on Fifth Avenue', seal: 'PUBLIC DOMAIN · FIFTH AVENUE' },
  moma: { about: 'the early modern collection of a museum on 53rd Street', seal: 'EARLY MODERN · 53RD STREET' },
  both: { about: 'the collections of two museums in New York', seal: 'TWO MUSEUMS · NEW YORK CITY' },
}

function collection(sources: readonly ArtSource[]) {
  const moma = sources.includes('moma')
  const other = sources.some((s) => s !== 'moma')
  return moma && other ? collections.both : moma ? collections.moma : collections.met
}

export const envelopeCopy = {
  /** What a screen reader hears on the closed envelope. */
  openLabel: (to: string | null) => (to ? `Open the envelope for ${to}` : 'Open the envelope'),
  /** Inside the top flap. */
  forLine: (to: string | null) => (to ? `For ${to}` : 'For you'),
  kicker: 'A CARD FROM THE COLLECTION',
  /** Inside the bottom flap; nothing is printed when the sender left no name. */
  fromLine: (from: string | null) => (from ? `from ${from}` : null),
  /** Inside the left flap. */
  about: (count: number, to: string | null, sources: readonly ArtSource[]) =>
    `${numberWords[count] ?? count} ${count === 1 ? 'work' : 'works'}, chosen from ${collection(sources).about}, and put together as a card for ${to ?? 'one person'}.`,
  /** Inside the right flap, above the titles. */
  worksHeading: 'SELECTED WORKS',
  untitled: 'Untitled',
  /** Around the seal. */
  sealRing: (sources: readonly ArtSource[]) => `THE MUSEUM CARD · ${collection(sources).seal} ·`,
} as const
