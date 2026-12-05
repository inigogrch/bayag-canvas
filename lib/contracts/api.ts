import { z } from 'zod'
import { artworkSchema, type Artwork } from './artwork'
import { fontPairingSchema, readingSchema, type FontPairing, type Reading } from './taste-card'

export interface ArtworkPage { items: Artwork[]; page: number; size: number; pageCount: number; total: number }
export interface ApiError { error: { message: string } }
export interface CardRequest { pieces: string[]; from?: string; to?: string; message?: string }
export interface ReadingRequest { pieces: string[] }                       // artwork ids, 1 to 5
export interface ReadingResponse { reading: Reading; fonts: FontPairing }

export const artworkPageSchema: z.ZodType<ArtworkPage> = z.object({
  items: z.array(artworkSchema),
  page: z.number().int().nonnegative(),
  size: z.number().int().positive(),
  pageCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const apiErrorSchema: z.ZodType<ApiError> = z.object({
  error: z.object({ message: z.string() }),
})

// One to five distinct artwork ids, in pick order. The messages are shown to people.
const pieceIdsSchema = z
  .array(z.string().min(1, 'A chosen piece is missing its id. Pick your pieces again.'), {
    error: 'Pick at least one piece for the card.',
  })
  .min(1, 'Pick at least one piece for the card.')
  .max(5, 'A card holds at most five pieces. Remove one and try again.')
  .refine((ids) => new Set(ids).size === ids.length, 'Each piece can be on the card only once.')

// Names and lines are checked for shape here; the route trims and caps them.
export const cardRequestSchema: z.ZodType<CardRequest> = z.object({
  pieces: pieceIdsSchema,
  from: z.string().optional(),
  to: z.string().optional(),
  message: z.string().optional(),
})

export const readingRequestSchema: z.ZodType<ReadingRequest> = z.object({
  pieces: pieceIdsSchema,
})

export const readingResponseSchema: z.ZodType<ReadingResponse> = z.object({
  reading: readingSchema,
  fonts: fontPairingSchema,
})

export function apiError(message: string): ApiError {
  return { error: { message } }
}
