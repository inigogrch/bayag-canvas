import { z } from 'zod'
import { copy } from '@/content/copy'
import type { ReadingResponse } from '@/lib/contracts/api'
import { artworkSchema, type Artwork } from '@/lib/contracts/artwork'
import {
  flowStepSchema,
  foldStateSchema,
  readingStatusSchema,
  type FlowStep,
  type FoldState,
  type ReadingStatus,
} from '@/lib/contracts/flow'
import { tasteCardSchema, type TasteCard } from '@/lib/contracts/taste-card'
import type { Reply } from './requests'

export const MAX_PICKS = 5

export interface FlowState {
  step: FlowStep
  picks: Artwork[]
  pickNotice: string | null
  from: string
  to: string
  message: string
  card: TasteCard | null
  cardError: string | null
  reading: ReadingStatus
  fold: FoldState
  // The run that replies must belong to. Starting a run or abandoning one moves it on,
  // so a reply that arrives for an older run is ignored.
  run: number
}

export const initialFlowState: FlowState = {
  step: 'museum',
  picks: [],
  pickNotice: null,
  from: '',
  to: '',
  message: '',
  card: null,
  cardError: null,
  reading: { status: 'idle' },
  fold: 'closed',
  run: 0,
}

export type FlowEvent =
  | { type: 'togglePick'; artwork: Artwork }
  | { type: 'removePick'; id: string }
  | { type: 'clearPicks' }
  | { type: 'clearPickNotice' }
  | { type: 'startCard' }
  | { type: 'setFrom'; value: string }
  | { type: 'setTo'; value: string }
  | { type: 'setMessage'; value: string }
  | { type: 'backToPicking' }
  | { type: 'backToDetails' }
  | { type: 'makeStarted' }
  | { type: 'cardBuilt'; run: number; card: TasteCard }
  | { type: 'cardFailed'; run: number; message: string }
  | { type: 'makeFinished'; run: number; reading: Reply<ReadingResponse> }
  | { type: 'readingRetried' }
  | { type: 'readingSettled'; run: number; reading: Reply<ReadingResponse> }
  | { type: 'openCard' }
  | { type: 'closeCard' }
  | { type: 'flipCard' }
  | { type: 'backToMuseum' }
  | { type: 'startOver' }

// A card run is in flight from the moment it starts until the card is shown or building it failed.
export function canMakeCard(state: FlowState): boolean {
  if (state.picks.length === 0) return false
  return state.step === 'details' || (state.step === 'making' && state.cardError !== null)
}

export function canRetryReading(state: FlowState): boolean {
  return state.step === 'card' && state.card !== null && state.reading.status === 'failed'
}

// The card and reading status once the note has arrived or failed.
function withReading(card: TasteCard, reply: Reply<ReadingResponse>): Pick<FlowState, 'card' | 'reading'> {
  if (!reply.ok) return { card, reading: { status: 'failed', message: reply.message } }
  return { card: { ...card, reading: reply.value.reading, fonts: reply.value.fonts }, reading: { status: 'ready' } }
}

