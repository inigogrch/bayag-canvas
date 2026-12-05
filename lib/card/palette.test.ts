import { describe, expect, it } from 'vitest'
import type { Artwork } from '@/lib/contracts/artwork'
import type { PaletteColor } from '@/lib/contracts/taste-card'
import { artworks, sampleArtwork } from '@/tests/fixtures/artworks'
import { contrastRatio, hueGap, toOklch } from './color'
import { GROUND_DARK_MAX, GROUND_LIGHT_MIN, buildPalette } from './palette'

// Every non-empty subset of up to five of the six sample pieces, in fixture order.
function subsets(pieces: readonly Artwork[]): Artwork[][] {
  const out: Artwork[][] = []
  for (let mask = 1; mask < 1 << pieces.length; mask++) {
    const set = pieces.filter((_, i) => mask & (1 << i))
    if (set.length <= 5) out.push(set)
  }
  return out
}

const pale = (n: number, colors: string[]) => sampleArtwork(n, { colors })
const fivePale = [
  pale(1, ['#F4EFE6', '#E9DFC9', '#DCCFB4']),
  pale(2, ['#EAF2F8', '#D6E6F0', '#C9DCE8']),
  pale(3, ['#F7E8EC', '#EED3DA', '#E3C2CB']),
  pale(4, ['#EEF5E9', '#DDEBD3', '#CFE0C2']),
  pale(5, ['#F5F0FA', '#E6DCF2', '#D9CCEA']),
]
const fiveDeep = [
  pale(1, ['#0B0C10', '#1F2833', '#2A1B12']),
  pale(2, ['#14213D', '#1B263B', '#0D1B2A']),
  pale(3, ['#3A0F14', '#2B1D0E', '#1E3B2F']),
  pale(4, ['#241B35', '#3E3355', '#101820']),
  pale(5, ['#2F1B25', '#1A1423', '#372549']),
]
// Every colour sits in the middle, so neither end reads on the other without being pushed.
const midTones = [pale(7, ['#777777', '#7A6F66', '#6E7A80']), pale(8, ['#808080', '#75808A', '#8A7A70'])]

// The colour is one of its piece's own colours, letter for letter.
function isExactPieceColor(color: PaletteColor, pieces: readonly Artwork[]): boolean {
  const piece = pieces.find((p) => p.id === color.fromPieceId)
  return !!piece && piece.colors.some((c) => c.toUpperCase() === color.hex.toUpperCase())
}

// The colour keeps the hue of one of its piece's colours. A near-grey result has no hue left to
// measure (pushing a colour close to black or white squeezes its chroma), so only its piece is checked.
function keepsHueOfItsPiece(color: PaletteColor, pieces: readonly Artwork[]): boolean {
  const piece = pieces.find((p) => p.id === color.fromPieceId)
  if (!piece) return false
  const own = toOklch(color.hex)
  if (own.c < 0.02) return true
  return piece.colors.some((c) => {
    const source = toOklch(c)
    return source.c >= 0.02 && hueGap(own.h, source.h) <= 8
  })
}

describe('colour measures', () => {
  it('measures contrast and lightness the standard way', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5)
    expect(toOklch('#FFFFFF').l).toBeCloseTo(1, 3)
    expect(toOklch('#000000').l).toBeCloseTo(0, 3)
  })
})

