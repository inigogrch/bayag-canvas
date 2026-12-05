// @vitest-environment jsdom
import { Profiler } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { museumConfig } from '@/components/museum/museum.config'
import { cellPosition, PAGE_SIZE } from '@/lib/canvas/grid'
import type { ArtworkPage } from '@/lib/contracts/api'
import { flowStore } from '@/lib/flow/store'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { MuseumCanvas } from './MuseumCanvas'

const { tile } = museumConfig
const PAGE_COUNT = 3

// Page p holds pieces met-(p*30+1) to met-(p*30+30), so every tile names its page and slot.
function page(p: number): ArtworkPage {
  const items = Array.from({ length: PAGE_SIZE }, (_, slot) => sampleArtwork(p * PAGE_SIZE + slot + 1))
  return { items, page: p, size: PAGE_SIZE, pageCount: PAGE_COUNT, total: PAGE_COUNT * PAGE_SIZE }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function serveCatalog() {
  const fetch = vi.fn(async (url: string) => {
    const p = Number(new URL(url, 'http://test').searchParams.get('page'))
    return json(page(p))
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const requestedPages = (fetch: ReturnType<typeof vi.fn>) =>
  fetch.mock.calls.map(([url]) => new URL(String(url), 'http://test').searchParams.get('page'))

// jsdom has no layout, pointer capture, resize observer, media queries or animation frames;
// these stand-ins give the canvas a 2000 by 1000 viewport and frames the test steps by hand.
let reducedMotion = false
let now = 0
let frames: Array<(t: number) => void> = []

function stepFrames(count: number, ms = 16) {
  for (let i = 0; i < count; i++) {
    now += ms
    const due = frames
    frames = []
    act(() => due.forEach((cb) => cb(now)))
  }
}

beforeEach(() => {
  reducedMotion = false
  now = 0
  frames = []
  sessionStorage.clear()
  flowStore.getState().actions.startOver()
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(2000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1000)
  Object.assign(HTMLElement.prototype, {
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    hasPointerCapture: vi.fn(() => true),
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') && reducedMotion }))
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => frames.push(cb))
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = []
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const grid = () => screen.getByRole('group', { name: 'Museum' })
const layer = () => grid().firstElementChild as HTMLElement
// The plane repeats pages, so a piece can be on screen twice: tiles are found by their cell.
function tileAt(col: number, row: number): HTMLElement {
  const at = cellPosition(col, row, tile)
  const box = [...layer().children].find(
    (el) => (el as HTMLElement).style.left === `${at.x}px` && (el as HTMLElement).style.top === `${at.y}px`,
  )
  return box!.querySelector('button')!
}

async function renderLoaded(interactive = true) {
  const fetch = serveCatalog()
  const utils = render(<MuseumCanvas interactive={interactive} />)
  await screen.findAllByRole('button', { name: /Harbour at first light/ })
  return { fetch, ...utils }
}

function drag(target: Element, from: { x: number; y: number }, to: { x: number; y: number }, steps = 4, msPerStep = 16) {
  const base = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }
  fireEvent.pointerDown(target, { ...base, clientX: from.x, clientY: from.y })
  for (let i = 1; i <= steps; i++) {
    now += msPerStep
    const x = from.x + ((to.x - from.x) * i) / steps
    const y = from.y + ((to.y - from.y) * i) / steps
    fireEvent.pointerMove(grid(), { ...base, buttons: 1, clientX: x, clientY: y })
  }
  fireEvent.pointerUp(grid(), { ...base, clientX: to.x, clientY: to.y })
  // The worst case: the browser still sends the click to the element the press began on.
  fireEvent.click(target)
}

// The camera shows world point (x, y) at the viewport centre, so the layer sits at centre - camera.
function cameraX() {
  const match = /translate3d\((-?[\d.]+)px/.exec(layer().style.transform)
  return 1000 - Number(match?.[1])
}

describe('MuseumCanvas', () => {
  it('loads the centre page first, then the page of every other block in view, once each', async () => {
    const { fetch } = await renderLoaded()
    // A 2000 px wide view reaches blocks (-1, 0), (0, 0) and (1, 0): spiral 5, 0 and 1, so pages 2, 0 and 1.
    await vi.waitFor(() => expect(requestedPages(fetch).sort()).toEqual(['0', '1', '2']))
    expect(requestedPages(fetch)[0]).toBe('0')
    expect(fetch.mock.calls[0][0]).toBe(`/api/artworks?page=0&size=${PAGE_SIZE}`)

    // Every mounted tile is a local thumbnail from the catalog, and only cells near the view are mounted.
    const images = grid().querySelectorAll('img')
    expect(images.length).toBeGreaterThan(0)
    for (const img of images) expect(img.getAttribute('src')).toMatch(/^data:image\/png/)
    const cells = layer().children.length
    expect(cells).toBeLessThan(15 * 6)

    // Moving within the loaded blocks asks for nothing new.
    drag(grid(), { x: 1000, y: 500 }, { x: 900, y: 500 })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('a click that was not a drag picks the piece; a drag moves the camera and picks nothing', async () => {
    await renderLoaded()
    // Cell (0, 0) is slot 0 of page 0: met-1.
    fireEvent.click(tileAt(0, 0))
    expect(flowStore.getState().picks.map((p) => p.id)).toEqual(['met-1'])
    expect(tileAt(0, 0)).toHaveAttribute('aria-pressed', 'true')

    const before = cameraX()
    drag(tileAt(1, 0), { x: 1000, y: 500 }, { x: 800, y: 500 })
    expect(cameraX()).toBeCloseTo(before + 200)
    expect(flowStore.getState().picks.map((p) => p.id)).toEqual(['met-1'])
  })

  it('moves the camera without re-rendering until the set of mounted cells changes', async () => {
    const fetch = serveCatalog()
    const onRender = vi.fn()
    render(
      <Profiler id="museum" onRender={onRender}>
        <MuseumCanvas interactive />
      </Profiler>,
    )
    await screen.findAllByRole('button', { name: /Harbour at first light/ })
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(3))
    await act(async () => {})
    // The first press focuses the grid, which renders once to mark the active piece.
    drag(grid(), { x: 1000, y: 500 }, { x: 1010, y: 500 })
    const renders = onRender.mock.calls.length

    drag(grid(), { x: 1000, y: 500 }, { x: 990, y: 500 })
    expect(cameraX()).toBeCloseTo(0)
    expect(onRender).toHaveBeenCalledTimes(renders)

    drag(grid(), { x: 1000, y: 500 }, { x: 1000 - 3 * (tile.width + tile.gap), y: 500 })
    expect(onRender.mock.calls.length).toBeGreaterThan(renders)
  })

  it('glides on after a drag is released, and does not glide with reduced motion', async () => {
    await renderLoaded()
    drag(grid(), { x: 1000, y: 500 }, { x: 900, y: 500 })
    const released = cameraX()
    stepFrames(10)
    expect(cameraX()).toBeGreaterThan(released + 50)

    reducedMotion = true
    drag(grid(), { x: 1000, y: 500 }, { x: 900, y: 500 })
    const still = cameraX()
    stepFrames(10)
    expect(cameraX()).toBe(still)
  })

  it('pans with the wheel and trackpad on both axes', async () => {
    await renderLoaded()
    const wheel = new WheelEvent('wheel', { deltaX: 120, deltaY: -40, cancelable: true })
    act(() => {
      grid().dispatchEvent(wheel)
    })
    expect(wheel.defaultPrevented).toBe(true)
    expect(cameraX()).toBeCloseTo(120)
    expect(layer().style.transform).toContain(`${500 + 40}px`)
  })

  it('is one tab stop: arrow keys move the active piece and Enter or Space picks it', async () => {
    reducedMotion = true
    await renderLoaded()
    const root = grid()
    expect(root).toHaveAttribute('tabindex', '0')
    for (const button of screen.getAllByRole('button')) expect(button).toHaveAttribute('tabindex', '-1')

    act(() => root.focus())
    // Focus starts on the cell nearest the centre of the view: column 3, row 2 of block (0, 0),
    // slot 15, which holds met-16.
    const active = () => document.getElementById(root.getAttribute('aria-activedescendant')!)!
    expect(active()).toBe(tileAt(3, 2))
    expect(active()).toHaveAccessibleName(`${sampleArtwork(16).title}, ${sampleArtwork(16).artist}`)

    fireEvent.keyDown(root, { key: 'ArrowRight' })
    const second = active()
    expect(second).toBe(tileAt(4, 2))

    fireEvent.keyDown(root, { key: 'Enter' })
    expect(second).toHaveAttribute('aria-pressed', 'true')
    fireEvent.keyDown(root, { key: ' ' })
    expect(second).toHaveAttribute('aria-pressed', 'false')
    expect(flowStore.getState().picks).toEqual([])

    // The label names the active piece.
    expect(grid()).toHaveTextContent(sampleArtwork(17).title)

    // Far enough down, the camera follows the active piece.
    const y = layer().style.transform
    for (let i = 0; i < 6; i++) fireEvent.keyDown(root, { key: 'ArrowDown' })
    expect(layer().style.transform).not.toBe(y)
  })

  it('keeps stepping from the active piece while the camera is still gliding to it', async () => {
    await renderLoaded()
    const root = grid()
    act(() => root.focus())
    for (let i = 0; i < 6; i++) fireEvent.keyDown(root, { key: 'ArrowDown' })

    // Six rows down from the centre piece, and the camera glides there over the next frames.
    stepFrames(60)
    expect(document.getElementById(root.getAttribute('aria-activedescendant')!)).toBe(tileAt(3, 8))
  })

  it('takes no input when not interactive', async () => {
    reducedMotion = true
    await renderLoaded(false)
    const root = grid()
    expect(root).toHaveAttribute('inert')
    expect(root).toHaveAttribute('tabindex', '-1')
    // jsdom does not honour inert, so each event below reaches the grid's own handlers.
    fireEvent.click(tileAt(0, 0))
    expect(flowStore.getState().picks).toEqual([])

    fireEvent.keyDown(root, { key: 'ArrowRight' })
    fireEvent.keyDown(root, { key: 'Enter' })
    expect(root).not.toHaveAttribute('aria-activedescendant')
    expect(flowStore.getState().picks).toEqual([])

    const transform = layer().style.transform
    drag(root, { x: 1000, y: 500 }, { x: 600, y: 500 })
    expect(layer().style.transform).toBe(transform)
    expect(flowStore.getState().picks).toEqual([])
  })

  it('drops a drag whose release it never saw, so a mouse moving with no button down does not pan', async () => {
    await renderLoaded()
    const base = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }
    fireEvent.pointerDown(grid(), { ...base, clientX: 1000, clientY: 500 })
    fireEvent.pointerMove(grid(), { ...base, buttons: 1, clientX: 900, clientY: 500 })
    const before = cameraX()
    expect(before).toBeCloseTo(100)
    // The button came up outside the window; the next move has no button down.
    fireEvent.pointerMove(grid(), { ...base, buttons: 0, clientX: 700, clientY: 500 })
    fireEvent.pointerMove(grid(), { ...base, buttons: 0, clientX: 500, clientY: 500 })
    expect(cameraX()).toBe(before)
    stepFrames(10)
    expect(cameraX()).toBe(before)
  })

  it('a press that stops a glide picks nothing; the next press picks', async () => {
    await renderLoaded()
    drag(grid(), { x: 1000, y: 500 }, { x: 900, y: 500 })
    stepFrames(2)
    const base = { pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }
    const press = (target: Element) => {
      fireEvent.pointerDown(target, { ...base, clientX: 1000, clientY: 500 })
      fireEvent.pointerUp(grid(), { ...base, clientX: 1000, clientY: 500 })
      fireEvent.click(target)
    }

    press(tileAt(3, 2))
    const stopped = cameraX()
    stepFrames(5)
    expect(cameraX()).toBe(stopped)
    expect(flowStore.getState().picks).toEqual([])

    press(tileAt(3, 2))
    expect(flowStore.getState().picks.map((p) => p.id)).toEqual(['met-16'])
  })

  it('the click that ends a drag clears its own guard, wherever it lands', async () => {
    reducedMotion = true
    await renderLoaded()
    // The drag starts and ends on the space between tiles, so its click lands on the grid itself.
    drag(grid(), { x: 1000, y: 500 }, { x: 900, y: 500 })
    expect(flowStore.getState().picks).toEqual([])
    // A later click with no press of its own, as assistive technology sends, still picks.
    fireEvent.click(tileAt(0, 0))
    expect(flowStore.getState().picks.map((p) => p.id)).toEqual(['met-1'])
  })

  it('Enter on a piece moved out of sight brings the active piece back to the centre instead of picking', async () => {
    reducedMotion = true
    await renderLoaded()
    const root = grid()
    act(() => root.focus())
    const active = () => document.getElementById(root.getAttribute('aria-activedescendant')!)!
    expect(active()).toBe(tileAt(3, 2))

    // Four blocks to the right: the active piece is far out of view.
    act(() => {
      root.dispatchEvent(new WheelEvent('wheel', { deltaX: 4 * 6 * (tile.width + tile.gap), cancelable: true }))
    })
    fireEvent.keyDown(root, { key: 'Enter' })
    expect(flowStore.getState().picks).toEqual([])
    // The far block's page arrives after the move; then the centre piece is the active one.
    await vi.waitFor(() => expect(root.getAttribute('aria-activedescendant')).toBe(tileAt(3 + 24, 2).id))

    fireEvent.keyDown(root, { key: ' ' })
    expect(flowStore.getState().picks).toHaveLength(1)
    expect(active()).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows the real message when the first page fails, and loads again on retry', async () => {
    const fetch = vi.fn(async () => json({ error: { message: 'The museum catalog has not been built yet.' } }, 503))
    vi.stubGlobal('fetch', fetch)
    render(<MuseumCanvas interactive />)
    expect(screen.getByRole('status')).toHaveTextContent('Opening the museum')

    expect(await screen.findByRole('alert')).toHaveTextContent('The museum catalog has not been built yet.')
    expect(fetch).toHaveBeenCalledTimes(1)

    serveCatalog()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findAllByRole('button', { name: /Harbour at first light/ })).not.toHaveLength(0)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('the retry button of a failed load works from the keyboard and leaves the picks alone', async () => {
    // Page 0 loads; the other pages in view fail, so the grid shows pieces and the retry together.
    let failing = true
    const fetch = vi.fn(async (url: string) => {
      const p = Number(new URL(url, 'http://test').searchParams.get('page'))
      if (p !== 0 && failing) return json({ error: { message: 'The museum is resting.' } }, 503)
      return json(page(p))
    })
    vi.stubGlobal('fetch', fetch)
    render(<MuseumCanvas interactive />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The museum is resting.')
    const calls = fetch.mock.calls.length

    const user = userEvent.setup()
    await user.tab()
    expect(grid()).toHaveFocus()
    expect(grid()).toHaveAttribute('aria-activedescendant')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus()
    failing = false
    await user.keyboard('{Enter}')

    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(fetch.mock.calls.length).toBeGreaterThan(calls)
    expect(flowStore.getState().picks).toEqual([])
  })

  it('places each tile at its cell position in the world', async () => {
    await renderLoaded()
    // Piece met-1 is page 0, slot 0: column 0, row 0 of block (0, 0).
    const box = tileAt(0, 0).parentElement!
    const at = cellPosition(0, 0, tile)
    expect(box.style.left).toBe(`${at.x}px`)
    expect(box.style.top).toBe(`${at.y}px`)
    expect(box.style.width).toBe(`${tile.width}px`)
  })
})
