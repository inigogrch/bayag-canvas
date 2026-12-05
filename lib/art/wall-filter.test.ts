import { describe, expect, it } from 'vitest'
import { sampleArtwork, sampleMomaArtwork } from '@/tests/fixtures/artworks'
import { availableColors, availableKinds, availableMuseums, colorFamilies, isWallChoice, narrowWall, settleChoice } from './wall-filter'

// Met: two paintings, a designed object, two works on paper. MoMA: a painting and a photograph.
const pieces = [
  sampleArtwork(1), // painting
  sampleArtwork(2), // object
  sampleArtwork(3), // paper
  sampleArtwork(4), // paper
  sampleArtwork(5), // painting
  sampleMomaArtwork(6, { kind: 'painting' }),
  sampleMomaArtwork(7, { kind: 'photograph' }),
]
const ids = (list: { id: string }[]) => list.map((p) => p.id)
const all = { museum: 'all', kind: 'all', color: 'any' } as const

describe('narrowWall', () => {
  it('keeps everything for every museum and every type', () => {
    expect(ids(narrowWall(pieces, all))).toEqual(ids(pieces))
  })

  it('keeps one museum, in the catalog order', () => {
    expect(ids(narrowWall(pieces, { ...all, museum: 'moma' }))).toEqual(['moma-6', 'moma-7'])
    expect(ids(narrowWall(pieces, { ...all, museum: 'met' }))).toEqual(['met-1', 'met-2', 'met-3', 'met-4', 'met-5'])
  })

  it('keeps one type across both museums, or within one', () => {
    expect(ids(narrowWall(pieces, { ...all, kind: 'painting' }))).toEqual(['met-1', 'met-5', 'moma-6'])
    expect(ids(narrowWall(pieces, { ...all, museum: 'met', kind: 'painting' }))).toEqual(['met-1', 'met-5'])
  })
})

describe('available choices', () => {
  it('offers a museum only when it has pieces', () => {
    expect(availableMuseums(pieces)).toEqual(new Set(['all', 'met', 'moma']))
    expect(availableMuseums(pieces.filter((p) => p.source === 'met'))).toEqual(new Set(['all', 'met']))
  })

  it('offers the types the chosen museum has, and always every type at once', () => {
    expect(availableKinds(pieces, 'all')).toEqual(new Set(['all', 'painting', 'object', 'paper', 'photograph']))
    expect(availableKinds(pieces, 'moma')).toEqual(new Set(['all', 'painting', 'photograph']))
    expect(availableKinds(pieces, 'met')).toEqual(new Set(['all', 'painting', 'object', 'paper']))
  })
})

