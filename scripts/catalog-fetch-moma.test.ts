import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { harvestMoma, RECORDS_URL } from './catalog-fetch-moma'

const fixtures = path.join(__dirname, '../tests/fixtures/moma')
const fixture = (id: number) => JSON.parse(readFileSync(path.join(fixtures, `${id}.json`), 'utf8')) as Record<string, unknown>
const imageUrl = (id: number) => `https://www.moma.org/media/${id}.jpg`
// A usable record (Paul Klee, 1929) under another id, with its own image address.
const work = (id: number, changes: Record<string, unknown> = {}) => ({
  ...fixture(34854),
  ObjectID: id,
  ImageURL: imageUrl(id),
  ...changes,
})
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])

const records = [
  work(101),
  work(100),
  // Six prints by one artist: three are taken, the one on view first, then the lowest ids.
  work(204, { Classification: 'Print' }),
  work(203, { Classification: 'Print' }),
  work(202, { Classification: 'Print' }),
  work(201, { Classification: 'Print' }),
  work(200, { Classification: 'Print' }),
  work(205, { Classification: 'Print', OnView: 'MoMA, Floor 5, 501' }),
  work(300, { Classification: 'Print', Artist: ['Lyonel Feininger'] }),
  // By an artist who died in 1957: never picked.
  fixture(4),
]

type Reply = { status: number; body: string | Buffer }

// A stand-in for the network: answers by URL from a queue of replies, on a fake clock.
function fakeNetwork(replies: Record<string, Reply[]>) {
  let clock = 0
  const requests: { url: string; at: number; userAgent: string | null }[] = []
  const waits: number[] = []
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    requests.push({ url, at: clock, userAgent: new Headers(init?.headers).get('user-agent') })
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
  cacheDir = mkdtempSync(path.join(tmpdir(), 'moma-cache-'))
})
afterEach(() => rmSync(cacheDir, { recursive: true, force: true }))

const read = (rel: string) => readFileSync(path.join(cacheDir, rel), 'utf8')
const writeRecords = () => writeFileSync(path.join(cacheDir, 'Artworks.json'), JSON.stringify(records))

describe('harvestMoma', () => {
  it('picks usable works capped per type and artist, and caches their records and images', async () => {
    writeRecords()
    const net = fakeNetwork({
      '/media/101.jpg': [{ status: 404, body: 'Not Found' }],
      '/media/205.jpg': [
        { status: 403, body: '<html>blocked</html>' },
        { status: 200, body: jpeg },
      ],
      'www.moma.org/media/': [{ status: 200, body: jpeg }],
    })

    const lines: string[] = []
    await harvestMoma({ cacheDir, ...net.options, log: (line) => lines.push(line) })

    expect(lines).toContain('picked 6 of 9 usable works')
    // Paintings before prints; within a type, by id.
    expect(JSON.parse(read('ids/candidates.json')).ids).toEqual([100, 101, 200, 201, 205, 300])
    expect(JSON.parse(read('objects/205.json'))).toEqual(records.find((r) => r.ObjectID === 205))
    expect(readdirSync(path.join(cacheDir, 'objects')).sort()).toEqual(
      ['100', '101', '200', '201', '205', '300'].map((id) => `${id}.json`).sort(),
    )
    expect(readdirSync(path.join(cacheDir, 'images')).sort()).toEqual(
      ['100.jpg', '101.missing', '200.jpg', '201.jpg', '205.jpg', '300.jpg'].sort(),
    )
    expect(readFileSync(path.join(cacheDir, 'images/205.jpg'))).toEqual(jpeg)
    expect(net.requests.filter((r) => r.url === imageUrl(205))).toHaveLength(2)
    expect(net.waits).toContain(90_000)

    // One request at a time, at least a second apart, with a generic User-Agent.
    const times = net.requests.map((r) => r.at)
    times.slice(1).forEach((at, i) => expect(at - times[i]).toBeGreaterThanOrEqual(1000))
    expect(new Set(net.requests.map((r) => r.userAgent))).toEqual(new Set(['catalog-research/0.1']))
  })

  it('asks for nothing it already has when run again', async () => {
    writeRecords()
    const first = fakeNetwork({
      '/media/101.jpg': [{ status: 404, body: 'Not Found' }],
      'www.moma.org/media/': [{ status: 200, body: jpeg }],
    })
    await harvestMoma({ cacheDir, ...first.options })

    const second = fakeNetwork({})
    await harvestMoma({ cacheDir, ...second.options })
    expect(second.requests).toEqual([])
  })

  it("downloads MoMA's records file once when the cache has none", async () => {
    const net = fakeNetwork({
      [RECORDS_URL]: [
        { status: 200, body: '<!DOCTYPE html><html>rate limited</html>' },
        { status: 200, body: JSON.stringify([work(100)]) },
      ],
      'www.moma.org/media/': [{ status: 200, body: jpeg }],
    })

    await harvestMoma({ cacheDir, ...net.options })

    expect(net.requests.filter((r) => r.url === RECORDS_URL)).toHaveLength(2)
    expect(JSON.parse(read('Artworks.json'))).toEqual([work(100)])
    expect(existsSync(path.join(cacheDir, 'images/100.jpg'))).toBe(true)
  })
})
