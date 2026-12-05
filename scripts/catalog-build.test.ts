import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { artworkSchema } from '@/lib/contracts/artwork'
import { buildCatalog } from './catalog-build'

const fixtures = path.join(__dirname, '../tests/fixtures/met')
const record = (name: string, changes: Record<string, unknown>) =>
  JSON.stringify({ ...JSON.parse(readFileSync(path.join(fixtures, name), 'utf8')), ...changes })

type Rgb = [number, number, number]

// A JPEG of three horizontal bands: half, a third and a sixth of the height.
function bandedJpeg(width: number, height: number, [a, b, c]: [Rgb, Rgb, Rgb]) {
  const data = Buffer.alloc(width * height * 3)
  for (let y = 0; y < height; y++) {
    const color = y < height / 2 ? a : y < (height * 5) / 6 ? b : c
    for (let x = 0; x < width; x++) data.set(color, (y * width + x) * 3)
  }
  return sharp(data, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer()
}

const hexToRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const near = (hex: string, rgb: Rgb) => hexToRgb(hex).every((v, i) => Math.abs(v - rgb[i]) <= 12)

const RED: Rgb = [200, 40, 40]
const BLUE: Rgb = [30, 60, 170]
const CREAM: Rgb = [235, 225, 190]

let root: string
let cacheDir: string
let catalogFile: string
let artDir: string

const put = (rel: string, body: string | Buffer) => writeFileSync(path.join(cacheDir, rel), body)

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'met-build-'))
  cacheDir = path.join(root, 'cache')
  catalogFile = path.join(root, 'catalog.json')
  artDir = path.join(root, 'art')
  for (const dir of ['ids', 'objects', 'images']) mkdirSync(path.join(cacheDir, dir), { recursive: true })
  mkdirSync(artDir)

  put('ids/highlights.json', JSON.stringify({ query: 'q', total: 8, ids: [8, 7, 6, 5, 4, 3, 2, 1] }))
  put('objects/1.json', record('10065.json', { objectID: 1 }))
  put('images/1.jpg', await bandedJpeg(600, 400, [RED, BLUE, CREAM]))
  put('objects/2.json', record('107375.json', { objectID: 2 }))
  put('images/2.jpg', await bandedJpeg(300, 500, [CREAM, RED, BLUE]))
  put('objects/3.json', record('491978.json', { objectID: 3 }))
  put('objects/4.missing', '')
  // 5: not fetched yet. 6: its image is still downloading.
  put('objects/6.json', record('10065.json', { objectID: 6, title: 'Another' }))
  put('images/6.jpg.part', Buffer.from([0xff, 0xd8]))
  // 7: another object with the same title, artist and date as 1, kept as a piece of its own.
  put('objects/7.json', record('10065.json', { objectID: 7 }))
  put('images/7.jpg', await bandedJpeg(600, 400, [BLUE, RED, CREAM]))
  put('objects/8.json', record('10065.json', { objectID: 8, title: 'Broken' }))
  put('images/8.jpg', Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]))

  writeFileSync(path.join(artDir, 'met-999.webp'), 'a piece no longer in the catalog')
  writeFileSync(path.join(artDir, 'keep.txt'), 'not a catalog image')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const run = () => buildCatalog({ cacheDir, catalogFile, artDir, log: () => {} })

describe('buildCatalog', () => {
  it('keeps public-domain records with a cached image and says why the rest were dropped', async () => {
    const summary = await run()

    const catalog = z.object({ items: z.array(artworkSchema) }).parse(JSON.parse(readFileSync(catalogFile, 'utf8')))
    expect(catalog.items.map((a) => a.id).sort()).toEqual(['met-1', 'met-2', 'met-7'])
    expect(summary).toEqual({
      read: 8,
      kept: 3,
      dropped: {
        'not public domain': 1,
        'no record (the museum answered 404)': 1,
        'record not fetched yet': 1,
        'image not downloaded yet': 1,
        'image could not be read': 1,
      },
      removedImages: 1,
    })

    const first = catalog.items.find((a) => a.id === 'met-1')!
    expect(first).toMatchObject({ title: 'Repose', thumb: '/art/met-1.webp', width: 600, height: 400 })
    expect(near(first.colors[0], RED)).toBe(true)
    expect(near(first.colors[1], BLUE)).toBe(true)
    expect(near(first.colors[2], CREAM)).toBe(true)
    expect(catalog.items.find((a) => a.id === 'met-2')).toMatchObject({ width: 300, height: 500 })
  })

  it('writes a 480 px wide WebP per piece and removes images of pieces no longer in the catalog', async () => {
    await run()

    expect(readdirSync(artDir).sort()).toEqual(['keep.txt', 'met-1.webp', 'met-2.webp', 'met-7.webp'])
    for (const name of ['met-1.webp', 'met-2.webp', 'met-7.webp']) {
      const meta = await sharp(path.join(artDir, name)).metadata()
      expect(meta).toMatchObject({ format: 'webp', width: 480 })
    }
  })

  it('drops a piece whose image holds fewer than three colours and leaves no image of it', async () => {
    put('ids/highlights.json', JSON.stringify({ query: 'q', total: 2, ids: [1, 21] }))
    put('objects/21.json', record('10065.json', { objectID: 21, title: 'Flat' }))
    put('images/21.jpg', await bandedJpeg(300, 300, [BLUE, BLUE, BLUE]))

    const summary = await run()

    expect(summary).toMatchObject({ kept: 1, dropped: { 'fewer than three colours in the image': 1 } })
    expect(readdirSync(artDir).sort()).toEqual(['keep.txt', 'met-1.webp'])
  })

  it('gives the same catalog and images when run again', async () => {
    await run()
    const json = readFileSync(catalogFile)
    const image = readFileSync(path.join(artDir, 'met-1.webp'))

    await run()
    expect(readFileSync(catalogFile)).toEqual(json)
    expect(readFileSync(path.join(artDir, 'met-1.webp'))).toEqual(image)
  })
})
