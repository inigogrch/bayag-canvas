import { describe, expect, it } from 'vitest'
import { copy } from '@/content/copy'
import { sampleArtwork, sampleArtworks } from '@/tests/fixtures/artworks'
import { sampleCard, sampleCardWithoutReading } from '@/tests/fixtures/card'
import { flowReducer, initialFlowState, restoreSaved, type FlowEvent, type FlowState } from './reducer'

function run(state: FlowState, ...events: FlowEvent[]): FlowState {
  return events.reduce(flowReducer, state)
}

const picked = (n: number): FlowState =>
  run(initialFlowState, ...sampleArtworks(n).map((artwork): FlowEvent => ({ type: 'togglePick', artwork })))

// A state on the card step, the way a finished run leaves it.
function onCard(reading: 'ready' | 'failed'): FlowState {
  const making = run(picked(3), { type: 'startCard' }, { type: 'makeStarted' })
  const card = sampleCardWithoutReading()
  const reply =
    reading === 'ready'
      ? { ok: true as const, value: { reading: sampleCard().reading!, fonts: sampleCard().fonts } }
      : { ok: false as const, message: 'The note writer is busy.' }
  return run(making, { type: 'cardBuilt', run: making.run, card }, { type: 'makeFinished', run: making.run, reading: reply })
}

describe('picking', () => {
  it('adds a piece, and removes it when toggled again', () => {
    const one = picked(1)
    expect(one.picks.map((p) => p.id)).toEqual(['met-1'])
    expect(run(one, { type: 'togglePick', artwork: sampleArtwork(1) }).picks).toEqual([])
  })

  it('refuses a sixth piece with a notice, and the next successful change clears it', () => {
    const refused = run(picked(5), { type: 'togglePick', artwork: sampleArtwork(6) })
    expect(refused.picks).toHaveLength(5)
    expect(refused.pickNotice).toBe(copy.picks.limitReached)
    const removed = run(refused, { type: 'removePick', id: 'met-2' })
    expect(removed.pickNotice).toBeNull()
    expect(removed.picks.map((p) => p.id)).toEqual(['met-1', 'met-3', 'met-4', 'met-5'])
  })

  it('needs at least one pick to start a card, and keeps the picks on the way back', () => {
    expect(run(initialFlowState, { type: 'startCard' }).step).toBe('museum')
    const details = run(picked(2), { type: 'startCard' })
    expect(details.step).toBe('details')
    const back = run(details, { type: 'backToPicking' })
    expect(back.step).toBe('museum')
    expect(back.picks).toHaveLength(2)
  })
})

describe('making the card', () => {
  it('moves to making, and on to a closed card with its note once the run finishes', () => {
    const ready = onCard('ready')
    expect(ready.step).toBe('card')
    expect(ready.fold).toBe('closed')
    expect(ready.reading).toEqual({ status: 'ready' })
    expect(ready.card?.reading).toEqual(sampleCard().reading)
    expect(ready.card?.fonts).toEqual(sampleCard().fonts)
  })

  it('shows the card without a note when only the note failed', () => {
    const failed = onCard('failed')
    expect(failed.step).toBe('card')
    expect(failed.card?.reading).toBeNull()
    expect(failed.reading).toEqual({ status: 'failed', message: 'The note writer is busy.' })
  })

  it('stays in making with the real message when building the card failed, and a new run clears it', () => {
    const making = run(picked(1), { type: 'startCard' }, { type: 'makeStarted' })
    const failed = run(making, { type: 'cardFailed', run: making.run, message: 'Two of your pieces are gone.' })
    expect(failed.step).toBe('making')
    expect(failed.cardError).toBe('Two of your pieces are gone.')
    const retry = run(failed, { type: 'makeStarted' })
    expect(retry.cardError).toBeNull()
    expect(retry.run).not.toBe(making.run)
  })

  it('ignores a reply for a run that was abandoned', () => {
    const making = run(picked(1), { type: 'startCard' }, { type: 'makeStarted' })
    const back = run(making, { type: 'backToDetails' })
    expect(back.step).toBe('details')
    const late = run(back, { type: 'cardBuilt', run: making.run, card: sampleCardWithoutReading() })
    expect(late).toBe(back)
  })

  it('does not start a second run while one is in flight', () => {
    const making = run(picked(1), { type: 'startCard' }, { type: 'makeStarted' })
    expect(run(making, { type: 'makeStarted' })).toBe(making)
  })
})

