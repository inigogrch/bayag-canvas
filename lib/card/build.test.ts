import { describe, expect, it } from 'vitest'
import { tasteCardSchema } from '@/lib/contracts/taste-card'
import { flowConfig } from '@/components/flow/flow.config'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { buildCard, cardId } from './build'

const pieces = [sampleArtwork(3), sampleArtwork(1), sampleArtwork(5)]

describe('buildCard', () => {
  it('builds a complete card with no reading yet and the default font pairing', () => {
    const card = tasteCardSchema.parse(buildCard(pieces, { from: '  Ana ', to: 'Sam', message: ' Thought of you. ' }))
    expect(card.id).toBe('card-met-3-met-1-met-5')
    expect(card.pieces.map((p) => p.id)).toEqual(['met-3', 'met-1', 'met-5'])
    expect(card.fonts).toEqual({ id: 'pairing-3', headingId: 'newsreader', bodyId: 'source-sans-3' })
    expect(card.reading).toBeNull()
    expect(card).toMatchObject({ from: 'Ana', to: 'Sam', message: 'Thought of you.' })
  })

  it('turns missing or blank names and lines into nothing, and caps long ones', () => {
    expect(buildCard(pieces)).toMatchObject({ from: null, to: null, message: null })
    expect(buildCard(pieces, { from: '   ', to: '', message: '\n ' })).toMatchObject({ from: null, to: null, message: null })

    const card = buildCard(pieces, { from: 'a'.repeat(100), message: 'b'.repeat(1000) })
    expect(card.from).toBe('a'.repeat(flowConfig.nameMaxLength))
    expect(card.message).toBe('b'.repeat(flowConfig.messageMaxLength))
  })

  it('never cuts a character in half when capping', () => {
    const name = 'x'.repeat(flowConfig.nameMaxLength - 1) + '😀😀'
    expect(buildCard(pieces, { to: name }).to).toBe('x'.repeat(flowConfig.nameMaxLength - 1))
  })

  it('gives the same card for the same input', () => {
    expect(buildCard(pieces, { from: 'Ana' })).toEqual(buildCard(structuredClone(pieces), { from: 'Ana' }))
  })

  it('derives the card id from the piece ids in order', () => {
    expect(cardId(['met-2', 'met-1'])).toBe('card-met-2-met-1')
    expect(cardId(['met-1', 'met-2'])).not.toBe(cardId(['met-2', 'met-1']))
  })
})
