import { describe, expect, it } from 'vitest'
import { sampleArtwork, sampleMomaArtwork } from '@/tests/fixtures/artworks'
import { availableKinds, availableMuseums, isWallChoice, narrowWall, settleChoice } from './wall-filter'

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

describe('narrowWall', () => {
  it('keeps everything for every museum and every type', () => {
    expect(ids(narrowWall(pieces, { museum: 'all', kind: 'all' }))).toEqual(ids(pieces))
  })

  it('keeps one museum, in the catalog order', () => {
    expect(ids(narrowWall(pieces, { museum: 'moma', kind: 'all' }))).toEqual(['moma-6', 'moma-7'])
    expect(ids(narrowWall(pieces, { museum: 'met', kind: 'all' }))).toEqual(['met-1', 'met-2', 'met-3', 'met-4', 'met-5'])
  })

  it('keeps one type across both museums, or within one', () => {
    expect(ids(narrowWall(pieces, { museum: 'all', kind: 'painting' }))).toEqual(['met-1', 'met-5', 'moma-6'])
    expect(ids(narrowWall(pieces, { museum: 'met', kind: 'painting' }))).toEqual(['met-1', 'met-5'])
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
    expect(settleChoice(pieces, { museum: 'moma', kind: 'photograph' })).toEqual({ museum: 'moma', kind: 'photograph' })
  })

  it('falls back to every type when the museum has none of the chosen type', () => {
    expect(settleChoice(pieces, { museum: 'moma', kind: 'paper' })).toEqual({ museum: 'moma', kind: 'all' })
    expect(settleChoice(pieces, { museum: 'all', kind: 'textile' })).toEqual({ museum: 'all', kind: 'all' })
  })

  it('falls back to every museum when the chosen one has no pieces, then checks the type against all of them', () => {
    const metOnly = pieces.filter((p) => p.source === 'met')
    expect(settleChoice(metOnly, { museum: 'moma', kind: 'paper' })).toEqual({ museum: 'all', kind: 'paper' })
    expect(settleChoice(metOnly, { museum: 'moma', kind: 'photograph' })).toEqual({ museum: 'all', kind: 'all' })
  })

  it('never leaves the wall empty', () => {
    for (const museum of ['all', 'met', 'moma'] as const) {
      for (const kind of ['all', 'painting', 'sculpture', 'paper', 'photograph', 'object', 'textile'] as const) {
        expect(narrowWall(pieces, settleChoice(pieces, { museum, kind })).length).toBeGreaterThan(0)
      }
    }
  })
})

describe('isWallChoice', () => {
  it('accepts only a known museum and type, as read back from storage', () => {
    expect(isWallChoice({ museum: 'moma', kind: 'paper' })).toBe(true)
    expect(isWallChoice({ museum: 'aic', kind: 'paper' })).toBe(false)
    expect(isWallChoice({ museum: 'all', kind: 'other' })).toBe(false)
    // The earlier name for every museum: a choice saved under it falls back to the default.
    expect(isWallChoice({ museum: 'both', kind: 'all' })).toBe(false)
    expect(isWallChoice(null)).toBe(false)
  })
})
