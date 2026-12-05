// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WallFilters } from './WallFilters'

afterEach(cleanup)

function setup() {
  const onMuseumChange = vi.fn()
  const onKindChange = vi.fn()
  render(
    <WallFilters
      choice={{ museum: 'all', kind: 'painting' }}
      museums={new Set(['all', 'met'])}
      kinds={new Set(['all', 'painting', 'paper'])}
      onMuseumChange={onMuseumChange}
      onKindChange={onKindChange}
    />,
  )
  return { onMuseumChange, onKindChange }
}

describe('WallFilters', () => {
  it('reads as one sentence with the current choices', () => {
    setup()
    expect(screen.getByText(/Showing/).textContent?.replace(/▾/g, '')).toBe('Showing paintings from both museums')
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('opens a menu of types from its phrase, with the current one checked, and a click chooses and closes it', async () => {
    const user = userEvent.setup()
    const { onKindChange } = setup()
    await user.click(screen.getByRole('button', { name: /paintings/ }))
    expect(screen.getByRole('group', { name: 'Type of art' })).toBeInTheDocument()
    for (const name of ['All types', 'Paintings', 'Sculpture', 'Works on paper', 'Photographs', 'Design & objects', 'Textiles & fashion']) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('radio', { name: 'Paintings' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Paintings' })).toHaveFocus()

    await user.click(screen.getByRole('radio', { name: 'Works on paper' }))
    expect(onKindChange).toHaveBeenCalledWith('paper')
    expect(screen.queryByRole('group', { name: 'Type of art' })).toBeNull()
  })

  it('moves the choice with the arrow keys while the menu stays open, and Escape closes it back to the phrase', async () => {
    const user = userEvent.setup()
    const { onKindChange } = setup()
    const phrase = screen.getByRole('button', { name: /paintings/ })
    await user.click(phrase)
    await user.keyboard('{ArrowDown}')
    expect(onKindChange).toHaveBeenLastCalledWith('paper')
    expect(screen.getByRole('group', { name: 'Type of art' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('group', { name: 'Type of art' })).toBeNull()
    expect(phrase).toHaveFocus()
  })

  it('shows a choice that would empty the wall, but it cannot be chosen', async () => {
    const user = userEvent.setup()
    const { onMuseumChange } = setup()
    await user.click(screen.getByRole('button', { name: /both museums/ }))
    const moma = screen.getByRole('radio', { name: 'MoMA' })
    expect(moma).toBeDisabled()
    await user.click(moma)
    expect(onMuseumChange).not.toHaveBeenCalled()
  })
})
