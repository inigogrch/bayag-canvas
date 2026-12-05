import { describe, expect, it } from 'vitest'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { artworkSchema, type Artwork } from './artwork'
import { apiErrorSchema, artworkPageSchema, cardRequestSchema, readingRequestSchema, readingResponseSchema } from './api'
import { readingSchema, tasteCardSchema, type TasteCard } from './taste-card'
import { foldStateSchema, readingStatusSchema } from './flow'

describe('artworkSchema', () => {
  it('accepts a complete artwork', () => {
    expect(artworkSchema.parse(sampleArtwork(1))).toEqual(sampleArtwork(1))
  })

  it('rejects a colour that is not #RRGGBB', () => {
    expect(artworkSchema.safeParse(sampleArtwork(1, { colors: ['#123', '#000000', '#FFFFFF'] })).success).toBe(false)
  })

  it('rejects fewer than three or more than six colours', () => {
    expect(artworkSchema.safeParse(sampleArtwork(1, { colors: ['#000000', '#FFFFFF'] })).success).toBe(false)
    expect(artworkSchema.safeParse(sampleArtwork(1, { colors: Array(7).fill('#000000') })).success).toBe(false)
  })

  it('takes a site-relative thumbnail or an inline image, never a remote URL', () => {
    expect(artworkSchema.safeParse(sampleArtwork(1, { thumb: '/art/met-1.webp' })).success).toBe(true)
    expect(artworkSchema.safeParse(sampleArtwork(1)).success).toBe(true)
    expect(artworkSchema.safeParse(sampleArtwork(1, { thumb: 'https://example.test/1.jpg' })).success).toBe(false)
  })

  it('rejects an unknown source', () => {
    expect(artworkSchema.safeParse({ ...sampleArtwork(1), source: 'louvre' }).success).toBe(false)
  })

  it('requires one of the six types of art', () => {
    expect(artworkSchema.safeParse(sampleArtwork(1, { kind: 'sculpture' })).success).toBe(true)
    expect(artworkSchema.safeParse({ ...sampleArtwork(1), kind: 'other' }).success).toBe(false)
    const withoutKind: Partial<Artwork> = sampleArtwork(1)
    delete withoutKind.kind
    expect(artworkSchema.safeParse(withoutKind).success).toBe(false)
  })
})

describe('api schemas', () => {
  it('accepts a page and an error body', () => {
    expect(artworkPageSchema.safeParse({ items: [sampleArtwork(1)], page: 0, size: 1, pageCount: 1, total: 1 }).success).toBe(true)
    expect(apiErrorSchema.safeParse({ error: { message: 'Nope' } }).success).toBe(true)
    expect(apiErrorSchema.safeParse({ message: 'Nope' }).success).toBe(false)
  })
})

describe('card request schema', () => {
  it('takes one to five distinct piece ids with optional names and lines', () => {
    expect(cardRequestSchema.safeParse({ pieces: ['met-1'] }).success).toBe(true)
    expect(cardRequestSchema.safeParse({ pieces: ['met-1', 'met-2'], from: 'Ana', to: 'Sam', message: 'Hi' }).success).toBe(true)
  })

  it('refuses no pieces, six pieces and the same piece twice, with a message a person can act on', () => {
    const none = cardRequestSchema.safeParse({ pieces: [] })
    expect(none.success).toBe(false)
    expect(none.error?.issues[0].message).toMatch(/at least one/i)
    const six = cardRequestSchema.safeParse({ pieces: ['a', 'b', 'c', 'd', 'e', 'f'] })
    expect(six.error?.issues[0].message).toMatch(/five/i)
    const twice = cardRequestSchema.safeParse({ pieces: ['met-1', 'met-1'] })
    expect(twice.error?.issues[0].message).toMatch(/once/i)
  })
})

describe('reading schemas', () => {
  it('checks the request and the response', () => {
    expect(readingRequestSchema.safeParse({ pieces: ['met-1', 'met-2'] }).success).toBe(true)
    expect(readingRequestSchema.safeParse({ pieces: [] }).success).toBe(false)
    const { reading, fonts } = sampleCard()
    expect(readingResponseSchema.safeParse({ reading, fonts }).success).toBe(true)
    expect(readingResponseSchema.safeParse({ reading }).success).toBe(false)
  })
})

describe('tasteCardSchema', () => {
  it('accepts a card with and without a reading', () => {
    expect(tasteCardSchema.safeParse(sampleCard()).success).toBe(true)
    expect(tasteCardSchema.safeParse(sampleCardWithoutReading()).success).toBe(true)
    expect(readingSchema.safeParse(sampleCard().reading).success).toBe(true)
  })

  it('carries the sender\'s own lines, or null', () => {
    expect(tasteCardSchema.parse(sampleCard()).message).toBe('Saw these and thought of our walk by the water.')
    expect(tasteCardSchema.safeParse(sampleCard({ message: null })).success).toBe(true)
    const withoutMessage: Partial<TasteCard> = sampleCard()
    delete withoutMessage.message
    expect(tasteCardSchema.safeParse(withoutMessage).success).toBe(false)
  })

  it('rejects zero or six pieces and more than three support colours', () => {
    expect(tasteCardSchema.safeParse(sampleCard({ pieces: [] })).success).toBe(false)
    const six = Array.from({ length: 6 }, (_, i) => sampleArtwork(i + 1))
    expect(tasteCardSchema.safeParse(sampleCard({ pieces: six })).success).toBe(false)
    const card = sampleCard()
    const support = Array(4).fill({ hex: '#000000', fromPieceId: 'met-1' })
    expect(tasteCardSchema.safeParse({ ...card, palette: { ...card.palette, support } }).success).toBe(false)
  })
})

describe('flow schemas', () => {
  it('checks fold states and reading statuses', () => {
    expect(foldStateSchema.safeParse('back').success).toBe(true)
    expect(foldStateSchema.safeParse('half').success).toBe(false)
    expect(readingStatusSchema.safeParse({ status: 'failed', message: 'Timed out' }).success).toBe(true)
    expect(readingStatusSchema.safeParse({ status: 'failed' }).success).toBe(false)
  })
})
