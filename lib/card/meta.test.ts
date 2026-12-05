import { describe, expect, it } from 'vitest'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { encodeCardPayload } from './link'
import { cardLinkMeta } from './meta'

const fixedTitle = 'A card from Bayag Canvas'

describe('cardLinkMeta', () => {
  it("names the card after its note and who it is for, and describes it with the note's first sentence", () => {
    expect(cardLinkMeta(encodeCardPayload(sampleCard()))).toEqual({
      title: 'Cool water, warm gold, for Sam',
      description: 'These pieces keep returning to the same trade: a cold blue-green ground and one warm thing that catches the light.',
    })
  })

  it('uses the name alone when the card does not say who it is for', () => {
    expect(cardLinkMeta(encodeCardPayload(sampleCard({ to: null }))).title).toBe('Cool water, warm gold')
  })

  it('takes a one-sentence note whole', () => {
    const reading = { name: 'Quiet harbour', text: 'Cool water and one warm glint of gold', traits: [] }
    expect(cardLinkMeta(encodeCardPayload(sampleCard({ reading }))).description).toBe('Cool water and one warm glint of gold')
  })

  it('keeps the fixed title and a plain line when the link carries no note', () => {
    const meta = cardLinkMeta(encodeCardPayload(sampleCardWithoutReading({ to: null })))
    expect(meta.title).toBe(fixedTitle)
    expect(meta.description).toMatch(/card/)
    expect(cardLinkMeta(encodeCardPayload(sampleCardWithoutReading())).title).toBe(`${fixedTitle}, for Sam`)
  })

  it.each(['', 'not a link!', 'eyJ2IjoyfQ'])('keeps the fixed title for a link that cannot be read: %j', (payload) => {
    const meta = cardLinkMeta(payload)
    expect(meta.title).toBe(fixedTitle)
    expect(meta.description).toMatch(/card/)
  })
})
