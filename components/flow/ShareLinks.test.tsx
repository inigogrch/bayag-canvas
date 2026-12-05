// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleCard } from '@/tests/fixtures/card'
import { ShareLinks } from './ShareLinks'

const url = 'https://cards.example/c/abc123'

// userEvent.setup() installs its own clipboard, so ours goes in after it.
function setNavigator(name: 'clipboard' | 'share', value: unknown) {
  Object.defineProperty(window.navigator, name, { value, configurable: true, writable: true })
}

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(window.navigator, 'share')
  Reflect.deleteProperty(window.navigator, 'clipboard')
})

describe('ShareLinks', () => {
  it('offers one Share button and no link field', () => {
    render(<ShareLinks url={url} card={sampleCard()} />)
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: /copy/i })).toBeNull()
  })

  it('opens the share sheet with the link, and a dismissed sheet is not an error', async () => {
    const user = userEvent.setup()
    const share = vi.fn(async () => Promise.reject(new DOMException('Share canceled', 'AbortError')))
    setNavigator('share', share)
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(share).toHaveBeenCalledOnce()
    expect(share.mock.calls[0]).toEqual([expect.objectContaining({ title: 'A card for Sam, from Ana', url })])
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('copies the link and says so where there is no share sheet', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn(async () => {})
    setNavigator('clipboard', { writeText })
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(writeText).toHaveBeenCalledWith(url)
    expect(await screen.findByRole('status')).toHaveTextContent('Link copied')
  })

  it('copies the link instead when the share sheet fails', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn(async () => {})
    setNavigator('share', vi.fn(async () => Promise.reject(new DOMException('No', 'NotAllowedError'))))
    setNavigator('clipboard', { writeText })
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(writeText).toHaveBeenCalledWith(url)
    expect(await screen.findByRole('status')).toHaveTextContent('Link copied')
  })

  it('shows the link, selected, when the clipboard refuses', async () => {
    const user = userEvent.setup()
    setNavigator('clipboard', { writeText: vi.fn(async () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))) })
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(await screen.findByText(/copy it yourself/)).toBeInTheDocument()
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Link to this card' })
    expect(field).toHaveValue(url)
    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, url.length])
  })
})
