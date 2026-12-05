// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_SIZE } from '@/lib/canvas/grid'
import { flowStore } from '@/lib/flow/store'
import { sampleArtwork } from '@/tests/fixtures/artworks'
import { App } from './App'

beforeEach(() => {
  sessionStorage.clear()
  flowStore.getState().actions.startOver()
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(800)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const items = Array.from({ length: PAGE_SIZE }, (_, slot) => sampleArtwork(slot + 1))
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ items, page: 0, size: PAGE_SIZE, pageCount: 1, total: PAGE_SIZE })),
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('renders the flow with the live museum, and a click in the grid reaches the tray', async () => {
    render(<App />)
    expect(screen.getByText('0 of 5 picked')).toBeInTheDocument()
    const [tile] = await screen.findAllByRole('button', { name: 'Harbour at first light, Ines Calder' })
    fireEvent.click(tile)
    expect(screen.getByText('1 of 5 picked')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Make my card' }))
    // The museum stays mounted under the details step, out of reach.
    expect(screen.getByRole('group', { name: 'Museum', hidden: true })).toHaveAttribute('inert')
    expect(screen.getByLabelText(/from/i)).toBeInTheDocument()
  })

  it('brings back the picks saved in this tab after the first paint', async () => {
    sessionStorage.setItem(
      'museum-card-flow',
      JSON.stringify({
        state: { step: 'museum', picks: [sampleArtwork(2)], from: '', to: '', message: '', card: null, fold: 'closed', reading: { status: 'idle' } },
        version: 0,
      }),
    )
    render(<App />)
    await act(async () => {})
    expect(screen.getByText('1 of 5 picked')).toBeInTheDocument()
  })
})
