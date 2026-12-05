import { z } from 'zod'
import type { Artwork } from '@/lib/contracts/artwork'
import { momaKind } from './kind'

// What a MoMA record says about a piece; the catalog build adds the image fields.
export type MomaMuseumFields = Omit<Artwork, 'thumb' | 'width' | 'height' | 'colors'>

export type MomaRecordResult =
  | { usable: true; fields: MomaMuseumFields }
  | {
      usable: false
      reason: 'no image' | 'no title' | 'not a type of art we show' | 'date not within 1880 to 1930' | 'artist not known to have died by 1955'
    }

// The works we take from MoMA are safely old by this rule; MoMA's records carry no rights flag.
const earliestYear = 1880
const latestYear = 1930
const latestDeathYear = 1955

const text = z.string().nullish()

// Only the fields the catalog uses, from one record of MoMA's Artworks.json. The artist
// fields are lists, one entry per artist; MoMA writes 0 for an unknown death year.
const momaRecordSchema = z.object({
  ObjectID: z.number().int(),
  Title: text,
  Artist: z.array(text).nullish(),
  ArtistBio: z.array(text).nullish(),
  EndDate: z.array(z.number().int().nullable()).nullish(),
  Date: text,
  Medium: text,
  Classification: text,
  Department: text,
  URL: text,
  ImageURL: text,
})

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim()
  return trimmed ? trimmed : null
}

// MoMA sometimes lists the same artist, and so the same biography, twice; each is kept once.
function joined(values: (string | null | undefined)[] | null | undefined, separator: string): string | null {
  const parts = [...new Set((values ?? []).flatMap((value) => clean(value) ?? []))]
  return parts.length ? parts.join(separator) : null
}

// A year with optional short or full end years: "1926", "1920s", "1920's", "1902-04", "1927–35",
// "1926-1931", "1921/22". With more than one end year, the last is kept: it is the latest.
const yearPattern = /(?<!\d)(\d{4})('?s)?(?:\s*[-–—/]\s*(\d{1,4})('?s)?(?!\d))*/g

// "printed posthumously", "published later", "posthumously printed": the work was made later,
// and when the date names no year after those words, the work's own year is unknown.
const madeLaterWithoutYear =
  /\b(?:(?:printed|cast|published|reprinted|reconstructed|made)\s+(?:posthumously|later)|(?:posthumously|later)\s+(?:printed|cast|published|reprinted|reconstructed|made))\b(?!.*\d{4})/i

// A one- to three-digit end year takes its leading digits from the start year: 1902-04 is 1904.
function completeYear(start: number, end: string): number {
  if (end.length === 4) return Number(end)
  const step = 10 ** end.length
  const completed = start - (start % step) + Number(end)
  return completed < start ? completed + step : completed
}

// The earliest and latest year a MoMA date names, or null when it names none, is open-ended
// ("after 1890", "before 1900", "1923 or later") or says the work was made later without saying
// when. A decade "1920s" runs to 1929.
function dateSpan(date: string | null): { start: number; end: number } | null {
  if (!date || /\b(after|before|or later)\b/i.test(date) || madeLaterWithoutYear.test(date)) return null
  const years: number[] = []
  for (const [, start, startDecade, end, endDecade] of date.matchAll(yearPattern)) {
    const first = Number(start)
    years.push(first, startDecade ? first + 9 : first)
    if (end) {
      const last = completeYear(first, end)
      years.push(endDecade ? last + 9 : last)
    }
  }
  return years.length ? { start: Math.min(...years), end: Math.max(...years) } : null
}

// Turns one record of MoMA's Artworks.json into the museum fields of an artwork. Usable means it
// has an image and a title, is of a type of art the museum shows, every year in its date falls
// between 1880 and 1930, and every listed artist has a known death year of 1955 or earlier. A
// biography that gives an active period ("active 1919–1941") means MoMA's end year for that artist
// is the last year they worked, not a death year, so it counts as unknown.
// Throws on anything that is not a MoMA record.
export function momaMuseumFields(raw: unknown): MomaRecordResult {
  const parsed = momaRecordSchema.safeParse(raw)
  if (!parsed.success) throw new Error(`Not a MoMA collection record: ${z.prettifyError(parsed.error)}`)
  const record = parsed.data

  const image = clean(record.ImageURL)
  if (!image) return { usable: false, reason: 'no image' }
  const title = clean(record.Title)
  if (!title) return { usable: false, reason: 'no title' }
  const classification = clean(record.Classification)
  const kind = momaKind(classification)
  if (!kind) return { usable: false, reason: 'not a type of art we show' }
  const dateText = clean(record.Date)
  const span = dateSpan(dateText)
  if (!span || span.start < earliestYear || span.end > latestYear) return { usable: false, reason: 'date not within 1880 to 1930' }
  const deaths = record.EndDate ?? []
  const activeOnly = (record.ArtistBio ?? []).some((bio) => bio && /\bactive\b/i.test(bio))
  if (!deaths.length || deaths.some((year) => !year || year > latestDeathYear) || activeOnly) {
    return { usable: false, reason: 'artist not known to have died by 1955' }
  }

  const sourceId = String(record.ObjectID)
  return {
    usable: true,
    fields: {
      id: `moma-${sourceId}`,
      source: 'moma',
      sourceId,
      title,
      artist: joined(record.Artist, ', '),
      artistDisplayBio: joined(record.ArtistBio, '; '),
      dateText,
      dateStart: span.start,
      dateEnd: span.end,
      // MoMA's nationality is the artist's, not the work's culture.
      culture: null,
      medium: clean(record.Medium),
      classification,
      department: clean(record.Department),
      kind,
      tags: [],
      imageSmall: image,
      imageLarge: image,
      imageId: null,
      museumUrl: clean(record.URL) ?? `https://www.moma.org/collection/works/${sourceId}`,
      objectWikidataUrl: null,
      artistWikidataUrl: null,
    },
  }
}
