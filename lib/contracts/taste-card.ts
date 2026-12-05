import { z } from 'zod'
import { artworkSchema, hexColorSchema, type Artwork } from './artwork'

export interface PaletteColor { hex: string; fromPieceId: string }
export interface Palette { ground: PaletteColor; ink: PaletteColor; primary: PaletteColor; accent: PaletteColor; support: PaletteColor[] } // support: 0 to 3
export interface CardFacts { earliestYear: number | null; latestYear: number | null; artists: string[]; cultures: string[]; mediums: string[]; departments: string[] }
export interface FontPairing { id: string; headingId: string; bodyId: string }
export interface Reading { name: string; text: string; traits: string[] }
export interface TasteCard {
  id: string                 // derived from the piece ids in order
  pieces: Artwork[]          // 1 to 5, in pick order
  palette: Palette
  facts: CardFacts
  fonts: FontPairing         // the default pairing until a reading chooses one
  reading: Reading | null
  from: string | null
  to: string | null
  message: string | null    // the sender's own lines
}

export const paletteColorSchema: z.ZodType<PaletteColor> = z.object({
  hex: hexColorSchema,
  fromPieceId: z.string().min(1),
})

export const paletteSchema: z.ZodType<Palette> = z.object({
  ground: paletteColorSchema,
  ink: paletteColorSchema,
  primary: paletteColorSchema,
  accent: paletteColorSchema,
  support: z.array(paletteColorSchema).max(3),
})

export const cardFactsSchema: z.ZodType<CardFacts> = z.object({
  earliestYear: z.number().int().nullable(),
  latestYear: z.number().int().nullable(),
  artists: z.array(z.string()),
  cultures: z.array(z.string()),
  mediums: z.array(z.string()),
  departments: z.array(z.string()),
})

export const fontPairingSchema: z.ZodType<FontPairing> = z.object({
  id: z.string().min(1),
  headingId: z.string().min(1),
  bodyId: z.string().min(1),
})

export const readingSchema: z.ZodType<Reading> = z.object({
  name: z.string().min(1),
  text: z.string().min(1),
  traits: z.array(z.string().min(1)),
})

export const tasteCardSchema: z.ZodType<TasteCard> = z.object({
  id: z.string().min(1),
  pieces: z.array(artworkSchema).min(1).max(5),
  palette: paletteSchema,
  facts: cardFactsSchema,
  fonts: fontPairingSchema,
  reading: readingSchema.nullable(),
  from: z.string().nullable(),
  to: z.string().nullable(),
  message: z.string().nullable(),
})
