// The fetching half that catalog:fetch and catalog:fetch:moma share: one request at a time per
// host, about one a second, waiting out blocks, and writing files so a stopped run leaves
// nothing half written.
//
// Museums answer bursts of requests with a bot-challenge page (HTTP 403 or 429, or an HTML body
// sent with HTTP 200). On anything other than 200 with the expected body, or 404, this waits
// 90 seconds and tries the same item again; after 8 tries in a row it stops.
import { rename, writeFile } from 'node:fs/promises'

const PACE_MS = 1000
const BLOCKED_WAIT_MS = 90_000
const MAX_TRIES = 8
const REQUEST_TIMEOUT_MS = 40_000

export interface PoliteFetchOptions {
  fetch: typeof fetch
  sleep(ms: number): Promise<void>
  now(): number
  log(line: string): void
  // The command to run again after a stop, named in the error.
  command: string
  headers?: Record<string, string>
}

export const isJson = (body: Buffer) => body.subarray(0, 1).toString() === '{'
export const isJpeg = (body: Buffer) => body[0] === 0xff && body[1] === 0xd8

// Returns get(url, accept, what): the body, or 'missing' on a 404.
export function politeGetter({ fetch, sleep, now, log, command, headers }: PoliteFetchOptions) {
  const lastRequestAt = new Map<string, number>()

  return async function get(
    url: string,
    accept: (body: Buffer) => boolean,
    what: string,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<Buffer | 'missing'> {
    const host = new URL(url).host
    for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
      const wait = (lastRequestAt.get(host) ?? -Infinity) + PACE_MS - now()
      if (wait > 0) await sleep(wait)
      lastRequestAt.set(host, now())

      let problem: string
      try {
        const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) })
        const body = Buffer.from(await response.arrayBuffer())
        if (response.status === 404) return 'missing'
        if (response.status === 200 && accept(body)) return body
        problem = response.status === 200 ? 'HTTP 200 with an unexpected body' : `HTTP ${response.status}`
      } catch (error) {
        problem = error instanceof Error ? error.message : String(error)
      }
      log(`${what}: ${problem} (try ${attempt} of ${MAX_TRIES})${attempt < MAX_TRIES ? ', waiting 90 s' : ''}`)
      if (attempt < MAX_TRIES) await sleep(BLOCKED_WAIT_MS)
    }
    throw new Error(`${what}: still failing after ${MAX_TRIES} tries, so stopping. Run ${command} again later to carry on.`)
  }
}

// Writes through a .part file, so an interrupted run never leaves a half-written file in place.
export async function save(file: string, body: Buffer | string) {
  await writeFile(`${file}.part`, body)
  await rename(`${file}.part`, file)
}
