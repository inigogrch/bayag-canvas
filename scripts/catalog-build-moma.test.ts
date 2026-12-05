import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { artworkSchema } from '@/lib/contracts/artwork'
import { buildMomaCatalog } from './catalog-build-moma'

const fixtures = path.join(__dirname, '../tests/fixtures/moma')
const fixture = (id: number) => JSON.parse(readFileSync(path.join(fixtures, `${id}.json`), 'utf8')) as Record<string, unknown>
// A usable record (Paul Klee, 1929) under another id.
const work = (id: number, changes: Record<string, unknown> = {}) => JSON.stringify({ ...fixture(34854), ObjectID: id, ...changes })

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

const RED: Rgb = [200, 40, 40]
const BLUE: Rgb = [30, 60, 170]
const CREAM: Rgb = [235, 225, 190]
// Like a pencil sketch: white paper and faint grey lines, nothing dark.
const PALE: [Rgb, Rgb, Rgb] = [
  [250, 250, 246],
  [232, 230, 225],
  [215, 213, 208],
]
// Like a strong black print in a wide white mount: mostly bare paper, but a sixth is solid black.
const MOUNTED: [Rgb, Rgb, Rgb] = [
  [250, 250, 246],
  [244, 242, 236],
  [20, 20, 20],
]

let root: string
let cacheDir: string
let catalogFile: string
let artDir: string

const put = (rel: string, body: string | Buffer) => writeFileSync(path.join(cacheDir, rel), body)

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'moma-build-'))
  cacheDir = path.join(root, 'cache')
  catalogFile = path.join(root, 'catalog.json')
  artDir = path.join(root, 'art')
  for (const dir of ['ids', 'objects', 'images']) mkdirSync(path.join(cacheDir, dir), { recursive: true })
  mkdirSync(artDir)

  put('ids/candidates.json', JSON.stringify({ ids: [8, 7, 6, 5, 4, 3, 2, 1] }))
  put('objects/1.json', work(1))
  put('images/1.jpg', await bandedJpeg(600, 400, [RED, BLUE, CREAM]))
  // A pale painting stays: the pale rule is only for works on paper, photographs and design.
  put('objects/2.json', work(2, { Title: 'Pale painting' }))
  put('images/2.jpg', await bandedJpeg(600, 400, PALE))
  put('objects/3.json', work(3, { Title: 'Pale print', Classification: 'Print' }))
  put('images/3.jpg', await bandedJpeg(600, 400, PALE))
  // A strong print narrower than a thumbnail keeps its own width.
  put('objects/4.json', work(4, { Title: 'Small print', Classification: 'Print' }))
  put('images/4.jpg', await bandedJpeg(300, 200, [BLUE, CREAM, RED]))
  put('objects/5.json', JSON.stringify({ ...fixture(4), ObjectID: 5 }))
  put('objects/6.json', work(6))
  put('images/6.missing', '')
  // 7: record cached, image not downloaded yet.
  put('objects/7.json', work(7))
  // Bare paper all round, but the print itself is strong: it stays.
  put('objects/8.json', work(8, { Title: 'Mounted woodcut', Classification: 'Print' }))
  put('images/8.jpg', await bandedJpeg(600, 400, MOUNTED))

  writeFileSync(path.join(artDir, 'moma-999.webp'), 'a piece no longer in the catalog')
  writeFileSync(path.join(artDir, 'met-1.webp'), 'a piece of the other museum')
  writeFileSync(path.join(artDir, 'keep.txt'), 'not a catalog image')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const run = () => buildMomaCatalog({ cacheDir, catalogFile, artDir, log: () => {} })

describe('buildMomaCatalog', () => {
  it('keeps usable works with a cached image, leaves out faint works on bare paper, and says why per type and reason', async () => {
    const summary = await run()

    const catalog = z.object({ items: z.array(artworkSchema) }).parse(JSON.parse(readFileSync(catalogFile, 'utf8')))
    expect(catalog.items.map((a) => a.id).sort()).toEqual(['moma-1', 'moma-2', 'moma-4', 'moma-8'])
    expect(summary).toEqual({
      read: 8,
      kept: 4,
      keptByType: { Painting: 2, Print: 2 },
      dropped: {
        'artist not known to have died by 1955': 1,
        'no image (the museum answered 404)': 1,
        'image not downloaded yet': 1,
        'pale and colourless': 1,
      },
      droppedByType: { Architecture: 1, Painting: 2, Print: 1 },
      removedImages: 1,
    })
    expect(catalog.items.find((a) => a.id === 'moma-1')).toMatchObject({
      source: 'moma',
      kind: 'painting',
      thumb: '/art/moma-1.webp',
      width: 600,
      height: 400,
    })
    expect(catalog.items.find((a) => a.id === 'moma-4')).toMatchObject({ kind: 'paper', width: 300, height: 200 })
  })

  it('never enlarges a small image and removes only its own stale images', async () => {
    await run()

    expect(readdirSync(artDir).sort()).toEqual(['keep.txt', 'met-1.webp', 'moma-1.webp', 'moma-2.webp', 'moma-4.webp', 'moma-8.webp'])
    expect(await sharp(path.join(artDir, 'moma-1.webp')).metadata()).toMatchObject({ format: 'webp', width: 480 })
    expect(await sharp(path.join(artDir, 'moma-4.webp')).metadata()).toMatchObject({ format: 'webp', width: 300 })
  })

  it('gives the same catalog and images when run again', async () => {
    await run()
    const json = readFileSync(catalogFile)
    const image = readFileSync(path.join(artDir, 'moma-1.webp'))

    await run()
    expect(readFileSync(catalogFile)).toEqual(json)
    expect(readFileSync(path.join(artDir, 'moma-1.webp'))).toEqual(image)
  })
})
