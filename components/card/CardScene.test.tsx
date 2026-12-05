// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FoldState, ReadingStatus } from '@/lib/contracts/flow'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { CardScene } from './CardScene'
import { cardVariants, coverVariants, spreadVariants, type FoldMotion } from './card.motion'

afterEach(cleanup)

const noop = () => {}
const faces = { closed: 'Front of the card', open: 'Inside of the card', back: 'Back of the card' } as const
const folds: FoldState[] = ['closed', 'open', 'back']

const failed: ReadingStatus = { status: 'failed', message: 'The model timed out' }

function scene(
  fold: FoldState,
  handlers: Partial<Record<'onOpen' | 'onClose' | 'onFlip' | 'onRetryReading', () => void>> = {},
  reading: ReadingStatus = failed,
) {
  return (
    <CardScene card={sampleCardWithoutReading()} fold={fold} reading={reading} onOpen={noop} onClose={noop} onFlip={noop}
      onRetryReading={noop} {...handlers} />
  )
}

describe('CardScene', () => {
  it.each(folds)('when %s, shows one face and keeps the others out of reach', (fold) => {
    render(scene(fold))
    for (const other of folds) {
      const name = faces[other]
      if (other === fold) {
        const face = screen.getByRole('group', { name })
        expect(face).not.toHaveAttribute('inert')
      } else {
        // Hidden from screen readers (no longer in the accessibility tree) and from the keyboard (inert).
        expect(screen.queryByRole('group', { name })).toBeNull()
        expect(screen.getByLabelText(name)).toHaveAttribute('inert')
      }
    }
  })

  it.each([
    ['closed', 'none', 'none'],
    ['open', 'rotateY(-180deg)', 'none'],
    ['back', 'none', 'rotateY(180deg)'],
  ] as const)('when %s, the cover hinge and the whole card sit where the fold state puts them', (fold, cover, card) => {
    const { container } = render(scene(fold))
    const part = (name: string) => container.querySelector(`[data-part="${name}"]`) as HTMLElement
    expect(part('cover').style.transform).toBe(cover)
    expect(part('card').style.transform).toBe(card)
  })

  it('opens, turns over, turns back and closes from the keyboard, keeping focus on the controls', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    const onFlip = vi.fn()
    const onClose = vi.fn()
    const handlers = { onOpen, onFlip, onClose }
    const { rerender } = render(scene('closed', handlers))

    const toggle = screen.getByRole('button', { name: 'Open the card' })
    toggle.focus()
    await user.keyboard('{Enter}')
    expect(onOpen).toHaveBeenCalledOnce()

    rerender(scene('open', handlers))
    expect(toggle).toHaveAccessibleName('Turn it over')
    expect(toggle).toHaveFocus()
    await user.keyboard(' ')
    expect(onFlip).toHaveBeenCalledOnce()

    rerender(scene('back', handlers))
    expect(toggle).toHaveAccessibleName('Turn it back')
    screen.getByRole('button', { name: 'Close the card' }).focus()
    await user.keyboard('{Enter}')
    expect(onClose).toHaveBeenCalledOnce()

    // The close control leaves with the open card; focus lands on the control that stays.
    rerender(scene('closed', handlers))
    expect(screen.queryByRole('button', { name: 'Close the card' })).toBeNull()
    expect(toggle).toHaveAccessibleName('Open the card')
    expect(toggle).toHaveFocus()
  })

  it('offers the retry on the inside when the note failed, and the museum links on the back', async () => {
    const user = userEvent.setup()
    const onRetryReading = vi.fn()
    const { rerender } = render(scene('open', { onRetryReading }))
    const retry = screen.getByRole('button', { name: 'Try again' })
    retry.focus()
    await user.keyboard('{Enter}')
    expect(onRetryReading).toHaveBeenCalledOnce()
    expect(screen.queryByRole('link')).toBeNull()

    // While the note is written again, the same button stays (unavailable) and keeps the focus.
    rerender(scene('open', { onRetryReading }, { status: 'pending' }))
    expect(retry).toHaveAccessibleName('Writing your note…')
    expect(retry).toHaveAttribute('aria-disabled', 'true')
    expect(retry).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onRetryReading).toHaveBeenCalledOnce()

    rerender(scene('back'))
    expect(screen.getByText('European Paintings, European Sculpture and Decorative Arts, Asian Art')).toBeInTheDocument()
    const card = sampleCard()
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(card.pieces.map((p) => p.museumUrl))
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })
})

