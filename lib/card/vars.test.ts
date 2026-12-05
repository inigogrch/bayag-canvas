import { describe, expect, it, vi } from 'vitest'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { DEFAULT_PAIRING_ID, FONT_IDS, fontFamily, fontPairings, getFontPairing } from './fonts'
import { cardVars } from './vars'

// The card's font map is a plain module: loading it must never pull in the framework's font loader.
vi.mock('next/font/google', () => {
  throw new Error('lib/card must not import next/font')
})

describe('font pairings', () => {
  it('lists the eight curated pairings in order with pairing-3 as the default', () => {
    expect(fontPairings.map((p) => p.id)).toEqual(Array.from({ length: 8 }, (_, i) => `pairing-${i + 1}`))
    expect(fontPairings[0]).toEqual({ id: 'pairing-1', headingId: 'shippori-mincho', bodyId: 'ibm-plex-sans' })
    expect(fontPairings[7]).toEqual({ id: 'pairing-8', headingId: 'libre-baskerville', bodyId: 'libre-franklin' })
    expect(getFontPairing(DEFAULT_PAIRING_ID)).toEqual({ id: 'pairing-3', headingId: 'newsreader', bodyId: 'source-sans-3' })
  })

  it('maps every font id to the CSS variable its family is loaded under', () => {
    for (const id of FONT_IDS) expect(fontFamily[id]).toBe(`var(--font-${id})`)
  })
})

describe('cardVars', () => {
  it('sets the palette colours and the font pairing as CSS variables, filling unused support colours with the primary', () => {
    expect(cardVars(sampleCard())).toEqual({
      '--color-ground': '#0E1520',
      '--color-ink': '#EEF4F6',
      '--color-primary': '#C8B27A',
      '--color-accent': '#4F6D7A',
      '--color-support-1': '#6B8F71',
      '--color-support-2': '#8C5A2B',
      '--color-support-3': '#C8B27A',
      '--font-heading': 'var(--font-fraunces)',
      '--font-body': 'var(--font-atkinson-hyperlegible)',
    })
  })

  it('defines all three support colours when the palette has none', () => {
    const card = sampleCardWithoutReading()
    const vars = cardVars({ ...card, palette: { ...card.palette, support: [] } }) as Record<string, string>
    expect([vars['--color-support-1'], vars['--color-support-2'], vars['--color-support-3']]).toEqual(['#C8B27A', '#C8B27A', '#C8B27A'])
  })

  it('refuses a card whose font is not one of the curated ones', () => {
    expect(() => cardVars(sampleCard({ fonts: { id: 'x', headingId: 'comic-sans', bodyId: 'karla' } }))).toThrow(/comic-sans/)
  })
})
