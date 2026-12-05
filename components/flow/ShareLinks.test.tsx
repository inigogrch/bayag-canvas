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
  it('keeps the link in a labelled read-only field', () => {
    render(<ShareLinks url={url} card={sampleCard()} />)
    const field = screen.getByRole('textbox', { name: 'Link to this card' })
    expect(field).toHaveValue(url)
    expect(field).toHaveAttribute('readonly')
  })

  it('copies the link and says so', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn(async () => {})
    setNavigator('clipboard', { writeText })
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith(url)
    expect(await screen.findByRole('status')).toHaveTextContent('Link copied')
  })

  it('selects the link and asks the person to copy it when the clipboard refuses', async () => {
    const user = userEvent.setup()
    setNavigator('clipboard', { writeText: vi.fn(async () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))) })
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByText(/copy it yourself/)).toBeInTheDocument()
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Link to this card' })
    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, url.length])
  })

  it('falls back the same way when there is no clipboard at all', async () => {
    const user = userEvent.setup()
    setNavigator('clipboard', undefined)
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByText(/copy it yourself/)).toBeInTheDocument()
  })

  it('offers the share sheet only where the browser has one', () => {
    render(<ShareLinks url={url} card={sampleCard()} />)
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull()
    cleanup()

    setNavigator('share', vi.fn(async () => {}))
    render(<ShareLinks url={url} card={sampleCard()} />)
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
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

  it('says so when the share sheet fails for another reason', async () => {
    const user = userEvent.setup()
    setNavigator('share', vi.fn(async () => Promise.reject(new DOMException('Blocked', 'NotAllowedError'))))
    render(<ShareLinks url={url} card={sampleCard()} />)

    await user.click(screen.getByRole('button', { name: 'Share' }))
    expect(await screen.findByText(/could not open/)).toBeInTheDocument()
  })
})
