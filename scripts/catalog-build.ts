// pnpm catalog:build
//
// Turns the cache that catalog:fetch fills (.cache/met/) into the catalog the app serves:
// data/catalog/met-highlights.json plus one 480 px wide WebP per piece in public/art/.
// Works offline and is safe to rerun: it rewrites the catalog and the images from the
// cache and removes images of pieces no longer in the catalog.
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { z } from 'zod'
import { dominantColors } from '@/lib/art/colors'
import { metMuseumFields } from '@/lib/art/met'
import { shuffleWithSeed } from '@/lib/art/seeded-random'
import { artworkSchema, type Artwork } from '@/lib/contracts/artwork'

const THUMB_WIDTH = 480
const THUMB_QUALITY = 70
// Colours are taken from a small copy of the image; that is plenty for the dominant ones.
const COLOR_SAMPLE_SIZE = 96
const CATALOG_ORDER_SEED = 20261205
const THUMB_FILE = /^met-\d+\.webp$/

export interface BuildOptions {
  cacheDir: string
  catalogFile: string
  artDir: string
  log(line: string): void
}

export interface BuildSummary {
  read: number
  kept: number
  dropped: Record<string, number>
  removedImages: number
}

const catalogFileSchema = z.object({ items: z.array(artworkSchema) })

export async function buildCatalog({ cacheDir, catalogFile, artDir, log }: BuildOptions): Promise<BuildSummary> {
  const idsFile = path.join(cacheDir, 'ids', 'highlights.json')
  if (!existsSync(idsFile)) throw new Error(`No id list at ${idsFile}: run pnpm catalog:fetch first.`)
  const listed = z.object({ ids: z.array(z.number().int()) }).parse(JSON.parse(await readFile(idsFile, 'utf8'))).ids
  // Worked through in id order, so the catalog never depends on the order of the list.
  const ids = [...new Set(listed)].sort((a, b) => a - b)

  await mkdir(artDir, { recursive: true })
  const dropped: Record<string, number> = {}
  const drop = (reason: string) => (dropped[reason] = (dropped[reason] ?? 0) + 1)
  const items: Artwork[] = []

  for (const id of ids) {
    const recordFile = path.join(cacheDir, 'objects', `${id}.json`)
    if (!existsSync(recordFile)) {
      drop(existsSync(path.join(cacheDir, 'objects', `${id}.missing`)) ? 'no record (the museum answered 404)' : 'record not fetched yet')
      continue
    }
    let result
    try {
      result = metMuseumFields(JSON.parse(await readFile(recordFile, 'utf8')))
    } catch (error) {
      throw new Error(`${recordFile}: ${error instanceof Error ? error.message : error}`)
    }
    if (!result.usable) {
      drop(result.reason)
      continue
    }
    const imageFile = path.join(cacheDir, 'images', `${id}.jpg`)
    if (!existsSync(imageFile)) {
      drop('image not downloaded yet')
      continue
    }
    const thumbName = `met-${id}.webp`
    let image
    try {
      image = await processImage(imageFile, path.join(artDir, thumbName))
    } catch (error) {
      log(`image ${id} could not be read: ${error instanceof Error ? error.message : error}`)
      await rm(path.join(artDir, thumbName), { force: true })
      drop('image could not be read')
      continue
    }
    if (image.colors.length < 3) {
      await rm(path.join(artDir, thumbName), { force: true })
      drop('fewer than three colours in the image')
      continue
    }
    items.push({ ...result.fields, thumb: `/art/${thumbName}`, ...image })
  }

  const catalog = catalogFileSchema.parse({ items: shuffleWithSeed(items, CATALOG_ORDER_SEED) })
  await mkdir(path.dirname(catalogFile), { recursive: true })
  await writeFile(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`)

  const keep = new Set(items.map((a) => a.thumb.slice('/art/'.length)))
  const stale = (await readdir(artDir)).filter((name) => THUMB_FILE.test(name) && !keep.has(name))
  for (const name of stale) await rm(path.join(artDir, name))

  const droppedCount = Object.values(dropped).reduce((sum, n) => sum + n, 0)
  log(`Read ${ids.length} highlights: kept ${items.length}, dropped ${droppedCount}.`)
  for (const [reason, count] of Object.entries(dropped).sort((a, b) => b[1] - a[1])) log(`  dropped, ${reason}: ${count}`)
  log(`Removed ${stale.length} images of pieces no longer in the catalog.`)
  return { read: ids.length, kept: items.length, dropped, removedImages: stale.length }
}

// Writes the piece's WebP and reads its pixel size and dominant colours.
async function processImage(source: string, thumbFile: string) {
  const meta = await sharp(source).metadata()
  const { width, height } = meta.autoOrient
  const sample = await sharp(source)
    .autoOrient()
    .resize(COLOR_SAMPLE_SIZE, COLOR_SAMPLE_SIZE, { fit: 'inside' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const colors = dominantColors(sample.data, sample.info.channels)
  await sharp(source).autoOrient().resize({ width: THUMB_WIDTH }).webp({ quality: THUMB_QUALITY }).toFile(thumbFile)
  return { width, height, colors }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.join(import.meta.dirname, '..')
  buildCatalog({
    cacheDir: path.join(root, '.cache', 'met'),
    catalogFile: path.join(root, 'data', 'catalog', 'met-highlights.json'),
    artDir: path.join(root, 'public', 'art'),
    log: (line) => console.log(line),
  }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