describe('settleChoice', () => {
  it('keeps a choice that leaves pieces on the wall', () => {
    expect(settleChoice(pieces, { ...all, museum: 'moma', kind: 'photograph' })).toEqual({ ...all, museum: 'moma', kind: 'photograph' })
  })

  it('falls back to every type when the museum has none of the chosen type', () => {
    expect(settleChoice(pieces, { ...all, museum: 'moma', kind: 'paper' })).toEqual({ ...all, museum: 'moma' })
    expect(settleChoice(pieces, { ...all, kind: 'textile' })).toEqual(all)
  })

  it('falls back to every museum when the chosen one has no pieces, then checks the type against all of them', () => {
    const metOnly = pieces.filter((p) => p.source === 'met')
    expect(settleChoice(metOnly, { ...all, museum: 'moma', kind: 'paper' })).toEqual({ ...all, kind: 'paper' })
    expect(settleChoice(metOnly, { ...all, museum: 'moma', kind: 'photograph' })).toEqual(all)
  })

  it('never leaves the wall empty', () => {
    for (const museum of ['all', 'met', 'moma'] as const) {
      for (const kind of ['all', 'painting', 'sculpture', 'paper', 'photograph', 'object', 'textile'] as const) {
        for (const color of ['any', 'red', 'orange', 'gold', 'green', 'blue', 'dark', 'light'] as const) {
          expect(narrowWall(pieces, settleChoice(pieces, { museum, kind, color })).length).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('isWallChoice', () => {
  it('accepts only a known museum, type and colour, as read back from storage', () => {
    expect(isWallChoice({ museum: 'moma', kind: 'paper', color: 'blue' })).toBe(true)
    expect(isWallChoice({ museum: 'aic', kind: 'paper', color: 'any' })).toBe(false)
    expect(isWallChoice({ museum: 'all', kind: 'other', color: 'any' })).toBe(false)
    expect(isWallChoice({ museum: 'all', kind: 'all', color: 'purple' })).toBe(false)
    // Saved before the colour choice existed: it falls back to the default.
    expect(isWallChoice({ museum: 'moma', kind: 'paper' })).toBe(false)
    // The earlier name for every museum: a choice saved under it falls back to the default.
    expect(isWallChoice({ museum: 'both', kind: 'all', color: 'any' })).toBe(false)
    expect(isWallChoice(null)).toBe(false)
  })
})

describe('colorFamilies', () => {
  it('puts a colour with enough chroma into the family its hue falls in', () => {
    expect(colorFamilies(['#C0392B'])).toEqual(new Set(['red'])) // a brick red
    expect(colorFamilies(['#D6457A'])).toEqual(new Set(['red'])) // a pink, just past 0 degrees
    expect(colorFamilies(['#8B5A2B'])).toEqual(new Set(['orange'])) // a brown
    expect(colorFamilies(['#D4AF37'])).toEqual(new Set(['gold']))
    expect(colorFamilies(['#2E8B57'])).toEqual(new Set(['green']))
    expect(colorFamilies(['#1F4E9A'])).toEqual(new Set(['blue']))
    expect(colorFamilies(['#7B4FA0'])).toEqual(new Set(['blue'])) // a violet
  })

  it('judges dark and light by the first, most prominent colour only', () => {
    expect(colorFamilies(['#14110F', '#808080'])).toEqual(new Set(['dark'])) // near-black
    expect(colorFamilies(['#F3EBD8', '#808080'])).toEqual(new Set(['light'])) // cream, too pale for gold
    expect(colorFamilies(['#808080', '#14110F', '#F3EBD8'])).toEqual(new Set())
  })

  it('puts a mid grey in no family, and a piece in every family its colours reach', () => {
    expect(colorFamilies(['#808080'])).toEqual(new Set())
    expect(colorFamilies(['#14110F', '#C0392B', '#1F4E9A'])).toEqual(new Set(['dark', 'red', 'blue']))
  })
})

describe('narrowing by colour', () => {
  // met-1 red and dark, met-2 blue, met-3 grey and light; moma-4 blue painting, moma-5 red photograph.
  const coloured = [
    sampleArtwork(1, { colors: ['#14110F', '#C0392B'] }),
    sampleArtwork(2, { colors: ['#808080', '#1F4E9A'] }),
    sampleArtwork(3, { colors: ['#F3EBD8', '#808080'] }),
    sampleMomaArtwork(4, { kind: 'painting', colors: ['#808080', '#1F4E9A'] }),
    sampleMomaArtwork(5, { kind: 'photograph', colors: ['#808080', '#C0392B'] }),
  ]

  it('narrows by museum, type and colour at once', () => {
    expect(ids(narrowWall(coloured, { ...all, color: 'red' }))).toEqual(['met-1', 'moma-5'])
    expect(ids(narrowWall(coloured, { museum: 'moma', kind: 'all', color: 'red' }))).toEqual(['moma-5'])
    expect(ids(narrowWall(coloured, { museum: 'moma', kind: 'painting', color: 'blue' }))).toEqual(['moma-4'])
    expect(ids(narrowWall(coloured, { museum: 'met', kind: 'paper', color: 'light' }))).toEqual(['met-3'])
  })

  it('offers the colours the chosen museum and type have, and always any colour', () => {
    expect(availableColors(coloured, 'all', 'all')).toEqual(new Set(['any', 'red', 'blue', 'dark', 'light']))
    expect(availableColors(coloured, 'moma', 'photograph')).toEqual(new Set(['any', 'red']))
  })

  it('offers a colour on a full-size catalog only when twelve pieces have it, so the wall never repeats one piece', () => {
    const grey = (n: number) => sampleArtwork(n, { colors: ['#808080', '#8A8A8A', '#767676'] })
    const red = (n: number) => sampleArtwork(n, { colors: ['#C4453A', '#808080', '#8A8A8A'] })
    const catalog = (reds: number) => Array.from({ length: 3000 }, (_, i) => (i < reds ? red(i + 1) : grey(i + 1)))
    expect(availableColors(catalog(11), 'all', 'all').has('red')).toBe(false)
    expect(availableColors(catalog(12), 'all', 'all').has('red')).toBe(true)
    expect(settleChoice(catalog(11), { museum: 'all', kind: 'all', color: 'red' }).color).toBe('any')
  })

  it('falls back to any colour when the museum and type have none of it', () => {
    expect(settleChoice(coloured, { museum: 'moma', kind: 'all', color: 'dark' })).toEqual({ museum: 'moma', kind: 'all', color: 'any' })
    expect(settleChoice(coloured, { museum: 'moma', kind: 'photograph', color: 'red' })).toEqual({ museum: 'moma', kind: 'photograph', color: 'red' })
    // The type falls back first, then the colour is checked against what is left.
    expect(settleChoice(coloured, { museum: 'moma', kind: 'paper', color: 'blue' })).toEqual({ museum: 'moma', kind: 'all', color: 'blue' })
  })
})
