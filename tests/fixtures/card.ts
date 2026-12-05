import type { TasteCard } from '@/lib/contracts/taste-card'
import { sampleArtwork } from './artworks'

// A complete card over the first three sample pieces: palette, facts, reading, names and the sender's lines.
// Primary, accent and support are exact piece colours; ground and ink keep the hue of one.
export function sampleCard(overrides: Partial<TasteCard> = {}): TasteCard {
  const pieces = [sampleArtwork(1), sampleArtwork(2), sampleArtwork(3)]
  return {
    id: 'card-met-1-met-2-met-3',
    pieces,
    palette: {
      ground: { hex: '#0E1520', fromPieceId: 'met-1' },
      ink: { hex: '#EEF4F6', fromPieceId: 'met-1' },
      primary: { hex: '#C8B27A', fromPieceId: 'met-2' },
      accent: { hex: '#4F6D7A', fromPieceId: 'met-1' },
      support: [
        { hex: '#6B8F71', fromPieceId: 'met-3' },
        { hex: '#8C5A2B', fromPieceId: 'met-2' },
      ],
    },
    facts: {
      earliestYear: 1720,
      latestYear: 1880,
      artists: ['Ines Calder', 'Tomas Wrenfield'],
      cultures: ['French', 'Japan'],
      mediums: ['Oil on canvas', 'Gilt bronze, lacquer', 'Woodblock print; ink and color on paper'],
      departments: ['European Paintings', 'European Sculpture and Decorative Arts', 'Asian Art'],
    },
    fonts: { id: 'pairing-4', headingId: 'fraunces', bodyId: 'atkinson-hyperlegible' },
    reading: {
      name: 'Cool water, warm gold',
      text:
        'These pieces keep returning to the same trade: a cold blue-green ground and one warm thing that catches the light. ' +
        'A harbour at dawn, a gilt box, a pine branch under snow. This selection likes quiet edges, small bright accents ' +
        'and a lot of room to breathe around them.',
      traits: ['cool', 'gilded', 'quiet', 'spacious'],
    },
    from: 'Ana',
    to: 'Sam',
    message: 'Saw these and thought of our walk by the water.',
    ...overrides,
  }
}

// The same card before its reading has arrived (or after it failed), with the default font pairing.
export function sampleCardWithoutReading(overrides: Partial<TasteCard> = {}): TasteCard {
  return sampleCard({
    fonts: { id: 'pairing-3', headingId: 'newsreader', bodyId: 'source-sans-3' },
    reading: null,
    ...overrides,
  })
}
