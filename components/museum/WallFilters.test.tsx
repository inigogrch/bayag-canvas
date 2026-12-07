// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColorChoice } from '@/lib/art/wall-filter'
import { WallFilters } from './WallFilters'

afterEach(cleanup)

function setup(color: ColorChoice = 'any') {
  const onMuseumChange = vi.fn()
  const onKindChange = vi.fn()
  const onColorChange = vi.fn()
  render(
    <WallFilters
      choice={{ museum: 'all', kind: 'painting', color }}
      museums={new Set(['all', 'met'])}
      kinds={new Set(['all', 'painting', 'paper'])}
      colors={new Set(['any', 'red', 'gold', 'blue', 'dark'])}
      onMuseumChange={onMuseumChange}
      onKindChange={onKindChange}
      onColorChange={onColorChange}
    />,
  )
  return { onMuseumChange, onKindChange, onColorChange }
}

describe('WallFilters', () => {
  it('reads as one sentence with the current choices', () => {
    setup()
    expect(screen.getByRole('group', { name: 'Filter the wall' }).textContent?.replace(/▾/g, '')).toBe('Showing paintings from both museums in all colours')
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

  it('ends on a colour dot named by its colour, which opens the Colour menu', async () => {
    const user = userEvent.setup()
    const { onColorChange } = setup()
    const dot = screen.getByRole('button', { name: 'all colours' })
    expect(dot).toHaveAttribute('title', 'all colours')
    await user.click(dot)
    expect(screen.getByRole('group', { name: 'Colour' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent?.replace(/✓/g, ''))).toEqual([
      'All colours',
      'Red & pink',
      'Orange & brown',
      'Gold & yellow',
      'Green & teal',
      'Blue & violet',
      'Dark',
      'Light',
    ])
    expect(screen.getByRole('radio', { name: 'All colours' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'All colours' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Green & teal' })).toBeDisabled()

    await user.click(screen.getByRole('radio', { name: 'Blue & violet' }))
    expect(onColorChange).toHaveBeenCalledWith('blue')
    expect(screen.queryByRole('group', { name: 'Colour' })).toBeNull()
    expect(dot).toHaveFocus()
  })

  it('names the chosen colour family in the sentence', () => {
    setup('blue')
    expect(screen.getByText(/Showing/).textContent?.replace(/▾/g, '')).toBe('Showing paintings from both museums in blue & violet')
  })

  it('keeps one menu open at a time, and the keyboard reaches type, museum, then colour', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: /paintings/ }))
    await user.click(screen.getByRole('button', { name: 'all colours' }))
    expect(screen.queryByRole('group', { name: 'Type of art' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Colour' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /paintings/ }))
    expect(screen.queryByRole('group', { name: 'Colour' })).toBeNull()
    await user.keyboard('{Escape}')

    ;(document.activeElement as HTMLElement).blur()
    await user.tab()
    expect(screen.getByRole('button', { name: /paintings/ })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: /both museums/ })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'all colours' })).toHaveFocus()
  })
})
