// pnpm catalog:fetch:moma
//
// Picks early modern works from MoMA's open collection records and slowly downloads their
// images into a local cache, for catalog:build:moma to turn into the MoMA catalog. Safe to
// stop and run again: anything already in the cache is skipped.
//
// Cache layout, under .cache/moma/:
//   Artworks.json          MoMA's records file, downloaded once from its GitHub repository
//   ids/candidates.json    { usable, ids }   the picked works, in the order they are fetched
//   objects/<id>.json      the work's record, copied out of Artworks.json
//   images/<id>.jpg        the record's ImageURL
//   images/<id>.missing    empty marker: MoMA answered 404 for this image
//
// The pick is taken again on every run, from the records file, by the rule in lib/art/moma.ts,
// capped per type and artist so that no one artist fills the wall: within one artist and type,
// works on view come first, then the lowest object id.
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { momaMuseumFields } from '@/lib/art/moma'
import { isJpeg, politeGetter, save } from './polite-fetch'

export const RECORDS_URL = 'https://media.githubusercontent.com/media/MuseumofModernArt/collection/main/Artworks.json'
// The records file is about 145 MB.
const RECORDS_TIMEOUT_MS = 15 * 60_000
const USER_AGENT = 'catalog-research/0.1'

// How many works of each type one artist may have; also the order types are fetched in.
const CAPS = new Map([
  ['Painting', 10],
  ['Design', 10],
  ['Sculpture', 10],
  ['Architecture', 10],
  ['Drawing', 5],
  ['Print', 3],
  ['Photograph', 2],
])
const TYPE_ORDER = [...CAPS.keys()]

export interface HarvestOptions {
  cacheDir: string
  fetch: typeof fetch
  sleep(ms: number): Promise<void>
  now(): number
  log(line: string): void
}

export interface Candidate {
  id: number
  type: string
  artist: string
  onView: boolean
  imageUrl: string
  record: unknown
}

const isJsonList = (body: Buffer) => body.subarray(0, 1).toString() === '['

// The usable works, at most CAPS[type] per artist and type, in fetch order.
export function pickCandidates(records: unknown[]): { usable: number; picked: Candidate[] } {
  const usable: Candidate[] = []
  records.forEach((record, index) => {
    let result
    try {
      result = momaMuseumFields(record)
    } catch (error) {
      throw new Error(`Record ${index} of Artworks.json: ${error instanceof Error ? error.message : error}`)
    }
    if (!result.usable) return
    const { fields } = result
    const onView = (record as { OnView?: unknown }).OnView
    usable.push({
      id: Number(fields.sourceId),
      type: fields.classification ?? '',
      artist: fields.artist ?? '',
      onView: typeof onView === 'string' && onView.trim() !== '',
      imageUrl: fields.imageSmall,
      record,
    })
  })

  usable.sort(
    (a, b) =>
      a.type.localeCompare(b.type) || a.artist.localeCompare(b.artist) || Number(b.onView) - Number(a.onView) || a.id - b.id,
  )
  const taken = new Map<string, number>()
  const picked = usable.filter(({ type, artist }) => {
    const key = `${type}\n${artist}`
    const count = taken.get(key) ?? 0
    if (count >= (CAPS.get(type) ?? 0)) return false
    taken.set(key, count + 1)
    return true
  })
  picked.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.id - b.id)
  return { usable: usable.length, picked }
}

export async function harvestMoma({ cacheDir, fetch, sleep, now, log }: HarvestOptions): Promise<void> {
  const dirs = { ids: path.join(cacheDir, 'ids'), objects: path.join(cacheDir, 'objects'), images: path.join(cacheDir, 'images') }
  for (const dir of Object.values(dirs)) await mkdir(dir, { recursive: true })

  const get = politeGetter({ fetch, sleep, now, log, command: 'catalog:fetch:moma', headers: { 'User-Agent': USER_AGENT } })

  const recordsFile = path.join(cacheDir, 'Artworks.json')
  if (!existsSync(recordsFile)) {
    log(`records: downloading ${RECORDS_URL}`)
    const body = await get(RECORDS_URL, isJsonList, 'records file', RECORDS_TIMEOUT_MS)
    if (body === 'missing') throw new Error(`MoMA's records file answered 404 at ${RECORDS_URL}`)
    await save(recordsFile, body)
  }
  const records = JSON.parse(await readFile(recordsFile, 'utf8')) as unknown
  if (!Array.isArray(records)) throw new Error(`${recordsFile} is not a list of records. Delete it and run catalog:fetch:moma again.`)

  const { usable, picked } = pickCandidates(records)
  await save(path.join(dirs.ids, 'candidates.json'), JSON.stringify({ usable, ids: picked.map((c) => c.id) }))
  // Copied every run, so the records always match the file the pick was taken from.
  for (const { id, record } of picked) await save(path.join(dirs.objects, `${id}.json`), JSON.stringify(record))
  log(`picked ${picked.length} of ${usable} usable works`)

  let fetched = 0
  for (const { id, imageUrl } of picked) {
    const imageFile = path.join(dirs.images, `${id}.jpg`)
    const missingFile = path.join(dirs.images, `${id}.missing`)
    if (existsSync(imageFile) || existsSync(missingFile)) continue
    const image = await get(new URL(imageUrl).href, isJpeg, `image ${id}`)
    if (image === 'missing') {
      log(`image ${id}: MoMA answered 404`)
      await save(missingFile, '')
    } else await save(imageFile, image)
    if (++fetched % 100 === 0) log(`images: ${fetched} fetched this run`)
  }
  log(`done: ${picked.length} works picked, ${fetched} images fetched this run`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  harvestMoma({
    cacheDir: path.join(import.meta.dirname, '..', '.cache', 'moma'),
    fetch,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: Date.now,
    log: (line) => console.log(`${new Date().toTimeString().slice(0, 8)} ${line}`),
  }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
