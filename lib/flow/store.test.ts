// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copy } from '@/content/copy'
import { flowConfig } from '@/components/flow/flow.config'
import { decodeCardPayload } from '@/lib/card/link'
import { sampleArtworks } from '@/tests/fixtures/artworks'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { createFlowStore, PICK_NOTICE_MS, toFlowView, type FlowStoreApi } from './store'

const ORIGIN = 'https://cards.example'
const built = sampleCardWithoutReading()
const note = { reading: sampleCard().reading!, fonts: sampleCard().fonts }

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

// A fetch whose replies are released by the test, one per call, in order.
function deferredFetch() {
  const pending: Array<(r: Response) => void> = []
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    () => new Promise<Response>((resolve) => pending.push(resolve)),
  )
  vi.stubGlobal('fetch', fetch)
  return {
    fetch,
    reply: async (response: Response) => {
      await vi.waitFor(() => expect(pending.length).toBeGreaterThan(0))
      pending.shift()!(response)
      await vi.advanceTimersByTimeAsync(0)
    },
    calls: () => fetch.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(String(init?.body)) })),
  }
}

let store: FlowStoreApi

async function toDetails() {
  for (const artwork of sampleArtworks(3)) store.getState().togglePick(artwork)
  const { actions } = store.getState()
  actions.startCard()
  actions.setFrom('Ana')
  actions.setTo('Sam')
  actions.setMessage('For the walk.')
}

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  store = createFlowStore()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('making a card', () => {
  it('builds the card, then asks for the note with the pieces only, and shows it after the minimum wait', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    expect(store.getState().step).toBe('making')

    await net.reply(json(built))
    await net.reply(json(note))
    expect(net.calls()).toEqual([
      { url: '/api/card', body: { pieces: ['met-1', 'met-2', 'met-3'], from: 'Ana', to: 'Sam', message: 'For the walk.' } },
      { url: '/api/card/reading', body: { pieces: ['met-1', 'met-2', 'met-3'] } },
    ])
    expect(store.getState().step).toBe('making')

    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs)
    const view = toFlowView(store.getState(), ORIGIN)
    expect(view).toMatchObject({ step: 'card', fold: 'closed', reading: { status: 'ready' } })
    expect(view.card?.reading).toEqual(note.reading)
    expect(view.shareUrl?.startsWith(`${ORIGIN}/c/`)).toBe(true)
    expect(decodeCardPayload(view.shareUrl!.slice(`${ORIGIN}/c/`.length)).reading).toEqual(note.reading)
  })

  it('waits past the minimum for a note that is slow to arrive', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    await net.reply(json(built))
    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs * 2)
    expect(store.getState().step).toBe('making')
    expect(toFlowView(store.getState(), ORIGIN).shareUrl).toBeNull()
    await net.reply(json(note))
    expect(store.getState().step).toBe('card')
  })

  it('keeps the server message when building fails, ignores a second press while running, and retries', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    store.getState().actions.makeCard()
    await net.reply(json({ error: { message: 'Two of your pieces are no longer in the museum. Pick again.' } }, 400))
    expect(net.fetch).toHaveBeenCalledTimes(1)
    expect(store.getState()).toMatchObject({
      step: 'making',
      cardError: 'Two of your pieces are no longer in the museum. Pick again.',
    })

    store.getState().actions.makeCard()
    expect(store.getState().cardError).toBeNull()
    await net.reply(json(built))
    await net.reply(json(note))
    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs)
    expect(store.getState().step).toBe('card')
  })

  it('turns a reply that is not JSON, or no reply at all, into a readable line', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    await net.reply(new Response('<html>Bad gateway</html>', { status: 502 }))
    expect(store.getState().cardError).toBe(copy.errors.unexpected)

    net.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    store.getState().actions.makeCard()
    await vi.advanceTimersByTimeAsync(0)
    expect(store.getState().cardError).toBe(copy.errors.network)
  })

  it('ignores the reply for a run abandoned by going back to the details', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    store.getState().actions.backToDetails()
    await net.reply(json(built))
    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs)
    expect(store.getState()).toMatchObject({ step: 'details', card: null })
    expect(net.fetch).toHaveBeenCalledTimes(1)
  })
})

