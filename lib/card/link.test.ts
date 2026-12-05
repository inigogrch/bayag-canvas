import { describe, expect, it } from 'vitest'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { LINK_PIECE_LENGTH, decodeCardPayload, encodeCardPayload } from './link'

const toBase64Url = (text: string) => Buffer.from(text, 'utf8').toString('base64url')

describe('card links', () => {
  it('round-trips what a link carries: pieces in order, names, lines, reading and font pairing', () => {
    const card = sampleCard({ from: 'Zoë 🌊', to: 'Sam', message: 'Für dich — “with love”' })
    const payload = encodeCardPayload(card)
    expect(payload).toMatch(/^[A-Za-z0-9_/-]+$/)
    expect(decodeCardPayload(payload)).toEqual({
      pieces: ['met-1', 'met-2', 'met-3'],
      from: 'Zoë 🌊',
      to: 'Sam',
      message: 'Für dich — “with love”',
      reading: card.reading,
      fontPairingId: 'pairing-4',
    })
  })

  it('carries a card with no reading, names or lines', () => {
    const card = sampleCardWithoutReading({ from: null, to: null, message: null })
    expect(decodeCardPayload(encodeCardPayload(card))).toEqual({
      pieces: ['met-1', 'met-2', 'met-3'],
      from: null,
      to: null,
      message: null,
      reading: null,
      fontPairingId: 'pairing-3',
    })
  })

  it('leaves the palette and facts out of the link', () => {
    const decoded = Buffer.from(encodeCardPayload(sampleCard()).replaceAll('/', ''), 'base64url').toString('utf8')
    expect(decoded).not.toContain('#C8B27A')
    expect(decoded).not.toContain('European Paintings')
  })

  // Apple's link detection (Messages, Mail) cuts a link at the first path piece longer than 301
  // characters; a card link sent as one long piece opened a "not found" page.
  it('cuts the link into pieces short enough for a messaging app to keep it whole', () => {
    const card = sampleCard({ from: 'A'.repeat(40), to: 'B'.repeat(40), message: 'A long line of my own. '.repeat(12).trim() })
    const pieces = encodeCardPayload(card).split('/')
    expect(pieces.length).toBeGreaterThan(3)
    for (const piece of pieces) {
      expect(piece.length).toBeGreaterThan(0)
      expect(piece.length).toBeLessThanOrEqual(LINK_PIECE_LENGTH)
    }
    expect(LINK_PIECE_LENGTH).toBeLessThanOrEqual(301)
    expect(decodeCardPayload(pieces.join('/'))).toMatchObject({ message: card.message, from: card.from, to: card.to })
  })

  it('still opens a link made before the pieces, and the pieces however they are joined', () => {
    const card = sampleCard()
    const pieces = encodeCardPayload(card).split('/')
    const expected = decodeCardPayload(pieces.join('/'))
    expect(decodeCardPayload(pieces.join(''))).toEqual(expected)
    expect(expected.reading).toEqual(card.reading)
  })

  it.each([
    ['an empty string', ''],
    ['characters outside the link alphabet', 'not a link!'],
    ['text that is not JSON', toBase64Url('hello there')],
    ['JSON of the wrong shape', toBase64Url(JSON.stringify({ hello: 'there' }))],
    ['no pieces', toBase64Url(JSON.stringify({ v: 1, p: [], f: null, t: null, m: null, r: null, fp: 'pairing-3' }))],
    ['an unknown font pairing', toBase64Url(JSON.stringify({ v: 1, p: ['met-1'], f: null, t: null, m: null, r: null, fp: 'pairing-99' }))],
  ])('refuses %s with a readable error', (_label, payload) => {
    expect(() => decodeCardPayload(payload)).toThrow(/this card link/i)
  })
})
