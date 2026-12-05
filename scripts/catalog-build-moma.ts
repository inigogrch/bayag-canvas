// pnpm catalog:build:moma
//
// Turns the cache that catalog:fetch:moma fills (.cache/moma/) into the MoMA catalog the app
// serves: data/catalog/moma-modern.json plus one WebP per piece in public/art/, 480 px wide or
// narrower when MoMA's image is. Works offline and is safe to rerun: it rewrites the catalog and
// the images from the cache and removes MoMA images of pieces no longer in the catalog.
//
// Besides images with fewer than three colours, it leaves out pale, colourless works on paper,
// photographs and design (pencil sketches on white paper, typed sheets, faint prints, clear glass
// on a light grey ground), so the MoMA wall reads as modern art on a dark wall. Paintings,
// sculpture and architecture all stay.
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { momaMuseumFields } from '@/lib/art/moma'
import { shuffleWithSeed } from '@/lib/art/seeded-random'
import { artworkSchema, type Artwork } from '@/lib/contracts/artwork'
import { processImage } from './catalog-image'

const CATALOG_ORDER_SEED = 20261205
const THUMB_FILE = /^moma-\d+\.webp$/
// MoMA types the pale rule applies to, and the share of ink below which a work is left out.
// Set by looking at contact sheets of the real works sorted by their ink share.
const PALE_TYPES = new Set(['Design', 'Drawing', 'Print', 'Photograph'])
const MIN_INK_SHARE = 0.1

export interface BuildOptions {
  cacheDir: string
  catalogFile: string
  artDir: string
  log(line: string): void
}

export interface BuildSummary {
  read: number
  kept: number
  // By MoMA's Classification.
  keptByType: Record<string, number>
  dropped: Record<string, number>
  droppedByType: Record<string, number>
  removedImages: number
}

const catalogFileSchema = z.object({ items: z.array(artworkSchema) })
const count = (counts: Record<string, number>, key: string) => (counts[key] = (counts[key] ?? 0) + 1)

export async function buildMomaCatalog({ cacheDir, catalogFile, artDir, log }: BuildOptions): Promise<BuildSummary> {
  const idsFile = path.join(cacheDir, 'ids', 'candidates.json')
  if (!existsSync(idsFile)) throw new Error(`No id list at ${idsFile}: run pnpm catalog:fetch:moma first.`)
  const listed = z.object({ ids: z.array(z.number().int()) }).parse(JSON.parse(await readFile(idsFile, 'utf8'))).ids
  // Worked through in id order, so the catalog never depends on the order of the list.
  const ids = [...new Set(listed)].sort((a, b) => a - b)

  await mkdir(artDir, { recursive: true })
  const dropped: Record<string, number> = {}
  const keptByType: Record<string, number> = {}
  const droppedByType: Record<string, number> = {}
  const items: Artwork[] = []

  for (const id of ids) {
    const recordFile = path.join(cacheDir, 'objects', `${id}.json`)
    if (!existsSync(recordFile)) {
      count(dropped, 'record not fetched yet')
      continue
    }
    let raw
    try {
      raw = JSON.parse(await readFile(recordFile, 'utf8')) as { Classification?: unknown }
    } catch (error) {
      throw new Error(`${recordFile}: ${error instanceof Error ? error.message : error}`)
    }
    const type = typeof raw.Classification === 'string' ? raw.Classification : 'no type'
    const drop = (reason: string) => {
      count(dropped, reason)
      count(droppedByType, type)
    }
    let result
    try {
      result = momaMuseumFields(raw)
    } catch (error) {
      throw new Error(`${recordFile}: ${error instanceof Error ? error.message : error}`)
    }
    if (!result.usable) {
      drop(result.reason)
      continue
    }
    const imageFile = path.join(cacheDir, 'images', `${id}.jpg`)
    if (!existsSync(imageFile)) {
      drop(existsSync(path.join(cacheDir, 'images', `${id}.missing`)) ? 'no image (the museum answered 404)' : 'image not downloaded yet')
      continue
    }
    const thumbName = `moma-${id}.webp`
    const thumbFile = path.join(artDir, thumbName)
    let image
    try {
      image = await processImage(imageFile, thumbFile, { enlarge: false })
    } catch (error) {
      log(`image ${id} could not be read: ${error instanceof Error ? error.message : error}`)
      await rm(thumbFile, { force: true })
      drop('image could not be read')
      continue
    }
    if (image.colors.length < 3) {
      await rm(thumbFile, { force: true })
      drop('fewer than three colours in the image')
      continue
    }
    if (PALE_TYPES.has(type) && image.ink < MIN_INK_SHARE) {
      await rm(thumbFile, { force: true })
      drop('pale and colourless')
      continue
    }
    count(keptByType, type)
    items.push({ ...result.fields, thumb: `/art/${thumbName}`, width: image.width, height: image.height, colors: image.colors })
  }

  const catalog = catalogFileSchema.parse({ items: shuffleWithSeed(items, CATALOG_ORDER_SEED) })
  await mkdir(path.dirname(catalogFile), { recursive: true })
  await writeFile(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`)

  const keep = new Set(items.map((a) => a.thumb.slice('/art/'.length)))
  const stale = (await readdir(artDir)).filter((name) => THUMB_FILE.test(name) && !keep.has(name))
  for (const name of stale) await rm(path.join(artDir, name))

  const droppedCount = Object.values(dropped).reduce((sum, n) => sum + n, 0)
  log(`Read ${ids.length} picked works: kept ${items.length}, dropped ${droppedCount}.`)
  for (const type of new Set([...Object.keys(keptByType), ...Object.keys(droppedByType)])) {
    log(`  ${type}: kept ${keptByType[type] ?? 0}, dropped ${droppedByType[type] ?? 0}`)
  }
  for (const [reason, n] of Object.entries(dropped).sort((a, b) => b[1] - a[1])) log(`  dropped, ${reason}: ${n}`)
  log(`Removed ${stale.length} images of pieces no longer in the catalog.`)
  return { read: ids.length, kept: items.length, keptByType, dropped, droppedByType, removedImages: stale.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.join(import.meta.dirname, '..')
  buildMomaCatalog({
    cacheDir: path.join(root, '.cache', 'moma'),
    catalogFile: path.join(root, 'data', 'catalog', 'moma-modern.json'),
    artDir: path.join(root, 'public', 'art'),
    log: (line) => console.log(line),
  }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
