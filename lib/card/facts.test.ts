import { describe, expect, it } from 'vitest'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { sampleCard } from '@/tests/fixtures/card'
import { buildFacts } from './facts'

describe('buildFacts', () => {
  it('gathers the year span and the distinct artists, cultures, mediums and departments in pick order', () => {
    const card = sampleCard()
    expect(buildFacts(card.pieces)).toEqual(card.facts)
  })

  it('leaves the years empty when no piece is dated and drops repeats', () => {
    const undated = { dateStart: null, dateEnd: null }
    expect(buildFacts([sampleArtwork(1, undated), sampleArtwork(7, undated)])).toEqual({
      earliestYear: null,
      latestYear: null,
      artists: ['Ines Calder'],
      cultures: [],
      mediums: ['Oil on canvas'],
      departments: ['European Paintings'],
    })
  })

  it('uses whichever end of a date is known', () => {
    const facts = buildFacts([sampleArtwork(1, { dateStart: null, dateEnd: 1900 }), sampleArtwork(2, { dateStart: 1600, dateEnd: null })])
    expect(facts.earliestYear).toBe(1600)
    expect(facts.latestYear).toBe(1900)
  })
})
