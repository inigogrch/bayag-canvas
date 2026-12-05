// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { sampleArtwork, sampleArtworks } from '@/tests/fixtures/artworks'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import type { FlowActions, FlowView } from '@/lib/contracts/flow'
import { flowConfig } from './flow/flow.config'
import { ArtTile } from './museum/ArtTile'
import { PickTray } from './museum/PickTray'
import { MuseumStatus } from './museum/MuseumStatus'
import { CardDetails } from './flow/CardDetails'
import { MakingMoment } from './flow/MakingMoment'
import { FlowStage } from './flow/FlowStage'
import { CardScene } from './card/CardScene'
import { Envelope } from './envelope/Envelope'
import { CardSpread } from './cards/CardSpread'
import { cardsConfig } from './cards/cards.config'

afterEach(cleanup)

// Components render under Vitest without the framework's font loader.
vi.mock('next/font/google', () => {
  throw new Error('components must not import next/font')
})

const noop = () => {}

describe('ArtTile', () => {
  it('spreads controls on its root button', () => {
    const onClick = vi.fn()
    render(<ArtTile artwork={sampleArtwork(1)} picked={false} pickNumber={null} canPick active={false} controls={{ onClick, tabIndex: -1 }} />)
    const button = screen.getByRole('button', { name: 'Harbour at first light, Ines Calder' })
    expect(button.getAttribute('tabindex')).toBe('-1')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('PickTray', () => {
  it('disables the main button with no picks', () => {
    render(<PickTray picks={[]} max={5} notice={null} onRemove={noop} onClear={noop} onMakeCard={noop} />)
    expect(screen.getByRole('button', { name: /make my card/i })).toBeDisabled()
  })

  it('calls its handlers and shows the notice', () => {
    const onRemove = vi.fn()
    const onMakeCard = vi.fn()
    render(<PickTray picks={sampleArtworks(2)} max={5} notice="Only five" onRemove={onRemove} onClear={noop} onMakeCard={onMakeCard} />)
    fireEvent.click(screen.getByRole('button', { name: /remove gilded box with cranes/i }))
    expect(onRemove).toHaveBeenCalledWith('met-2')
    fireEvent.click(screen.getByRole('button', { name: /make my card/i }))
    expect(onMakeCard).toHaveBeenCalledOnce()
    expect(screen.getByRole('status').textContent).toContain('Only five')
  })
})

describe('MuseumStatus', () => {
  it('shows the real error and a retry', () => {
    const onRetry = vi.fn()
    render(<MuseumStatus status="error" message="The catalog is empty" onRetry={onRetry} />)
    expect(screen.getByText('The catalog is empty')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

describe('CardDetails', () => {
  it('has labelled, length-capped inputs for the names and the lines, and submits', () => {
    const onFromChange = vi.fn()
    const onMessageChange = vi.fn()
    const onSubmit = vi.fn()
    render(
      <CardDetails picks={sampleArtworks(1)} from="" to="" message="" onFromChange={onFromChange} onToChange={noop}
        onMessageChange={onMessageChange} onSubmit={onSubmit} onBack={noop} />,
    )
    const from = screen.getByLabelText(/from/i)
    expect(from).toHaveAttribute('maxlength', String(flowConfig.nameMaxLength))
    expect(screen.getByLabelText(/^for/i)).toHaveAttribute('maxlength', String(flowConfig.nameMaxLength))
    const message = screen.getByLabelText(/personal message/i)
    expect(message).toHaveAttribute('maxlength', String(flowConfig.messageMaxLength))
    fireEvent.change(from, { target: { value: 'Ana' } })
    expect(onFromChange).toHaveBeenCalledWith('Ana')
    fireEvent.change(message, { target: { value: 'Hello' } })
    expect(onMessageChange).toHaveBeenCalledWith('Hello')
    fireEvent.click(screen.getByRole('button', { name: /create card/i }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })
})

describe('MakingMoment', () => {
  it('shows the real error with a retry', () => {
    const onRetry = vi.fn()
    render(<MakingMoment picks={sampleArtworks(1)} from="" to="" error="The server is down" onRetry={onRetry} onBack={noop} />)
    expect(screen.getByText('The server is down')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('offers a way back while the card is being made and after it failed', () => {
    const onBack = vi.fn()
    const { rerender } = render(<MakingMoment picks={sampleArtworks(1)} from="" to="Sam" error={null} onRetry={noop} onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: /back/i }))
    rerender(<MakingMoment picks={sampleArtworks(1)} from="" to="Sam" error="The server is down" onRetry={noop} onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: /back/i }))
    expect(onBack).toHaveBeenCalledTimes(2)
  })
})

describe('CardScene', () => {
  it('puts the card variables on its root, shows the face for the fold state and calls the fold handlers', () => {
    const onOpen = vi.fn()
    const onFlip = vi.fn()
    const card = sampleCard()
    const { rerender, container } = render(
      <CardScene card={card} fold="closed" reading={{ status: 'ready' }} onOpen={onOpen} onClose={noop} onFlip={onFlip} onRetryReading={noop} />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.style.getPropertyValue('--color-ground')).toBe('#0E1520')
    expect(root.style.getPropertyValue('--color-support-3')).toBe('#C8B27A')
    expect(root.style.getPropertyValue('--font-heading')).toBe('var(--font-fraunces)')
    expect(screen.getByText('Cool water, warm gold')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /open the card/i }))
    expect(onOpen).toHaveBeenCalledOnce()

    rerender(<CardScene card={card} fold="open" reading={{ status: 'ready' }} onOpen={onOpen} onClose={noop} onFlip={onFlip} onRetryReading={noop} />)
    expect(screen.getByText(card.reading!.text)).toBeInTheDocument()
    expect(screen.getByText(card.message!)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /turn it over/i }))
    expect(onFlip).toHaveBeenCalledOnce()
  })

  it('shows a failed reading with a retry', () => {
    const onRetryReading = vi.fn()
    render(<CardScene card={sampleCardWithoutReading()} fold="open" reading={{ status: 'failed', message: 'The model timed out' }} onOpen={noop} onClose={noop} onFlip={noop} onRetryReading={onRetryReading} />)
    expect(screen.getByText('The model timed out')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(onRetryReading).toHaveBeenCalledOnce()
  })
})

describe('FlowStage', () => {
  const actions = Object.fromEntries(
    ['removePick', 'clearPicks', 'startCard', 'setFrom', 'setTo', 'setMessage', 'backToPicking', 'backToDetails', 'makeCard', 'retryReading', 'openCard', 'closeCard', 'flipCard', 'backToMuseum', 'startOver'].map((k) => [k, vi.fn()]),
  ) as unknown as FlowActions
  const view: FlowView = {
    step: 'details', picks: sampleArtworks(1), maxPicks: 5, pickNotice: null, from: '', to: '', message: '',
    card: null, shareUrl: null, cardError: null, reading: { status: 'idle' }, fold: 'closed', actions,
  }

  it('always places the museum and renders the current step', () => {
    render(<FlowStage view={view} museum={<div>the grid</div>} />)
    expect(screen.getByText('the grid')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(actions.backToPicking).toHaveBeenCalledOnce()
  })

  it('goes back to the details from the making step', () => {
    render(<FlowStage view={{ ...view, step: 'making' }} museum={<div>the grid</div>} />)
    fireEvent.click(screen.getByRole('button', { name: /back/i }))
    expect(actions.backToDetails).toHaveBeenCalledOnce()
  })

  it('offers to share the finished card, and to start over', () => {
    const shareUrl = 'http://localhost/c/abc'
    render(<FlowStage view={{ ...view, step: 'card', card: sampleCard(), shareUrl }} museum={<div>the grid</div>} />)
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start over' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to the museum' })).toBeNull()
  })
})

describe('Envelope', () => {
  it('opens from a labelled button and keeps the card unreachable until then', () => {
    const onOpen = vi.fn()
    const { container, rerender } = render(
      <Envelope open={false} onOpen={onOpen} to="Ada" from="Sam" titles={['Harbour at first light', null]} sources={['met', 'met']}>
        <button type="button">inside the card</button>
      </Envelope>,
    )
    expect(container.querySelector('[inert]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open the envelope for Ada' }))
    expect(onOpen).toHaveBeenCalledOnce()
    expect(container.textContent).toContain('For Ada')
    expect(container.textContent).toContain('from Sam')
    expect(container.textContent).toContain('II. Untitled')

    rerender(
      <Envelope open onOpen={onOpen} to="Ada" from="Sam" titles={['Harbour at first light']} sources={['met']}>
        <button type="button">inside the card</button>
      </Envelope>,
    )
    expect(screen.queryByRole('button', { name: /open the envelope/i })).toBeNull()
    expect(container.querySelector('[inert]')).toBeNull()
  })

  it('prints no sender line when there is no name', () => {
    const { container } = render(
      <Envelope open={false} onOpen={noop} to={null} from={null} titles={[]} sources={[]}>
        <div />
      </Envelope>,
    )
    expect(screen.getByRole('button', { name: 'Open the envelope' })).toBeTruthy()
    expect(container.textContent).toContain('For you')
    expect(container.textContent).not.toContain('from ')
  })

  it.each([
    {
      museums: 'the Met alone',
      sources: ['met', 'met'] as const,
      about: 'Two works, chosen from the public-domain collection of a museum on Fifth Avenue, and put together as a card for one person.',
      seal: 'THE MUSEUM CARD · PUBLIC DOMAIN · FIFTH AVENUE ·',
    },
    {
      museums: 'MoMA alone',
      sources: ['moma', 'moma'] as const,
      about: 'Two works, chosen from the early modern collection of a museum on 53rd Street, and put together as a card for one person.',
      seal: 'THE MUSEUM CARD · EARLY MODERN · 53RD STREET ·',
    },
    {
      museums: 'both museums',
      sources: ['moma', 'met'] as const,
      about: 'Two works, chosen from the collections of two museums in New York, and put together as a card for one person.',
      seal: 'THE MUSEUM CARD · TWO MUSEUMS · NEW YORK CITY ·',
    },
  ])('names where the pieces came from for $museums', ({ sources, about, seal }) => {
    const { container } = render(
      <Envelope open={false} onOpen={noop} to={null} from={null} titles={['Harbour at first light', null]} sources={[...sources]}>
        <div />
      </Envelope>,
    )
    const printed = Array.from(container.querySelectorAll('tspan'), (t) => t.textContent).join(' ')
    expect(printed).toContain(about)
    expect(container.textContent).toContain(seal)
  })
})

describe('CardSpread', () => {
  it('opens from the sealed envelope and, once open, shows the note and a card per piece', () => {
    const onOpen = vi.fn()
    const card = sampleCard()
    render(<CardSpread card={card} readingError={null} open={false} onOpen={onOpen} config={cardsConfig} />)
    fireEvent.click(screen.getByRole('button', { name: /open the envelope for sam/i }))
    expect(onOpen).toHaveBeenCalledOnce()
    expect(screen.queryByRole('group', { name: 'The note' })).toBeNull()

    // A card that is already open (say, after a refresh) comes up with its cards out.
    cleanup()
    render(<CardSpread card={card} readingError={null} open onOpen={onOpen} config={cardsConfig} />)
    expect(screen.getByRole('group', { name: 'The note' }).textContent).toContain(card.reading!.name)
    for (const piece of card.pieces) {
      expect(screen.getByRole('group', { name: new RegExp(piece.title!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeTruthy()
    }
  })

  it('puts the cards back on a click off them, but not on a click on a card', () => {
    const onClose = vi.fn()
    const card = sampleCard()
    const { container } = render(<CardSpread card={card} readingError={null} open onOpen={noop} onClose={onClose} config={cardsConfig} />)
    // A click on a card opens it large rather than putting the cards back.
    fireEvent.click(screen.getByRole('group', { name: 'The note' }))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(container.firstElementChild!) // closes the large view
    fireEvent.click(container.firstElementChild!) // now puts the cards back
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('opens a card large on click, and closes it with a second click, the overlay or Escape before the envelope', () => {
    const onClose = vi.fn()
    const { container } = render(<CardSpread card={sampleCard()} readingError={null} open onOpen={noop} onClose={onClose} config={cardsConfig} />)
    const note = screen.getByRole('group', { name: 'The note' })

    fireEvent.click(note)
    expect(note).toHaveAttribute('data-expanded')
    fireEvent.click(note)
    expect(note).not.toHaveAttribute('data-expanded')

    // While a card is open large, a click off it closes the large view, not the envelope.
    fireEvent.click(note)
    fireEvent.click(container.firstElementChild!)
    expect(note).not.toHaveAttribute('data-expanded')
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(note)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(note).not.toHaveAttribute('data-expanded')
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('opens a card large from the keyboard', () => {
    render(<CardSpread card={sampleCard()} readingError={null} open onOpen={noop} config={cardsConfig} />)
    const note = screen.getByRole('group', { name: 'The note' })
    fireEvent.keyDown(note, { key: 'Enter' })
    expect(note).toHaveAttribute('data-expanded')
  })

  it('prints the real error when the note could not be written', () => {
    render(<CardSpread card={sampleCardWithoutReading()} readingError="The model timed out" open onOpen={noop} config={cardsConfig} />)
    expect(screen.getByRole('group', { name: 'The note' }).textContent).toContain('The model timed out')
  })
})

describe('NoteCard period', () => {
  it('writes years before the common era as BCE', () => {
    const card = sampleCard({ facts: { ...sampleCard().facts, earliestYear: -500, latestYear: 1880 } })
    render(<CardSpread card={card} readingError={null} open onOpen={noop} config={cardsConfig} />)
    const note = screen.getByRole('group', { name: 'The note' })
    expect(note.textContent).toContain('500 BCE to 1880')
    expect(note.textContent).not.toContain('-500')
  })
})
