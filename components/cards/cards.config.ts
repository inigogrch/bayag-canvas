import saved from './configs/keeper.json'

export type SpreadLayout = 'scatter' | 'fan' | 'cascade' | 'salon'
export type ArtStyle = 'print' | 'polaroid' | 'label'
export type EnvelopeAfter = 'stay' | 'shrink' | 'slide'

/** Everything that decides how the cards look and spread. The lab at /dev/cards writes these. */
export interface CardsConfig {
  seed: number
  layout: SpreadLayout
  artStyle: ArtStyle
  envelopeAfter: EnvelopeAfter
  // Layout
  spread: number
  maxOverlap: number
  tilt: number
  fanAngle: number
  cascadeAngle: number
  cardWidth: number
  envelopeScale: number
  /** How visible the envelope stays behind the cards once they are out (1 = fully). */
  envelopeDim: number
  // Cards
  border: number
  paperTone: number
  slipOpacity: number
  paperclip: boolean
  shadow: number
  // Motion
  dealDelay: number
  dealStagger: number
  dealDuration: number
  bounce: number
}

export const defaultCardsConfig: CardsConfig = {
  seed: 1870,
  layout: 'scatter',
  artStyle: 'print',
  envelopeAfter: 'shrink',
  spread: 1,
  maxOverlap: 0.22,
  tilt: 6,
  fanAngle: 60,
  cascadeAngle: 32,
  cardWidth: 210,
  envelopeScale: 0.72,
  envelopeDim: 0.4,
  border: 12,
  paperTone: 0.91,
  slipOpacity: 0.55,
  paperclip: true,
  shadow: 0.6,
  dealDelay: 0.15,
  dealStagger: 0.14,
  dealDuration: 0.9,
  bounce: 0.18,
}

/** The saved keeper, filled out with defaults for anything it does not set. */
export const cardsConfig: CardsConfig = { ...defaultCardsConfig, ...(saved as Partial<CardsConfig>) }
