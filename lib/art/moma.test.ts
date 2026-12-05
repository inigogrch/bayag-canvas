import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { artworkSchema } from '@/lib/contracts/artwork'
import { sampleMomaArtwork } from '@/tests/fixtures/artworks'
import { momaMuseumFields } from './moma'

// Real records from MoMA's Artworks.json, named by ObjectID.
const fixture = (id: number) =>
  JSON.parse(readFileSync(path.join(__dirname, '../../tests/fixtures/moma', `${id}.json`), 'utf8')) as Record<string, unknown>

const painting = () => fixture(34854) // Paul Klee, 1929
const twoArtists = () => fixture(61095) // Lovis Corinth with his printer; one biography for both
const diedAfter1955 = () => fixture(4) // Emil Hoppe, 1876–1957
const unknownDeath = () => fixture(1099) // Gustave Falconnier, death year 0
const nullUrl = () => fixture(2823) // no URL and no image
const activePeriod = () => fixture(58718) // Times Wide World Photos, "active 1919–1941", end year 1941

describe('momaMuseumFields', () => {
  it('turns a safely old painting into the museum fields of an artwork', () => {
    expect(momaMuseumFields(painting())).toEqual({
      usable: true,
      fields: {
        id: 'moma-34854',
        source: 'moma',
        sourceId: '34854',
        title: 'Fire in the Evening',
        artist: 'Paul Klee',
        artistDisplayBio: 'German, born Switzerland. 1879–1940',
        dateText: '1929',
        dateStart: 1929,
        dateEnd: 1929,
        culture: null,
        medium: 'Oil on cardboard',
        classification: 'Painting',
        department: 'Painting & Sculpture',
        kind: 'painting',
        tags: [],
        imageSmall:
          'https://www.moma.org/media/W1siZiIsIjE3Njc2NyJdLFsicCIsImNvbnZlcnQiLCItcmVzaXplIDEwMjR4MTAyNFx1MDAzZSJdXQ.jpg?sha=77b1ea76b2522ccf',
        imageLarge:
          'https://www.moma.org/media/W1siZiIsIjE3Njc2NyJdLFsicCIsImNvbnZlcnQiLCItcmVzaXplIDEwMjR4MTAyNFx1MDAzZSJdXQ.jpg?sha=77b1ea76b2522ccf',
        imageId: null,
        museumUrl: 'https://www.moma.org/collection/works/34854',
        objectWikidataUrl: null,
        artistWikidataUrl: null,
      },
    })
  })

  it('leaves out a work when any listed artist has no known death year', () => {
    // The printer is listed with death year 0, which means unknown.
    expect(momaMuseumFields(twoArtists())).toEqual({ usable: false, reason: 'artist not known to have died by 1955' })
    expect(momaMuseumFields(unknownDeath())).toEqual({ usable: false, reason: 'artist not known to have died by 1955' })
    expect(momaMuseumFields({ ...painting(), EndDate: [] })).toEqual({ usable: false, reason: 'artist not known to have died by 1955' })
  })

  it('leaves out a work whose artist is known only by an active period, not a death year', () => {
    expect(momaMuseumFields(activePeriod())).toEqual({ usable: false, reason: 'artist not known to have died by 1955' })
    expect(momaMuseumFields({ ...activePeriod(), ArtistBio: ['American, Active 1880–1934'] }).usable).toBe(false)
    expect(momaMuseumFields({ ...activePeriod(), ArtistBio: ['American, 1880–1934'], EndDate: [1934] }).usable).toBe(true)
  })

  it('leaves out a work by an artist who died after 1955', () => {
    expect(momaMuseumFields(diedAfter1955())).toEqual({ usable: false, reason: 'artist not known to have died by 1955' })
    const in1955 = momaMuseumFields({ ...diedAfter1955(), EndDate: [1955] })
    expect(in1955.usable).toBe(true)
  })

  it('joins every artist and keeps the biography MoMA gives, even one for two artists', () => {
    const result = momaMuseumFields({ ...twoArtists(), EndDate: [1925, 1940] })
    expect(result.usable && result.fields).toMatchObject({
      artist: 'Lovis Corinth, Oskar Bangemann',
      artistDisplayBio: 'German, 1858–1925',
      dateText: '(1923)',
      dateStart: 1923,
      dateEnd: 1923,
      kind: 'paper',
    })
  })

  it('names an artist listed twice, and their biography, once', () => {
    const result = momaMuseumFields({
      ...painting(),
      Artist: ['Félix Vallotton', 'Félix Vallotton'],
      ArtistBio: ['French, born Switzerland. 1865–1925', 'French, born Switzerland. 1865–1925'],
      EndDate: [1925],
    })
    expect(result.usable && result.fields).toMatchObject({ artist: 'Félix Vallotton', artistDisplayBio: 'French, born Switzerland. 1865–1925' })
  })

  it('links to the work page MoMA would have when the record has no URL', () => {
    expect(momaMuseumFields(nullUrl())).toEqual({ usable: false, reason: 'no image' })
    const result = momaMuseumFields({ ...painting(), URL: null })
    expect(result.usable && result.fields.museumUrl).toBe('https://www.moma.org/collection/works/34854')
  })

  it('leaves out a record without a title or of a classification the museum does not show', () => {
    expect(momaMuseumFields({ ...painting(), Title: '  ' })).toEqual({ usable: false, reason: 'no title' })
    expect(momaMuseumFields({ ...painting(), Classification: 'Film' })).toEqual({ usable: false, reason: 'not a type of art we show' })
    expect(momaMuseumFields({ ...painting(), Classification: null })).toEqual({ usable: false, reason: 'not a type of art we show' })
  })

  it('throws on something that is not a MoMA record', () => {
    expect(() => momaMuseumFields({ objectID: 1 })).toThrow(/MoMA/)
  })

  // MoMA writes dates in many shapes; the whole span must fall between 1880 and 1930.
  const dates: [string | null, [number, number] | null][] = [
    ['1926-31', null],
    ['c. 1927-35', null],
    ['1930s', null],
    ['1920s', [1920, 1929]],
    ['1902-04', [1902, 1904]],
    ['after 1890', null],
    ['Paris, early 1899', [1899, 1899]],
    ['1907, published 1909', [1907, 1909]],
    ['1914, printed 1950', null],
    ['n.d.', null],
    // Made later without saying when: the work's own year is unknown.
    ['1913, printed posthumously', null],
    ['c. 1912, printed posthumously', null],
    ['1889-1895, published later', null],
    ['1923 or later', null],
    // Made later in a year that is given: that year counts.
    ['1919 (cast 1924)', [1919, 1924]],
    ['c. 1899–1902, printed posthumously 1922–23', [1899, 1923]],
    ['1910 or earlier', [1910, 1910]],
    ['1921/22', [1921, 1922]],
    ['(1923/24)', [1923, 1924]],
    ["1920's", [1920, 1929]],
    ["1930's", null],
  ]
  it.each(dates)('reads the whole span of the date %j', (date, span) => {
    const result = momaMuseumFields({ ...painting(), Date: date })
    if (span) {
      expect(result.usable && [result.fields.dateStart, result.fields.dateEnd]).toEqual(span)
    } else {
      expect(result).toEqual({ usable: false, reason: 'date not within 1880 to 1930' })
    }
  })
})

describe('sampleMomaArtwork', () => {
  it('makes a MoMA piece the contract accepts', () => {
    const piece = sampleMomaArtwork(2)
    expect(piece).toMatchObject({ id: 'moma-2', source: 'moma', sourceId: '2', culture: null })
    expect(artworkSchema.parse(piece)).toEqual(piece)
  })
})
