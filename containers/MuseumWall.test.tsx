// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MuseumCanvasProps } from '@/components/museum/MuseumCanvas'
import { forgetPicks } from '@/lib/picks'
import { sampleArtwork, sampleMomaArtwork } from '@/tests/fixtures/artworks'
import { MuseumWall } from './MuseumWall'

// The real canvas needs a laid-out window; this stand-in lists what it was handed and picks on click.
vi.mock('@/components/museum/MuseumCanvas', () => ({
  MuseumCanvas: ({ pieces, onToggle }: MuseumCanvasProps) => (
    <ul aria-label="Wall">
      {pieces.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onToggle(p.id)}>
            {p.title}
          </button>
        </li>
      ))}
    </ul>
  ),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

// The Met: a painting, a designed object, a work on paper. MoMA: a work on paper, a painting, a work on paper.
const pieces = [sampleArtwork(1), sampleArtwork(2), sampleArtwork(3), sampleMomaArtwork(4), sampleMomaArtwork(5), sampleMomaArtwork(6)]
const metOnly = pieces.filter((p) => p.source === 'met')

const onWall = () => within(screen.getByRole('list', { name: 'Wall' })).getAllByRole('button').map((b) => b.textContent)
const picks = () => within(screen.getByRole('region', { name: 'Your picks' })).getAllByRole('button', { name: /^Remove/ }).map((b) => b.getAttribute('aria-label'))

// The filters read as a sentence, "Showing {type} from {museum} in {colour}", whose three blanks open menus.
const sentence = () => screen.getByText((_, el) => el?.tagName === 'P' && Boolean(el.textContent?.startsWith('Showing')))
const said = () => sentence().textContent?.replace(/▾/g, '')
const phrase = (which: 'kind' | 'museum') => within(sentence()).getAllByRole('button')[which === 'kind' ? 0 : 1]
async function choose(user: ReturnType<typeof userEvent.setup>, which: 'kind' | 'museum', name: string) {
  await user.click(phrase(which))
  await user.click(screen.getByRole('radio', { name }))
}

beforeEach(() => sessionStorage.clear())
afterEach(cleanup)

describe('MuseumWall', () => {
  it('shows both museums at first, narrows the wall to one, and keeps picks from the other in the create bar', async () => {
    const user = userEvent.setup()
    render(<MuseumWall pieces={pieces} />)
    expect(said()).toBe('Showing every type of art from both museums in all colours')
    expect(onWall()).toHaveLength(6)
    await user.tab()
    expect(phrase('kind')).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Harbour at first light' }))
    await choose(user, 'museum', 'MoMA')
    expect(onWall()).toEqual(['Woman in a red shawl', 'Linen study, pale', 'Night garden with lanterns'])
    expect(picks()).toEqual(['Remove Harbour at first light'])

    await user.click(screen.getByRole('button', { name: 'Linen study, pale' }))
    expect(picks()).toEqual(['Remove Harbour at first light', 'Remove Linen study, pale'])
  })

  it('narrows by type within the chosen museum and offers only the types it has', async () => {
    const user = userEvent.setup()
    render(<MuseumWall pieces={pieces} />)
    await choose(user, 'museum', 'MoMA')
    await user.click(phrase('kind'))
    expect(screen.getByRole('radio', { name: 'Design & objects' })).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Works on paper' }))
    expect(onWall()).toEqual(['Woman in a red shawl', 'Night garden with lanterns'])
  })

  it('falls back to every type when the new museum has none of the chosen one', async () => {
    const user = userEvent.setup()
    render(<MuseumWall pieces={pieces} />)
    await choose(user, 'kind', 'Design & objects')
    expect(onWall()).toEqual(['Gilded box with cranes'])
    await choose(user, 'museum', 'MoMA')
    expect(said()).toBe('Showing every type of art from MoMA in all colours')
    expect(onWall()).toHaveLength(3)
  })

  it('remembers the choice for the session, and falls back to every museum when the remembered one has no pieces', async () => {
    const user = userEvent.setup()
    const first = render(<MuseumWall pieces={pieces} />)
    await choose(user, 'museum', 'MoMA')
    first.unmount()

    const again = render(<MuseumWall pieces={pieces} />)
    expect(said()).toBe('Showing every type of art from MoMA in all colours')
    again.unmount()

    render(<MuseumWall pieces={metOnly} />)
    expect(said()).toBe('Showing every type of art from both museums in all colours')
    await user.click(phrase('museum'))
    expect(screen.getByRole('radio', { name: 'MoMA' })).toBeDisabled()
    expect(onWall()).toHaveLength(3)
  })

  it('narrows by colour with the museum, saves all three, and Start over opens on everything again', async () => {
    const user = userEvent.setup()
    const first = render(<MuseumWall pieces={pieces} />)
    await choose(user, 'museum', 'MoMA')
    await user.click(within(sentence()).getAllByRole('button')[2])
    await user.click(screen.getByRole('radio', { name: 'Blue & violet' }))
    expect(said()).toBe('Showing every type of art from MoMA in blue & violet')
    expect(onWall()).toEqual(['Night garden with lanterns'])
    first.unmount()

    const again = render(<MuseumWall pieces={pieces} />)
    expect(said()).toBe('Showing every type of art from MoMA in blue & violet')
    expect(onWall()).toEqual(['Night garden with lanterns'])
    again.unmount()

    forgetPicks()
    render(<MuseumWall pieces={pieces} />)
    expect(said()).toBe('Showing every type of art from both museums in all colours')
    expect(onWall()).toHaveLength(6)
  })
})
