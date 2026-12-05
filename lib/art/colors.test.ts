import { describe, expect, it } from 'vitest'
import { dominantColors } from './colors'

// Builds raw pixels from [r, g, b, count] runs, `channels` bytes per pixel.
function pixels(runs: [number, number, number, number][], channels = 3): Uint8Array {
  const total = runs.reduce((sum, run) => sum + run[3], 0)
  const data = new Uint8Array(total * channels)
  let at = 0
  for (const [r, g, b, count] of runs) {
    for (let i = 0; i < count; i++) {
      data.set(channels === 4 ? [r, g, b, 255] : [r, g, b], at)
      at += channels
    }
  }
  return data
}

describe('dominantColors', () => {
  it('finds the colours of the pixels, most prominent first', () => {
    const data = pixels([
      [0x20, 0x40, 0xa0, 300],
      [0xc0, 0x30, 0x30, 500],
      [0x30, 0xa0, 0x40, 200],
    ])
    expect(dominantColors(data, 3)).toEqual(['#C03030', '#2040A0', '#30A040'])
  })

  it('reads pixels that carry an alpha channel', () => {
    const data = pixels(
      [
        [0xff, 0xff, 0xff, 50],
        [0x00, 0x00, 0x00, 30],
        [0x80, 0x80, 0x00, 20],
      ],
      4,
    )
    expect(dominantColors(data, 4)).toEqual(['#FFFFFF', '#000000', '#808000'])
  })

  it('gives three to six colours for a busy picture, the same ones every time', () => {
    const data = new Uint8Array(64 * 64 * 3)
    for (let i = 0; i < 64 * 64; i++) {
      const x = i % 64
      const y = Math.floor(i / 64)
      data.set([x * 4, y * 4, (x * y) % 256], i * 3)
    }
    const colors = dominantColors(data, 3)
    expect(colors.length).toBeGreaterThanOrEqual(3)
    expect(colors.length).toBeLessThanOrEqual(6)
    for (const color of colors) expect(color).toMatch(/^#[0-9A-F]{6}$/)
    expect(new Set(colors).size).toBe(colors.length)
    expect(dominantColors(data, 3)).toEqual(colors)
  })

  it('never returns more colours than the picture holds', () => {
    const data = pixels([
      [10, 10, 10, 90],
      [240, 240, 240, 10],
    ])
    expect(dominantColors(data, 3)).toEqual(['#0A0A0A', '#F0F0F0'])
  })
})