function setPicks(state: FlowState, picks: Artwork[]): FlowState {
  return { ...state, picks, pickNotice: null }
}

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  switch (event.type) {
    // Picks change only while the museum is on screen.
    case 'togglePick': {
      if (state.step !== 'museum') return state
      const { artwork } = event
      if (state.picks.some((p) => p.id === artwork.id)) return setPicks(state, state.picks.filter((p) => p.id !== artwork.id))
      if (state.picks.length >= MAX_PICKS) return { ...state, pickNotice: copy.picks.limitReached }
      return setPicks(state, [...state.picks, artwork])
    }
    case 'removePick':
      if (state.step !== 'museum' || !state.picks.some((p) => p.id === event.id)) return state
      return setPicks(state, state.picks.filter((p) => p.id !== event.id))
    case 'clearPicks':
      return state.step === 'museum' ? setPicks(state, []) : state
    case 'clearPickNotice':
      return state.pickNotice === null ? state : { ...state, pickNotice: null }

    case 'startCard':
      return state.step === 'museum' && state.picks.length > 0 ? { ...state, step: 'details', pickNotice: null } : state
    case 'setFrom':
      return { ...state, from: event.value }
    case 'setTo':
      return { ...state, to: event.value }
    case 'setMessage':
      return { ...state, message: event.value }
    case 'backToPicking':
      return state.step === 'details' ? { ...state, step: 'museum' } : state
    case 'backToDetails':
      if (state.step !== 'making') return state
      return { ...state, step: 'details', card: null, cardError: null, reading: { status: 'idle' }, run: state.run + 1 }

    case 'makeStarted':
      if (!canMakeCard(state)) return state
      return { ...state, step: 'making', card: null, cardError: null, reading: { status: 'idle' }, fold: 'closed', run: state.run + 1 }
    case 'cardBuilt':
      if (event.run !== state.run || state.step !== 'making') return state
      return { ...state, card: event.card, reading: { status: 'pending' } }
    case 'cardFailed':
      if (event.run !== state.run || state.step !== 'making') return state
      return { ...state, card: null, cardError: event.message, reading: { status: 'idle' } }
    case 'makeFinished':
      if (event.run !== state.run || state.step !== 'making' || !state.card) return state
      return { ...state, step: 'card', fold: 'closed', ...withReading(state.card, event.reading) }

    case 'readingRetried':
      return canRetryReading(state) ? { ...state, reading: { status: 'pending' }, run: state.run + 1 } : state
    case 'readingSettled':
      if (event.run !== state.run || state.step !== 'card' || !state.card || state.reading.status !== 'pending') return state
      return { ...state, ...withReading(state.card, event.reading) }

    case 'openCard':
      return state.step === 'card' && state.fold === 'closed' ? { ...state, fold: 'open' } : state
    case 'closeCard':
      return state.step === 'card' && state.fold !== 'closed' ? { ...state, fold: 'closed' } : state
    case 'flipCard':
      if (state.step !== 'card' || state.fold === 'closed') return state
      return { ...state, fold: state.fold === 'open' ? 'back' : 'open' }

    case 'backToMuseum':
      if (state.step !== 'card') return state
      return { ...state, step: 'museum', card: null, reading: { status: 'idle' }, fold: 'closed', run: state.run + 1 }
    case 'startOver':
      return { ...initialFlowState, run: state.run + 1 }
  }
}

// The part of the flow kept in sessionStorage.
export type SavedFlow = Pick<FlowState, 'step' | 'picks' | 'from' | 'to' | 'message' | 'card' | 'fold' | 'reading'>

export function saveable(state: FlowState): SavedFlow {
  const { step, picks, from, to, message, card, fold, reading } = state
  return { step, picks, from, to, message, card, fold, reading }
}

const savedFlowSchema = z.object({
  step: flowStepSchema,
  picks: z.array(artworkSchema).max(MAX_PICKS),
  from: z.string(),
  to: z.string(),
  message: z.string(),
  card: tasteCardSchema.nullable(),
  fold: foldStateSchema,
  reading: readingStatusSchema,
})

// What a refresh brings back. No run survives a reload: a refresh during making returns to the
// details step, and a card whose note never arrived offers the retry. A saved copy with the wrong
// shape (an older build, a hand edit) restores nothing.
export function restoreSaved(saved: unknown): Partial<FlowState> {
  const parsed = savedFlowSchema.safeParse(saved)
  if (!parsed.success) return {}
  const { step, picks, from, to, message, card, fold, reading } = parsed.data
  const names = { picks, from, to, message }
  const noCard = { card: null, reading: { status: 'idle' } as const, fold: 'closed' as const }

  if (step === 'card' && card) {
    if (card.reading) return { ...names, step, card, fold, reading: { status: 'ready' } }
    const lost = reading.status === 'failed' ? reading : { status: 'failed' as const, message: copy.errors.readingInterrupted }
    return { ...names, step, card, fold, reading: lost }
  }
  if (picks.length === 0) return { ...names, ...noCard, step: 'museum' }
  if (step === 'museum') return { ...names, ...noCard, step }
  return { ...names, ...noCard, step: 'details' }
}
