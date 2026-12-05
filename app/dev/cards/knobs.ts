import type { ArtStyle, CardsConfig, EnvelopeAfter, SpreadLayout } from '@/components/cards/cards.config'

type NumberKey = { [K in keyof CardsConfig]: CardsConfig[K] extends number ? K : never }[keyof CardsConfig]

export interface Knob { key: NumberKey; label: string; min: number; max: number; step: number; note?: string }

export const knobGroups: { title: string; knobs: Knob[] }[] = [
  {
    title: 'Layout',
    knobs: [
      { key: 'spread', label: 'Spread', min: 0.6, max: 1.8, step: 0.01 },
      { key: 'maxOverlap', label: 'Most a card is covered', min: 0, max: 0.45, step: 0.01, note: 'Not the wall' },
      { key: 'tilt', label: 'Tilt (°)', min: 0, max: 14, step: 0.5 },
      { key: 'fanAngle', label: 'Fan width (°)', min: 20, max: 120, step: 1, note: 'Fan' },
      { key: 'cascadeAngle', label: 'Cascade direction (°)', min: -60, max: 80, step: 1, note: 'Cascade' },
      { key: 'cardWidth', label: 'Piece card width', min: 160, max: 260, step: 1 },
      { key: 'envelopeScale', label: 'Envelope size after', min: 0.45, max: 1, step: 0.01, note: 'Shrink, slide' },
      { key: 'envelopeDim', label: 'Envelope visibility after', min: 0.1, max: 1, step: 0.01, note: 'Stay, shrink' },
    ],
  },
  {
    title: 'Cards',
    knobs: [
      { key: 'border', label: 'Border', min: 6, max: 28, step: 0.5 },
      { key: 'paperTone', label: 'Paper lightness', min: 0.82, max: 0.96, step: 0.005 },
      { key: 'slipOpacity', label: 'Slip cloudiness', min: 0.2, max: 0.85, step: 0.01 },
      { key: 'shadow', label: 'Shadow', min: 0, max: 1.5, step: 0.01 },
    ],
  },
  {
    title: 'Motion',
    knobs: [
      { key: 'dealDelay', label: 'Wait after flaps (s)', min: 0, max: 1, step: 0.01 },
      { key: 'dealStagger', label: 'Gap between cards (s)', min: 0.03, max: 0.45, step: 0.01 },
      { key: 'dealDuration', label: 'Speed (s)', min: 0.35, max: 1.8, step: 0.05 },
      { key: 'bounce', label: 'Springiness', min: 0, max: 0.5, step: 0.01 },
    ],
  },
]

export const layouts: { value: SpreadLayout; label: string }[] = [
  { value: 'scatter', label: 'Flat-lay' },
  { value: 'fan', label: 'Fan' },
  { value: 'cascade', label: 'Cascade' },
  { value: 'salon', label: 'Salon wall' },
]
export const artStyles: { value: ArtStyle; label: string }[] = [
  { value: 'print', label: 'Print' },
  { value: 'polaroid', label: 'Polaroid' },
  { value: 'label', label: 'Museum label' },
]
export const envelopeAfters: { value: EnvelopeAfter; label: string }[] = [
  { value: 'stay', label: 'Stays' },
  { value: 'shrink', label: 'Shrinks' },
  { value: 'slide', label: 'Slides away' },
]
