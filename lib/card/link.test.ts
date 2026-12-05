import { describe, expect, it } from 'vitest'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { decodeCardPayload, encodeCardPayload } from './link'

const toBase64Url = (text: string) => Buffer.from(text, 'utf8').toString('base64url')

describe('card links', () => {
  it('round-trips what a link carries: pieces in order, names, lines, reading and font pairing', () => {
    const card = sampleCard({ from: 'Zoë 🌊', to: 'Sam', message: 'Für dich — “with love”' })
    const payload = encodeCardPayload(card)
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/)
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
    const decoded = Buffer.from(encodeCardPayload(sampleCard()), 'base64url').toString('utf8')
    expect(decoded).not.toContain('#C8B27A')
    expect(decoded).not.toContain('European Paintings')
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
