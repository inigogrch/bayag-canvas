import { describe, expect, it } from 'vitest'
import { envelopeConfig } from '@/components/envelope/envelope.config'
import { toOklch } from '@/lib/card/color'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { sampleCard } from '@/tests/fixtures/card'
import { cardLook } from './look'
import { lookConfig } from './look.config'

const grey = { hex: '#808080', fromPieceId: 'met-1' }

describe('cardLook', () => {
  it('gives each piece the frame for what it is', () => {
    const pieces = [
      sampleArtwork(1, { kind: 'painting' }),
      sampleArtwork(2, { kind: 'photograph' }),
      sampleArtwork(3, { kind: 'paper' }),
      sampleArtwork(4, { kind: 'object' }),
    ]
    const look = cardLook(sampleCard({ pieces }))
    expect(pieces.map((p) => look.frames[p.id])).toEqual(['label', 'polaroid', 'print', 'label'])
  })

  it('hangs pieces of one type like a gallery wall and scatters a mixed selection', () => {
    const alike = [sampleArtwork(1, { kind: 'painting' }), sampleArtwork(2, { kind: 'painting' }), sampleArtwork(3, { kind: 'painting' })]
    const mixed = [sampleArtwork(1, { kind: 'painting' }), sampleArtwork(2, { kind: 'object' })]
    expect(cardLook(sampleCard({ pieces: alike })).layout).toBe(lookConfig.layouts.alike)
    expect(cardLook(sampleCard({ pieces: mixed })).layout).toBe(lookConfig.layouts.mixed)
    expect(cardLook(sampleCard({ pieces: [sampleArtwork(1)] })).layout).toBe(lookConfig.layouts.single)
  })

  it('draws the same selection the same way every time, and another selection differently', () => {
    const one = cardLook(sampleCard())
    expect(cardLook(sampleCard())).toEqual(one)
    const other = cardLook(sampleCard({ pieces: [sampleArtwork(2), sampleArtwork(4)] }))
    expect(other.seed).not.toBe(one.seed)
    // The order of the picks is part of the selection.
    const reversed = cardLook(sampleCard({ pieces: [...sampleCard().pieces].reverse() }))
    expect(reversed.seed).not.toBe(one.seed)
  })

  it('tints the paper with the palette’s primary colour and inks the seal with its accent', () => {
    const card = sampleCard()
    const look = cardLook(card)
    expect(look.paperHue).toBe(Math.round(toOklch(card.palette.primary.hex).h))
    expect(look.inkHue).toBe(Math.round(toOklch(card.palette.accent.hex).h))
    expect(look.noteChroma).toBe(lookConfig.noteTint)
    expect(look.pieceChroma).toBe(lookConfig.pieceTint)
  })

  it('keeps the envelope’s own paper and ink when the palette has no colour to follow', () => {
    const card = sampleCard()
    const look = cardLook({ ...card, palette: { ...card.palette, primary: grey, accent: grey } })
    expect(look.paperHue).toBe(envelopeConfig.paperHue)
    expect(look.noteChroma).toBe(envelopeConfig.paperChroma)
    expect(look.pieceChroma).toBe(envelopeConfig.paperChroma)
    expect(look.inkHue).toBe(envelopeConfig.inkHue)
  })

  it('wears the cards of older pieces more, and leaves undated ones crisp', () => {
    const pieces = [
      sampleArtwork(1, { dateStart: -1350 }),
      sampleArtwork(2, { dateStart: 1650 }),
      sampleArtwork(3, { dateStart: 1921 }),
      sampleArtwork(4, { dateStart: null }),
    ]
    const look = cardLook(sampleCard({ pieces }))
    expect(pieces.map((p) => look.wear[p.id])).toEqual([1, 0.5, 0, 0])
  })
})
