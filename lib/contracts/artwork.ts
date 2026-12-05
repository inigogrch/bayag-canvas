import { z } from 'zod'

export type ArtSource = 'met' | 'aic'

// What kind of thing a piece is. Every piece has exactly one; there is no "other".
export type ArtKind = 'painting' | 'sculpture' | 'paper' | 'photograph' | 'object' | 'textile'

export interface Artwork {
  id: string                 // `${source}-${sourceId}`, e.g. "met-436535"
  source: ArtSource
  sourceId: string
  title: string
  artist: string | null
  artistDisplayBio: string | null
  dateText: string | null
  dateStart: number | null
  dateEnd: number | null
  culture: string | null
  medium: string | null
  classification: string | null
  department: string | null
  kind: ArtKind              // worked out when the catalog is built, from the museum's own fields
  tags: string[]
  thumb: string              // site-relative local image, 480 px wide, used by the grid and the card, e.g. "/art/met-436535.webp"
  imageSmall: string         // museum URL, long side about 600 px: a link, never an <img> source
  imageLarge: string         // museum URL, original: a link, never an <img> source
  imageId: string | null     // AIC IIIF id; null for the Met
  width: number              // pixel size of imageSmall
  height: number
  colors: string[]           // 3 to 6 dominant colours from the pixels, "#RRGGBB", most prominent first
  museumUrl: string
  objectWikidataUrl: string | null
  artistWikidataUrl: string | null
}

export const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Expected a colour written as #RRGGBB')

const optionalText = z.string().nullable()

export const artSourceSchema: z.ZodType<ArtSource> = z.enum(['met', 'aic'])

export const artKindSchema: z.ZodType<ArtKind> = z.enum(['painting', 'sculpture', 'paper', 'photograph', 'object', 'textile'])

export const artworkSchema: z.ZodType<Artwork> = z.object({
  id: z.string().min(1),
  source: artSourceSchema,
  sourceId: z.string().min(1),
  title: z.string(),
  artist: optionalText,
  artistDisplayBio: optionalText,
  dateText: optionalText,
  dateStart: z.number().int().nullable(),
  dateEnd: z.number().int().nullable(),
  culture: optionalText,
  medium: optionalText,
  classification: optionalText,
  department: optionalText,
  kind: artKindSchema,
  tags: z.array(z.string()),
  // A local image: a site-relative path, or an inline data: image (test fixtures and the bench).
  thumb: z.string().regex(/^(\/|data:image\/)/, 'Expected a site-relative image path or an inline image'),
  imageSmall: z.string().min(1),
  imageLarge: z.string().min(1),
  imageId: optionalText,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  colors: z.array(hexColorSchema).min(3).max(6),
  museumUrl: z.string().min(1),
  objectWikidataUrl: optionalText,
  artistWikidataUrl: optionalText,
})
