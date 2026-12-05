import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { harvest } from './catalog-fetch'

const fixtures = path.join(__dirname, '../tests/fixtures/met')
const fixtureText = (name: string) => readFileSync(path.join(fixtures, name), 'utf8')
const record = (name: string, objectID: number) => JSON.stringify({ ...JSON.parse(fixtureText(name)), objectID })
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])

type Reply = { status: number; body: string | Buffer }

// A stand-in for the network: answers by URL from a queue of replies, on a fake clock.
function fakeNetwork(replies: Record<string, Reply[]>) {
  let clock = 0
  const requests: { url: string; at: number }[] = []
  const waits: number[] = []
  const fetch = (async (input: string | URL | Request) => {
    const url = String(input)
    requests.push({ url, at: clock })
    const key = Object.keys(replies).find((k) => url.includes(k))
    const reply = key && replies[key].length > 1 ? replies[key].shift() : key ? replies[key][0] : undefined
    if (!reply) throw new Error(`unexpected request ${url}`)
    return new Response(typeof reply.body === 'string' ? reply.body : new Uint8Array(reply.body), { status: reply.status })
  }) as typeof globalThis.fetch
  return {
    requests,
    waits,
    options: {
      fetch,
      now: () => clock,
      sleep: async (ms: number) => {
        waits.push(ms)
        clock += ms
      },
      log: () => {},
    },
  }
}

let cacheDir: string
beforeEach(() => {
  cacheDir = mkdtempSync(path.join(tmpdir(), 'met-cache-'))
})
afterEach(() => rmSync(cacheDir, { recursive: true, force: true }))

const read = (rel: string) => readFileSync(path.join(cacheDir, rel), 'utf8')

describe('harvest', () => {
  it('collects the ids, the records and the images into the cache, waiting out a block', async () => {
    const net = fakeNetwork({
      '/search?': [{ status: 200, body: JSON.stringify({ total: 3, objectIDs: [1, 2, 3] }) }],
      '/objects/1': [{ status: 200, body: record('10065.json', 1) }],
      '/objects/2': [{ status: 404, body: fixtureText('not-found-726793.json') }],
      '/objects/3': [
        { status: 403, body: fixtureText('bot-challenge.html') },
        { status: 200, body: record('491978.json', 3) },
      ],
      'images.metmuseum.org/': [{ status: 200, body: jpeg }],
    })

    await harvest({ cacheDir, ...net.options })

    const ids = JSON.parse(read('ids/highlights.json'))
    expect(ids).toMatchObject({ query: 'isHighlight=true&hasImages=true', total: 3 })
    expect([...ids.ids].sort()).toEqual([1, 2, 3])
    expect(JSON.parse(read('objects/1.json')).objectID).toBe(1)
    expect(read('objects/2.missing')).toBe('')
    expect(JSON.parse(read('objects/3.json')).objectID).toBe(3)
    expect(readFileSync(path.join(cacheDir, 'images/1.jpg'))).toEqual(jpeg)
    // Record 3 is not in the public domain, so its image is never asked for.
    expect(readdirSync(path.join(cacheDir, 'images'))).toEqual(['1.jpg'])
    expect(net.requests.filter((r) => r.url.includes('/objects/3'))).toHaveLength(2)
    expect(net.waits).toContain(90_000)

    // One request at a time per host, at least a second apart.
    for (const host of ['collectionapi.metmuseum.org', 'images.metmuseum.org']) {
      const times = net.requests.filter((r) => new URL(r.url).host === host).map((r) => r.at)
      times.slice(1).forEach((at, i) => expect(at - times[i]).toBeGreaterThanOrEqual(1000))
    }
  })

  it('asks for nothing it already has when run again', async () => {
    const first = fakeNetwork({
      '/search?': [{ status: 200, body: JSON.stringify({ total: 2, objectIDs: [1, 2] }) }],
      '/objects/1': [{ status: 200, body: record('10065.json', 1) }],
      '/objects/2': [{ status: 404, body: fixtureText('not-found-726793.json') }],
      'images.metmuseum.org/': [{ status: 200, body: jpeg }],
    })
    await harvest({ cacheDir, ...first.options })

    const second = fakeNetwork({})
    await harvest({ cacheDir, ...second.options })
    expect(second.requests).toEqual([])
  })

  it('pages through the search 500 ids at a time until a page comes back short', async () => {
    const firstPage = Array.from({ length: 500 }, (_, i) => i + 1)
    const net = fakeNetwork({
      '/search?': [
        { status: 200, body: JSON.stringify({ total: 503, objectIDs: firstPage }) },
        { status: 200, body: JSON.stringify({ total: 503, objectIDs: [501, 502, 503] }) },
      ],
      '/objects/': [{ status: 404, body: fixtureText('not-found-726793.json') }],
    })

    await harvest({ cacheDir, ...net.options })

    const searches = net.requests.filter((r) => r.url.includes('/search?')).map((r) => new URL(r.url))
    expect(searches.map((url) => url.searchParams.get('offset'))).toEqual(['0', '500'])
    expect(searches.map((url) => url.searchParams.get('limit'))).toEqual(['500', '500'])
    const ids = JSON.parse(read('ids/highlights.json'))
    expect(ids.total).toBe(503)
    expect(ids.ids).toHaveLength(503)
    expect(new Set(ids.ids).size).toBe(503)
  })

  it('treats a bot-challenge page sent with HTTP 200 as a block and tries again', async () => {
    const net = fakeNetwork({
      '/search?': [
        { status: 200, body: fixtureText('bot-challenge.html') },
        { status: 200, body: JSON.stringify({ total: 1, objectIDs: [1] }) },
      ],
      '/objects/1': [{ status: 404, body: fixtureText('not-found-726793.json') }],
    })

    await harvest({ cacheDir, ...net.options })

    expect(net.requests.filter((r) => r.url.includes('/search?'))).toHaveLength(2)
    expect(net.waits).toContain(90_000)
    expect(JSON.parse(read('ids/highlights.json')).ids).toEqual([1])
  })

  it('names a cached record that is not an object record and says to delete it', async () => {
    mkdirSync(path.join(cacheDir, 'ids'))
    mkdirSync(path.join(cacheDir, 'objects'))
    writeFileSync(path.join(cacheDir, 'ids/highlights.json'), JSON.stringify({ query: 'q', total: 1, ids: [9] }))
    writeFileSync(path.join(cacheDir, 'objects/9.json'), fixtureText('not-found-726793.json'))

    const net = fakeNetwork({})
    const failure = harvest({ cacheDir, ...net.options })
    await expect(failure).rejects.toThrow(path.join(cacheDir, 'objects', '9.json'))
    await expect(failure).rejects.toThrow(/Delete this file and run catalog:fetch again/)
    expect(net.requests).toEqual([])
  })

  it('stops after eight blocked tries in a row, leaving nothing half written', async () => {
    const net = fakeNetwork({
      '/search?': [{ status: 200, body: JSON.stringify({ total: 1, objectIDs: [7] }) }],
      '/objects/7': [{ status: 403, body: fixtureText('bot-challenge.html') }],
    })

    await expect(harvest({ cacheDir, ...net.options })).rejects.toThrow(/8 tries/)
    expect(net.requests.filter((r) => r.url.includes('/objects/7'))).toHaveLength(8)
    expect(readdirSync(path.join(cacheDir, 'objects'))).toEqual([])
    expect(existsSync(path.join(cacheDir, 'ids/highlights.json'))).toBe(true)
  })
})