describe('the card', () => {
  it('opens, flips both ways and closes from either face', () => {
    const closed = onCard('ready')
    expect(run(closed, { type: 'flipCard' }).fold).toBe('closed')
    const open = run(closed, { type: 'openCard' })
    expect(open.fold).toBe('open')
    const back = run(open, { type: 'flipCard' })
    expect(back.fold).toBe('back')
    expect(run(back, { type: 'flipCard' }).fold).toBe('open')
    expect(run(back, { type: 'closeCard' }).fold).toBe('closed')
  })

  it('fills the note on a successful retry, and ignores the retry reply once the card is left', () => {
    const retrying = run(onCard('failed'), { type: 'readingRetried' })
    expect(retrying.reading).toEqual({ status: 'pending' })
    expect(run(retrying, { type: 'readingRetried' })).toBe(retrying)
    const reply = { ok: true as const, value: { reading: sampleCard().reading!, fonts: sampleCard().fonts } }
    const done = run(retrying, { type: 'readingSettled', run: retrying.run, reading: reply })
    expect(done.reading).toEqual({ status: 'ready' })
    expect(done.card?.reading).toEqual(sampleCard().reading)
    expect(done.card?.fonts.id).toBe('pairing-4')

    const left = run(retrying, { type: 'backToMuseum' })
    expect(left.step).toBe('museum')
    expect(left.picks).toHaveLength(3)
    expect(left.card).toBeNull()
    expect(run(left, { type: 'readingSettled', run: retrying.run, reading: reply })).toBe(left)
  })

  it('starts over with no picks, names or card', () => {
    const named = run(onCard('ready'), { type: 'setFrom', value: 'Ana' }, { type: 'setMessage', value: 'Hi' })
    const fresh = run(named, { type: 'startOver' })
    expect(fresh).toEqual({ ...initialFlowState, run: fresh.run })
    expect(fresh.run).not.toBe(named.run)
  })
})

describe('restoring after a refresh', () => {
  const saved = (state: Partial<FlowState>) => ({ ...initialFlowState, ...state })

  it('brings a refresh during making back to the details step', () => {
    const restored = restoreSaved(saved({ step: 'making', picks: sampleArtworks(2), from: 'Ana', reading: { status: 'pending' } }))
    expect(restored).toMatchObject({ step: 'details', from: 'Ana', card: null, reading: { status: 'idle' } })
    expect(restored.picks).toHaveLength(2)
  })

  it('keeps a finished card with its note ready', () => {
    const restored = restoreSaved(saved({ step: 'card', picks: sampleArtworks(3), card: sampleCard(), fold: 'open', reading: { status: 'ready' } }))
    expect(restored).toMatchObject({ step: 'card', fold: 'open', reading: { status: 'ready' } })
    expect(restored.card?.reading).toEqual(sampleCard().reading)
  })

  it('offers the retry for a card whose note was still coming, and keeps a real failure message', () => {
    const card = sampleCardWithoutReading()
    const pending = restoreSaved(saved({ step: 'card', picks: sampleArtworks(3), card, reading: { status: 'pending' } }))
    expect(pending.reading).toEqual({ status: 'failed', message: expect.stringContaining('Try again') })
    const failed = restoreSaved(saved({ step: 'card', picks: sampleArtworks(3), card, reading: { status: 'failed', message: 'Busy.' } }))
    expect(failed.reading).toEqual({ status: 'failed', message: 'Busy.' })
  })

  it('ignores a saved copy that does not have the right shape', () => {
    expect(restoreSaved({ step: 'card', picks: 'nope' })).toEqual({})
    expect(restoreSaved(null)).toEqual({})
  })
})
