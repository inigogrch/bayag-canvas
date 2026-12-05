import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { metMuseumFields } from './met'

const fixture = (name: string) =>
  JSON.parse(readFileSync(path.join(__dirname, '../../tests/fixtures/met', name), 'utf8')) as Record<string, unknown>

describe('metMuseumFields', () => {
  it('turns a public-domain record with an image into the museum fields of an artwork', () => {
    expect(metMuseumFields(fixture('10065.json'))).toEqual({
      usable: true,
      fields: {
        id: 'met-10065',
        source: 'met',
        sourceId: '10065',
        title: 'Repose',
        artist: 'John White Alexander',
        artistDisplayBio: 'American, Allegheny, Pennsylvania 1856–1915 New York',
        dateText: '1895',
        dateStart: 1895,
        dateEnd: 1895,
        culture: 'American',
        medium: 'Oil on canvas',
        classification: null,
        department: 'The American Wing',
        kind: 'painting',
        tags: ['Women'],
        imageSmall: 'https://images.metmuseum.org/CRDImages/ad/web-large/DT1551.jpg',
        imageLarge: 'https://images.metmuseum.org/CRDImages/ad/original/DT1551.jpg',
        imageId: null,
        museumUrl: 'https://www.metmuseum.org/art/collection/search/10065',
        objectWikidataUrl: 'https://www.wikidata.org/wiki/Q20175225',
        artistWikidataUrl: 'https://www.wikidata.org/wiki/Q1702146',
      },
    })
  })

  it('turns empty text into null and missing tags into an empty list', () => {
    const result = metMuseumFields(fixture('107375.json'))
    expect(result.usable && result.fields).toMatchObject({
      title: 'Ensemble',
      artist: null,
      artistDisplayBio: null,
      classification: null,
      artistWikidataUrl: null,
      tags: [],
    })
  })

  it('works out the type of art from the object name and department when the classification is empty', () => {
    const result = metMuseumFields(fixture('107375.json'))
    expect(result.usable && result.fields.kind).toBe('textile')
    const statue = metMuseumFields({ ...fixture('10065.json'), objectName: ' Statue, scribe ', department: 'Egyptian Art' })
    expect(statue.usable && statue.fields.kind).toBe('sculpture')
  })

  it('trims every text field', () => {
    const record = { ...fixture('10065.json'), title: '  Repose \n', culture: '   ', tags: [{ term: ' Women ' }, { term: ' ' }] }
    const result = metMuseumFields(record)
    expect(result.usable && result.fields).toMatchObject({ title: 'Repose', culture: null, tags: ['Women'] })
  })

  it('removes HTML tags and collapses inner whitespace to one space', () => {
    const record = {
      ...fixture('10065.json'),
      title: 'Helmet (<i>Zukinnari\n  Kabuto</i>)',
      medium: 'Iron,  lacquer',
      tags: [{ term: '<b>Armor</b>\tand  arms' }],
    }
    const result = metMuseumFields(record)
    expect(result.usable && result.fields).toMatchObject({
      title: 'Helmet (Zukinnari Kabuto)',
      medium: 'Iron, lacquer',
      tags: ['Armor and arms'],
    })
  })

  it('keeps image links exactly as the museum sends them, double spaces included', () => {
    const record = {
      ...fixture('10065.json'),
      primaryImageSmall: ' https://images.metmuseum.org/CRDImages/as/web-large/li192H221  B61.R.jpg ',
      primaryImage: 'https://images.metmuseum.org/CRDImages/as/original/li192H221  B61.R.jpg',
    }
    const result = metMuseumFields(record)
    expect(result.usable && result.fields).toMatchObject({
      imageSmall: 'https://images.metmuseum.org/CRDImages/as/web-large/li192H221  B61.R.jpg',
      imageLarge: 'https://images.metmuseum.org/CRDImages/as/original/li192H221  B61.R.jpg',
    })
  })

  it('refuses a record that is not in the public domain', () => {
    expect(metMuseumFields(fixture('491978.json'))).toEqual({ usable: false, reason: 'not public domain' })
  })

  it('refuses a public-domain record without a small image', () => {
    expect(metMuseumFields({ ...fixture('10065.json'), primaryImageSmall: ' ' })).toEqual({
      usable: false,
      reason: 'no image',
    })
  })

  it('refuses a public-domain record with a blank title', () => {
    expect(metMuseumFields({ ...fixture('10065.json'), title: ' \n ' })).toEqual({ usable: false, reason: 'no title' })
  })

  it('throws on something that is not an object record', () => {
    expect(() => metMuseumFields(fixture('not-found-726793.json'))).toThrow(/objectID/)
  })
})
