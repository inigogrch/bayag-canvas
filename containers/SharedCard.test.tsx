// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { SharedCard } from './SharedCard'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SharedCard', () => {
  it('shows the card closed, opens and turns it with its own fold state, and offers to make your own', async () => {
    const user = userEvent.setup()
    render(<SharedCard opened={{ ok: true, card: sampleCard() }} />)

    expect(screen.getByRole('heading', { name: 'Cool water, warm gold' })).toBeInTheDocument()
    expect(screen.getByText('For Sam')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Make your own' })).toHaveAttribute('href', '/')

    await user.click(screen.getByRole('button', { name: 'Open the card' }))
    expect(screen.getByText(/a cold blue-green ground/)).toBeInTheDocument()
    expect(screen.getByText('Saw these and thought of our walk by the water.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Turn it over' }))
    expect(screen.getByRole('button', { name: 'Turn it back' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close the card' }))
    expect(screen.getByRole('button', { name: 'Open the card' })).toBeInTheDocument()
  })

  it('renders text from a link as text, never as markup', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <SharedCard opened={{ ok: true, card: sampleCard({ to: '<b>Sam</b>', message: '<img src=x onerror=alert(1)>hi' }) }} />,
    )
    expect(screen.getByText('For <b>Sam</b>')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Open the card' }))
    expect(screen.getByText('<img src=x onerror=alert(1)>hi')).toBeInTheDocument()
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('img[src="x"]')).toBeNull()
  })

  it('shows why a link cannot be opened, with a way to the museum', () => {
    render(<SharedCard opened={{ ok: false, message: 'This card link is damaged or incomplete, so the card cannot be opened.' }} />)
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText('This card link is damaged or incomplete, so the card cannot be opened.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the museum' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('button', { name: 'Open the card' })).toBeNull()
  })

  it('offers to write the note when the link carries none, sending only the piece ids', async () => {
    const user = userEvent.setup()
    const reading = { name: 'Quiet harbour', text: 'These pieces keep to cool water and one warm glint of gold.', traits: ['cool', 'quiet', 'warm'] }
    const fonts = { id: 'pairing-5', headingId: 'instrument-serif', bodyId: 'geist' }
    const fetchMock = vi.fn(async () => Response.json({ reading, fonts }))
    vi.stubGlobal('fetch', fetchMock)

    render(<SharedCard opened={{ ok: true, card: sampleCardWithoutReading() }} />)
    await user.click(screen.getByRole('button', { name: 'Open the card' }))
    expect(screen.getByText('This card was sent before its note was written.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(reading.text)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/card/reading')
    expect(JSON.parse(String(init.body))).toEqual({ pieces: ['met-1', 'met-2', 'met-3'] })
  })

  it('shows the server message when writing the note fails', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { message: 'The written note is switched off.' } }, { status: 503 })))

    render(<SharedCard opened={{ ok: true, card: sampleCardWithoutReading() }} />)
    await user.click(screen.getByRole('button', { name: 'Open the card' }))
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('The written note is switched off.')).toBeInTheDocument()
  })
})