// The rotation a part has reached, in degrees ('none' is no rotation).
function turn(container: HTMLElement, part: 'cover' | 'card') {
  const transform = (container.querySelector(`[data-part="${part}"]`) as HTMLElement).style.transform
  return transform === 'none' ? 0 : Number(/rotateY\((-?[\d.e-]+)deg\)/.exec(transform)![1])
}

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

describe('CardScene movement', () => {
  it('turning over an open card closes the cover first, then turns the card', async () => {
    const { container, rerender } = render(scene('open'))
    rerender(scene('back'))

    await waitFor(() => {
      const cover = turn(container, 'cover')
      expect(cover).toBeGreaterThan(-170)
      expect(cover).toBeLessThan(-10)
    })
    expect(turn(container, 'card')).toBe(0)

    await waitFor(
      () => {
        expect(turn(container, 'cover')).toBe(0)
        expect(turn(container, 'card')).toBe(180)
      },
      { timeout: 3000 },
    )
  })

  it('opening again while the cover is still closing swings it back at once', async () => {
    const { container, rerender } = render(scene('open'))
    rerender(scene('back'))
    await waitFor(() => expect(turn(container, 'cover')).toBeGreaterThan(-150))

    rerender(scene('open'))
    const pressedAt = turn(container, 'cover')
    await wait(350)
    // Had it waited for a card that never turned, the cover would still be where it was.
    expect(turn(container, 'cover')).toBeLessThan(pressedAt - 5)
    expect(turn(container, 'card')).toBe(0)
    await waitFor(() => expect(turn(container, 'cover')).toBe(-180), { timeout: 3000 })
  })
})

describe('card motion', () => {
  const variantSets = { cover: coverVariants, card: cardVariants, spread: spreadVariants }
  const resolve = (variant: unknown, motion: FoldMotion) =>
    (typeof variant === 'function' ? variant(motion) : variant) as { transition?: { duration?: number; delay?: number } }

  it('swaps every swing for an immediate change under reduced motion', () => {
    for (const variants of Object.values(variantSets)) {
      for (const to of folds) {
        for (const from of folds) {
          const where = { coverOpen: from === 'open', turned: from === 'back' }
          expect(resolve(variants[to], { ...where, reduced: false }).transition?.duration).toBeGreaterThan(0)
          const reduced = resolve(variants[to], { ...where, reduced: true }).transition
          expect(reduced?.duration).toBe(0)
          expect(reduced?.delay ?? 0).toBe(0)
        }
      }
    }
  })

  const coverIsOpen = { coverOpen: true, turned: false, reduced: false }
  const cardIsTurned = { coverOpen: false, turned: true, reduced: false }
  const neither = { coverOpen: false, turned: false, reduced: false }

  it('closes the cover before the card turns over, and opens it only once the card has turned back', () => {
    const coverCloses = resolve(coverVariants.back, coverIsOpen).transition!
    const cardTurns = resolve(cardVariants.back, coverIsOpen).transition!
    expect(cardTurns.delay).toBeGreaterThanOrEqual(coverCloses.duration!)

    const cardReturns = resolve(cardVariants.open, cardIsTurned).transition!
    const coverOpens = resolve(coverVariants.open, cardIsTurned).transition!
    expect(coverOpens.delay).toBeGreaterThanOrEqual(cardReturns.duration!)
    expect(resolve(coverVariants.open, neither).transition!.delay ?? 0).toBe(0)
  })

  it('waits only for a part that is really in the way', () => {
    // Open, then turn over, then open again before the card has started to turn:
    // the cover is partway closed and the card is not turned, so the cover swings back with no delay.
    expect(resolve(coverVariants.open, coverIsOpen).transition!.delay ?? 0).toBe(0)
    expect(resolve(spreadVariants.open, coverIsOpen).transition!.delay ?? 0).toBe(0)
    // Turning over before the cover has started to open: nothing to wait for.
    expect(resolve(cardVariants.back, neither).transition!.delay ?? 0).toBe(0)
  })
})
