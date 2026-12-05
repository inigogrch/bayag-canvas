// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { sampleCard } from '@/tests/fixtures/card'
import { CardSpread } from './CardSpread'
import { cardsConfig } from './cards.config'

afterEach(cleanup)

describe('CardSpread painting', () => {
  it('keeps a card in flight free of filters, and gives the shadow back at rest', () => {
    const card = sampleCard()
    const { rerender } = render(<CardSpread card={card} readingError={null} open onOpen={() => {}} config={cardsConfig} />)
    const note = () => screen.getByRole('group', { name: 'The note' })

    // At rest the shadow is on the card itself and nothing is promoted.
    expect(note().style.filter).toContain('drop-shadow')
    expect(note().style.willChange).toBe('auto')

    // Putting the cards back sends them in flight: the card moves on its own layer with no filter of its
    // own, its shadow is drawn inside it, and the note slip's backdrop blur is switched off.
    rerender(<CardSpread card={card} readingError={null} open={false} onOpen={() => {}} config={cardsConfig} />)
    expect(note().style.filter).toBe('')
    expect(note().style.willChange).toBe('transform')
    expect(note().className).toMatch(/moving/)
    expect((note().firstElementChild as HTMLElement).style.filter).toContain('drop-shadow')
  })
})
