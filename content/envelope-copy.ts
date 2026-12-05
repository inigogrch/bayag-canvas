// Words printed on the envelope. Reword freely.

const numberWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five']

export const envelopeCopy = {
  /** What a screen reader hears on the closed envelope. */
  openLabel: (to: string | null) => (to ? `Open the envelope for ${to}` : 'Open the envelope'),
  /** Inside the top flap. */
  forLine: (to: string | null) => (to ? `For ${to}` : 'For you'),
  kicker: 'A CARD FROM THE COLLECTION',
  /** Inside the bottom flap; nothing is printed when the sender left no name. */
  fromLine: (from: string | null) => (from ? `from ${from}` : null),
  /** Inside the left flap. */
  about: (count: number, to: string | null) =>
    `${numberWords[count] ?? count} ${count === 1 ? 'work' : 'works'}, chosen from the public-domain collection of a museum on Fifth Avenue, and put together as a card for ${to ?? 'one person'}.`,
  /** Inside the right flap, above the titles. */
  worksHeading: 'SELECTED WORKS',
  untitled: 'Untitled',
  /** Around the seal. */
  sealRing: 'THE MUSEUM CARD · PUBLIC DOMAIN · FIFTH AVENUE ·',
} as const
