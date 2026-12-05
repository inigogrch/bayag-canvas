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
  it('shows both groups with the labels people read, and the current choice', () => {
    setup()
    expect(screen.getByRole('group', { name: 'Museum' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Type of art' })).toBeInTheDocument()
    for (const name of ['All', 'Met', 'MoMA', 'All types', 'Paintings', 'Sculpture', 'Works on paper', 'Photographs', 'Design & objects', 'Textiles & fashion']) {
      expect(screen.getByRole('radio', { name })).toBeInTheDocument()
    }
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Paintings' })).toBeChecked()
  })

  it('calls back with the choice made, by pointer or keyboard', async () => {
    const user = userEvent.setup()
    const { onMuseumChange, onKindChange } = setup()
    await user.click(screen.getByRole('radio', { name: 'Met' }))
    expect(onMuseumChange).toHaveBeenCalledWith('met')
    await user.click(screen.getByRole('radio', { name: 'Paintings' }))
    await user.keyboard('{ArrowRight}')
    expect(onKindChange).toHaveBeenLastCalledWith('paper')
  })

  it('shows a choice that would empty the wall, but it cannot be chosen', async () => {
    const user = userEvent.setup()
    const { onMuseumChange, onKindChange } = setup()
    const moma = screen.getByRole('radio', { name: 'MoMA' })
    const sculpture = screen.getByRole('radio', { name: 'Sculpture' })
    expect(moma).toBeDisabled()
    expect(sculpture).toBeDisabled()
    await user.click(moma)
    await user.click(sculpture)
    expect(onMuseumChange).not.toHaveBeenCalled()
    expect(onKindChange).not.toHaveBeenCalled()
  })
})