describe('the note on the card', () => {
  async function cardWithFailedNote(net: ReturnType<typeof deferredFetch>) {
    await toDetails()
    store.getState().actions.makeCard()
    await net.reply(json(built))
    await net.reply(json({ error: { message: 'The note writer is busy.' } }, 502))
    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs)
  }

  it('goes to the card with the failure, and a retry fills the note and the link', async () => {
    const net = deferredFetch()
    await cardWithFailedNote(net)
    expect(store.getState()).toMatchObject({ step: 'card', reading: { status: 'failed', message: 'The note writer is busy.' } })
    const before = toFlowView(store.getState(), ORIGIN).shareUrl

    store.getState().actions.retryReading()
    store.getState().actions.retryReading()
    expect(store.getState().reading).toEqual({ status: 'pending' })
    await net.reply(json(note))
    expect(net.fetch).toHaveBeenCalledTimes(3)
    const view = toFlowView(store.getState(), ORIGIN)
    expect(view.reading).toEqual({ status: 'ready' })
    expect(view.card?.fonts).toEqual(note.fonts)
    expect(view.shareUrl).not.toBe(before)
    expect(decodeCardPayload(view.shareUrl!.slice(`${ORIGIN}/c/`.length)).reading).toEqual(note.reading)
  })

  it('ignores a retry reply once the visitor has started over', async () => {
    const net = deferredFetch()
    await cardWithFailedNote(net)
    store.getState().actions.retryReading()
    store.getState().actions.startOver()
    await net.reply(json(note))
    expect(store.getState()).toMatchObject({ step: 'museum', picks: [], card: null, reading: { status: 'idle' } })
  })
})

describe('the pick notice', () => {
  it('clears itself after a few seconds', async () => {
    for (const artwork of sampleArtworks(6)) store.getState().togglePick(artwork)
    expect(store.getState().pickNotice).toBe(copy.picks.limitReached)
    await vi.advanceTimersByTimeAsync(PICK_NOTICE_MS)
    expect(store.getState().pickNotice).toBeNull()
  })
})

describe('surviving a refresh', () => {
  it('starts from the empty flow on first paint and restores only when asked', async () => {
    const net = deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    await net.reply(json(built))
    await net.reply(json(note))
    await vi.advanceTimersByTimeAsync(flowConfig.minMakingMs)
    store.getState().actions.openCard()

    const reloaded = createFlowStore()
    expect(reloaded.getState()).toMatchObject({ step: 'museum', picks: [], card: null })
    await reloaded.persist.rehydrate()
    expect(reloaded.getState()).toMatchObject({ step: 'card', fold: 'open', from: 'Ana', reading: { status: 'ready' } })
    expect(reloaded.getState().card?.reading).toEqual(note.reading)
    expect(reloaded.getState().picks).toHaveLength(3)
  })

  it('comes back at the details step after a refresh during making', async () => {
    deferredFetch()
    await toDetails()
    store.getState().actions.makeCard()
    const reloaded = createFlowStore()
    await reloaded.persist.rehydrate()
    expect(reloaded.getState()).toMatchObject({ step: 'details', message: 'For the walk.' })
  })
})

describe('a browser that refuses site storage', () => {
  it('still creates the store, restores nothing and lets the visitor pick', async () => {
    const own = Object.getOwnPropertyDescriptor(window, 'sessionStorage')
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new DOMException('Access is denied for this document.', 'SecurityError')
      },
    })
    try {
      vi.resetModules()
      const fresh = await import('./store')
      await expect(fresh.restoreFlow()).resolves.toBeUndefined()
      const [first] = sampleArtworks(1)
      fresh.flowStore.getState().togglePick(first)
      expect(fresh.flowStore.getState().picks).toEqual([first])

      const other = fresh.createFlowStore()
      other.getState().togglePick(first)
      expect(other.getState().picks).toEqual([first])
    } finally {
      if (own) Object.defineProperty(window, 'sessionStorage', own)
      else delete (window as { sessionStorage?: Storage }).sessionStorage
    }
  })
})
