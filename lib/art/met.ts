import { z } from 'zod'
import type { Artwork } from '@/lib/contracts/artwork'
import { metKind } from './kind'

// What a Met object record says about a piece; the catalog build adds the image fields.
export type MetMuseumFields = Omit<Artwork, 'thumb' | 'width' | 'height' | 'colors'>

export type MetRecordResult =
  | { usable: true; fields: MetMuseumFields }
  | { usable: false; reason: 'not public domain' | 'no image' | 'no title' }

const text = z.string().nullish()

// Only the fields the catalog uses. The Met sends empty strings for missing text and
// null for some missing lists, so everything but the id is lenient.
const metRecordSchema = z.object({
  objectID: z.number().int(),
  isPublicDomain: z.boolean().nullish(),
  primaryImage: text,
  primaryImageSmall: text,
  title: text,
  artistDisplayName: text,
  artistDisplayBio: text,
  objectDate: text,
  objectBeginDate: z.number().int().nullish(),
  objectEndDate: z.number().int().nullish(),
  culture: text,
  objectName: text,
  medium: text,
  classification: text,
  department: text,
  tags: z.array(z.object({ term: text })).nullish(),
  objectURL: text,
  objectWikidata_URL: text,
  artistWikidata_URL: text,
})

// Some Met text carries HTML tags (titles with <i>) and inner newlines or double spaces.
function clean(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  return trimmed ? trimmed : null
}

// Links are only trimmed: some Met file names hold a double space that is part of the address.
function cleanUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

// Turns one raw record from the Met's object endpoint into the museum fields of an
// artwork. Usable means public domain with a small image. Throws on anything that is
// not an object record.
export function metMuseumFields(raw: unknown): MetRecordResult {
  const parsed = metRecordSchema.safeParse(raw)
  if (!parsed.success) throw new Error(`Not a Met object record: ${z.prettifyError(parsed.error)}`)
  const record = parsed.data

  if (record.isPublicDomain !== true) return { usable: false, reason: 'not public domain' }
  const imageSmall = cleanUrl(record.primaryImageSmall)
  if (!imageSmall) return { usable: false, reason: 'no image' }
  const title = clean(record.title)
  if (!title) return { usable: false, reason: 'no title' }

  const sourceId = String(record.objectID)
  const medium = clean(record.medium)
  const classification = clean(record.classification)
  const department = clean(record.department)
  return {
    usable: true,
    fields: {
      id: `met-${sourceId}`,
      source: 'met',
      sourceId,
      title,
      artist: clean(record.artistDisplayName),
      artistDisplayBio: clean(record.artistDisplayBio),
      dateText: clean(record.objectDate),
      dateStart: record.objectBeginDate ?? null,
      dateEnd: record.objectEndDate ?? null,
      culture: clean(record.culture),
      medium,
      classification,
      department,
      kind: metKind({ classification, objectName: clean(record.objectName), medium, department }),
      tags: (record.tags ?? []).flatMap((tag) => clean(tag.term) ?? []),
      imageSmall,
      imageLarge: cleanUrl(record.primaryImage) ?? imageSmall,
      imageId: null,
      museumUrl: cleanUrl(record.objectURL) ?? `https://www.metmuseum.org/art/collection/search/${sourceId}`,
      objectWikidataUrl: cleanUrl(record.objectWikidata_URL),
      artistWikidataUrl: cleanUrl(record.artistWikidata_URL),
    },
  }
}
