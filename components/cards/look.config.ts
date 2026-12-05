import type { ArtKind } from '@/lib/contracts/artwork'
import type { ArtStyle, SpreadLayout } from './cards.config'

// How a card takes its look from the pieces picked for it. These are all the rules: retune freely.
// `followPicks` in cards.config.ts switches the whole thing off, and every card then uses the keeper.
export const lookConfig = {
  // Whether the pieces decide how the cards are arranged once dealt (and their exact spots). Off: every
  // card uses the saved keeper's arrangement (cards.config.ts / configs/keeper.json).
  followLayout: false,
  // Whether the note's paper takes the colour of the pieces. Off: it keeps the envelope's paper colour.
  tintNote: false,
  // The frame each piece's card gets, by what the piece is.
  frames: {
    painting: 'label',
    sculpture: 'label',
    object: 'label',
    textile: 'label',
    paper: 'print',
    photograph: 'polaroid',
  } satisfies Record<ArtKind, ArtStyle>,
  // How the cards lie once they are dealt.
  layouts: {
    single: 'cascade', // one piece: the note beside it
    alike: 'salon', // every piece the same type of art: hung like a gallery wall
    mixed: 'scatter', // different types of art: scattered like finds on a table
  } satisfies Record<'single' | 'alike' | 'mixed', SpreadLayout>,
  // How strongly the paper takes the colour of the pieces (the paper's chroma). The envelope's own
  // paper is 0.02; higher is more colour.
  noteTint: 0.045,
  pieceTint: 0.028,
  // A palette colour greyer than this has no hue worth following: the paper and the seal keep their own.
  minChroma: 0.03,
  // The older a piece, the more worn its card: softer corners, a rougher edge, slightly darker paper.
  // `before` is compared with the piece's earliest year; 0 is crisp, 1 is the most worn.
  wear: [
    { before: 1500, wear: 1 },
    { before: 1850, wear: 0.5 },
  ],
}
