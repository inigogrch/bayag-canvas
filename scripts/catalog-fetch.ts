// pnpm catalog:fetch
//
// Slowly collects the Met's highlighted works and their images into a local cache, for
// catalog:build to turn into the catalog the app serves. Safe to stop and run again:
// anything already in the cache is skipped.
//
// Cache layout, under .cache/met/:
//   ids/highlights.json   { query, total, ids }   ids in an order fixed by a seed
//   objects/<id>.json     the raw object record
//   objects/<id>.missing  empty marker: the museum answered 404 for this record
//   images/<id>.jpg       the record's primaryImageSmall, for public-domain records that have one
//
// The Met answers bursts of requests with a bot-challenge page (HTTP 403), so this sends
// one request at a time per host, about one a second. On anything other than 200 or 404
// it waits 90 seconds and tries the same item again; after 8 tries in a row it stops.
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { metMuseumFields } from '@/lib/art/met'
import { shuffleWithSeed } from '@/lib/art/seeded-random'
import { isJpeg, isJson, politeGetter, save } from './polite-fetch'

const API = 'https://collectionapi.metmuseum.org/public/collection'
const QUERY = 'isHighlight=true&hasImages=true'
const SEARCH_PAGE_SIZE = 500
const ID_ORDER_SEED = 20261205

export interface HarvestOptions {
  cacheDir: string
  fetch: typeof fetch
  sleep(ms: number): Promise<void>
  now(): number
  log(line: string): void
}

export async function harvest({ cacheDir, fetch, sleep, now, log }: HarvestOptions): Promise<void> {
  const dirs = { ids: path.join(cacheDir, 'ids'), objects: path.join(cacheDir, 'objects'), images: path.join(cacheDir, 'images') }
  for (const dir of Object.values(dirs)) await mkdir(dir, { recursive: true })

  const get = politeGetter({ fetch, sleep, now, log, command: 'catalog:fetch' })

  async function highlightIds(): Promise<number[]> {
    const file = path.join(dirs.ids, 'highlights.json')
    if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8')).ids

    const ids: number[] = []
    let total: number | null = null
    for (let offset = 0; ; offset += SEARCH_PAGE_SIZE) {
      const url = `${API}/v1.1/search?${QUERY}&limit=${SEARCH_PAGE_SIZE}&offset=${offset}`
      const body = await get(url, isJson, `ids at offset ${offset}`)
      if (body === 'missing') throw new Error(`The search for highlights answered 404 at offset ${offset}`)
      const page = JSON.parse(body.toString('utf8')) as { total?: number; objectIDs?: number[] | null }
      total = page.total ?? null
      ids.push(...(page.objectIDs ?? []))
      if ((page.objectIDs ?? []).length < SEARCH_PAGE_SIZE) break
    }
    // Shuffled so that a harvest stopped part way still covers the whole collection.
    const unique = shuffleWithSeed([...new Set(ids)], ID_ORDER_SEED)
    await save(file, JSON.stringify({ query: QUERY, total, ids: unique }))
    log(`ids: ${unique.length} collected, search total ${total}`)
    return unique
  }

  const ids = await highlightIds()
  let fetched = 0
  for (const id of ids) {
    const recordFile = path.join(dirs.objects, `${id}.json`)
    const missingFile = path.join(dirs.objects, `${id}.missing`)
    if (!existsSync(recordFile) && !existsSync(missingFile)) {
      const body = await get(`${API}/v1/objects/${id}`, isJson, `object ${id}`)
      if (body === 'missing') await save(missingFile, '')
      else await save(recordFile, body)
      if (++fetched % 100 === 0) log(`objects: ${fetched} fetched this run`)
    }
    if (!existsSync(recordFile)) continue

    const imageFile = path.join(dirs.images, `${id}.jpg`)
    if (existsSync(imageFile)) continue
    let result
    try {
      result = metMuseumFields(JSON.parse(await readFile(recordFile, 'utf8')))
    } catch (error) {
      throw new Error(
        `${recordFile}: ${error instanceof Error ? error.message : error}. Delete this file and run catalog:fetch again.`,
      )
    }
    if (!result.usable) continue
    const image = await get(new URL(result.fields.imageSmall).href, isJpeg, `image ${id}`)
    if (image === 'missing') log(`image ${id}: the museum answered 404`)
    else await save(imageFile, image)
  }
  log(`done: ${ids.length} highlights, ${fetched} records fetched this run`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  harvest({
    cacheDir: path.join(import.meta.dirname, '..', '.cache', 'met'),
    fetch,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: Date.now,
    log: (line) => console.log(`${new Date().toTimeString().slice(0, 8)} ${line}`),
  }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
