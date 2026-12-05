// Words printed on the cards that come out of the envelope. Reword freely.
import { formatYearSpan } from '@/lib/card/years'

const numberWords = ['No', 'One', 'Two', 'Three', 'Four', 'Five']

export const cardCopy = {
  kicker: 'A CARD FROM THE COLLECTION',
  fields: { for: 'FOR', from: 'FROM', works: 'WORKS', period: 'PERIOD' },
  /** Shown in a field when the sender left it empty. */
  blank: '—',
  works: (count: number) => `${numberWords[count] ?? count} ${count === 1 ? 'piece' : 'pieces'}`,
  /** Years before the common era read as BCE, never as a negative number. */
  period: (from: number | null, to: number | null) => formatYearSpan(from, to) ?? '—',
  untitled: 'Untitled',
  artistUnknown: 'Artist unknown',
  /** Headline when the note could not be written; the real error is printed under it. */
  noteMissingName: 'Your card',
  /** What a screen reader hears on each card; focusing a card brings it to the front. */
  noteLabel: 'The note',
  artLabel: (title: string, artist: string) => `${title}, ${artist}`,
  signOff: (from: string | null) => (from ? `— ${from}` : null),
} as const