describe('buildPalette', () => {
  const cases = [...subsets(artworks), fivePale, fiveDeep, midTones, [midTones[0]]]

  it('always gives ink that reads on the ground at 4.5:1 or better, on a dark or a light card', () => {
    for (const mode of ['dark', 'light'] as const) {
      for (const pieces of cases) {
        const { ground, ink } = buildPalette(pieces, mode)
        expect(contrastRatio(ink.hex, ground.hex), `${mode}: ${pieces.map((p) => p.id).join(', ')}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('keeps a dark card properly dark even when all five pieces are pale', () => {
    const { ground } = buildPalette(fivePale, 'dark')
    expect(toOklch(ground.hex).l).toBeLessThanOrEqual(GROUND_DARK_MAX + 0.005)
  })

  it('keeps a light card properly light even when all five pieces are deep', () => {
    const { ground } = buildPalette(fiveDeep, 'light')
    expect(toOklch(ground.hex).l).toBeGreaterThanOrEqual(GROUND_LIGHT_MIN - 0.005)
  })

  it('leaves an already dark ground as the piece colour itself', () => {
    const pieces = [sampleArtwork(1), sampleArtwork(2, { colors: ['#806040', '#120A08', '#D0B090'] })]
    expect(buildPalette(pieces, 'dark').ground).toEqual({ hex: '#120A08', fromPieceId: 'met-2' })
  })

  it('takes primary, accent and support exactly from the pieces, and ground and ink keep the hue of one', () => {
    for (const mode of ['dark', 'light'] as const) {
      for (const pieces of cases) {
        const palette = buildPalette(pieces, mode)
        const label = `${mode}: ${pieces.map((p) => p.id).join(', ')}`
        for (const color of [palette.primary, palette.accent, ...palette.support]) {
          expect(isExactPieceColor(color, pieces), `${label} ${color.hex}`).toBe(true)
        }
        expect(palette.support.length).toBeLessThanOrEqual(3)
        expect(keepsHueOfItsPiece(palette.ground, pieces), `${label} ground ${palette.ground.hex}`).toBe(true)
        expect(keepsHueOfItsPiece(palette.ink, pieces), `${label} ink ${palette.ink.hex}`).toBe(true)
      }
    }
  })

  it('makes the most chromatic colour the primary and picks an accent well apart in hue', () => {
    const pieces = [
      sampleArtwork(1, { colors: ['#101010', '#F0F0F0', '#E02020', '#C04040'] }),
      sampleArtwork(2, { colors: ['#3060B0', '#808080', '#E8E8E8'] }),
    ]
    const { primary, accent } = buildPalette(pieces, 'dark')
    expect(primary).toEqual({ hex: '#E02020', fromPieceId: 'met-1' })
    // Not the brick red, which is nearly the primary's hue.
    expect(accent).toEqual({ hex: '#3060B0', fromPieceId: 'met-2' })
  })

  // Muted sets like most museum pieces: warm greys, browns and a near-black, nothing 60 degrees from the primary.
  it('keeps the accent chromatic when the pieces offer a chromatic colour, even with no strong contrast in hue', () => {
    const pieces = [
      sampleArtwork(1, { colors: ['#BABAB7', '#ABAAA6', '#9C9994', '#7F7A73'] }),
      sampleArtwork(2, { colors: ['#6B4F3A', '#8A6E55', '#7D6A5C', '#75808A', '#161412'] }),
    ]
    const { primary, accent } = buildPalette(pieces, 'dark')
    expect(primary.hex).toBe('#8A6E55')
    // Not the blue-grey #75808A, whose hue is far off but which reads as grey.
    expect(accent).toEqual({ hex: '#6B4F3A', fromPieceId: 'met-2' })
    expect(toOklch(accent.hex).c).toBeGreaterThanOrEqual(0.03)
  })

  it('skips an accent that cannot be told from the ground while another colour can', () => {
    const pieces = [
      sampleArtwork(1, { colors: ['#8A4A2A', '#A89880', '#C8C4BC'] }),
      sampleArtwork(2, { colors: ['#1F2A3D', '#141210', '#7A7570'] }),
    ]
    const { ground, accent } = buildPalette(pieces, 'dark')
    // Not the dark navy #1F2A3D: well apart in hue, but nearly the colour of the ground.
    expect(accent).toEqual({ hex: '#A89880', fromPieceId: 'met-1' })
    expect(contrastRatio(accent.hex, ground.hex)).toBeGreaterThanOrEqual(1.5)
  })

  it('settles for a near-grey accent only when every colour left is near-grey', () => {
    const pieces = [sampleArtwork(1, { colors: ['#161412', '#8A6E55', '#BABAB7', '#9C9994', '#7F7A73', '#D5D5D3'] })]
    const { accent } = buildPalette(pieces, 'dark')
    expect(accent).toEqual({ hex: '#BABAB7', fromPieceId: 'met-1' })
    expect(toOklch(accent.hex).c).toBeLessThan(0.03)
  })

  // Two muted museum pieces where nothing is 60 degrees from the primary, and met-2's tan is a near-copy of it.
  it('does not take a near-copy of the primary as the accent while another chromatic colour is left', () => {
    const pieces = [
      sampleArtwork(1, { colors: ['#393331', '#665546', '#0C0B0B', '#9B7B57', '#CBB092'] }),
      sampleArtwork(2, { colors: ['#C9C9C9', '#9C8762', '#584133', '#86827F'] }),
    ]
    const { primary, accent } = buildPalette(pieces, 'dark')
    expect(primary).toEqual({ hex: '#9B7B57', fromPieceId: 'met-1' })
    // Not the tan #9C8762, which is all but the primary's own colour.
    expect(accent).toEqual({ hex: '#584133', fromPieceId: 'met-2' })
  })

  it('does not make a colour the primary when it disappears into the ground while another can be seen', () => {
    const pieces = [sampleArtwork(1, { colors: ['#0A0908', '#5B0A04', '#8A6E55', '#6B4F3A', '#E8E0D0'] })]
    const { ground, primary, accent } = buildPalette(pieces, 'dark')
    expect(ground.hex).toBe('#0A0908')
    // Not the deep red #5B0A04: the most chromatic colour, but nearly the colour of the near-black ground.
    expect(primary).toEqual({ hex: '#8A6E55', fromPieceId: 'met-1' })
    expect(accent).toEqual({ hex: '#6B4F3A', fromPieceId: 'met-1' })
    expect(contrastRatio(primary.hex, ground.hex)).toBeGreaterThanOrEqual(1.5)
  })

  it('gives the same palette for the same pieces', () => {
    const pieces = [sampleArtwork(4), sampleArtwork(6), sampleArtwork(2)]
    expect(buildPalette(pieces, 'dark')).toEqual(buildPalette(structuredClone(pieces), 'dark'))
  })
})
