import { useStore } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'
import { flowConfig } from '@/components/flow/flow.config'
import { encodeCardPayload } from '@/lib/card/link'
import type { Artwork } from '@/lib/contracts/artwork'
import type { FlowActions, FlowView } from '@/lib/contracts/flow'
import {
  canMakeCard,
  canRetryReading,
  flowReducer,
  initialFlowState,
  MAX_PICKS,
  restoreSaved,
  saveable,
  type FlowEvent,
  type FlowState,
  type SavedFlow,
} from './reducer'
import { postCard, postReading } from './requests'

// How long the notice after a refused sixth pick stays up.
export const PICK_NOTICE_MS = 4000

const STORAGE_KEY = 'museum-card-flow'

// A browser that refuses site storage throws on reading sessionStorage at all. The flow then
// works as before but forgets itself on a refresh; the server has no storage either.
const noStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }

function sessionStore(): StateStorage {
  try {
    return window.sessionStorage
  } catch {
    return noStorage
  }
}

export interface FlowStore extends FlowState {
  actions: FlowActions
  // Picking is the grid's alone, so it is not one of the actions handed to the components.
  togglePick(artwork: Artwork): void
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createFlowStore() {
  return createStore<FlowStore>()(
    persist<FlowStore, [], [], SavedFlow>(
      (set, get) => {
        const dispatch = (event: FlowEvent) => set((state) => flowReducer(state, event))
        let noticeTimer: ReturnType<typeof setTimeout> | undefined

        function togglePick(artwork: Artwork) {
          dispatch({ type: 'togglePick', artwork })
          clearTimeout(noticeTimer)
          if (get().pickNotice) noticeTimer = setTimeout(() => dispatch({ type: 'clearPickNotice' }), PICK_NOTICE_MS)
        }

        // Builds the card, then asks for its note. The making step lasts at least minMakingMs
        // and until the note has arrived or failed.
        async function makeCard() {
          if (!canMakeCard(get())) return
          dispatch({ type: 'makeStarted' })
          const { run, picks, from, to, message } = get()
          const minimum = wait(flowConfig.minMakingMs)
          const built = await postCard({ pieces: picks.map((p) => p.id), from, to, message })
          if (get().run !== run) return
          if (!built.ok) {
            dispatch({ type: 'cardFailed', run, message: built.message })
            return
          }
          dispatch({ type: 'cardBuilt', run, card: built.value })
          // The names and the sender's lines never go to the note writer.
          const reading = await postReading({ pieces: built.value.pieces.map((p) => p.id) })
          await minimum
          dispatch({ type: 'makeFinished', run, reading })
        }

        async function retryReading() {
          if (!canRetryReading(get())) return
          dispatch({ type: 'readingRetried' })
          const { run, card } = get()
          if (!card) return
          const reading = await postReading({ pieces: card.pieces.map((p) => p.id) })
          dispatch({ type: 'readingSettled', run, reading })
        }

        const actions: FlowActions = {
          removePick: (id) => dispatch({ type: 'removePick', id }),
          clearPicks: () => dispatch({ type: 'clearPicks' }),
          startCard: () => dispatch({ type: 'startCard' }),
          setFrom: (value) => dispatch({ type: 'setFrom', value }),
          setTo: (value) => dispatch({ type: 'setTo', value }),
          setMessage: (value) => dispatch({ type: 'setMessage', value }),
          backToPicking: () => dispatch({ type: 'backToPicking' }),
          backToDetails: () => dispatch({ type: 'backToDetails' }),
          makeCard: () => void makeCard(),
          retryReading: () => void retryReading(),
          openCard: () => dispatch({ type: 'openCard' }),
          closeCard: () => dispatch({ type: 'closeCard' }),
          flipCard: () => dispatch({ type: 'flipCard' }),
          backToMuseum: () => dispatch({ type: 'backToMuseum' }),
          startOver: () => dispatch({ type: 'startOver' }),
        }

        return { ...initialFlowState, actions, togglePick }
      },
      {
        name: STORAGE_KEY,
        storage: createJSONStorage(sessionStore),
        partialize: saveable,
        merge: (saved, current) => ({ ...current, ...restoreSaved(saved) }),
        // The server and the first client paint both render the empty flow; the saved copy is
        // read only when restoreFlow() runs after mount, so the two never disagree.
        skipHydration: true,
      },
    ),
  )
}

export type FlowStoreApi = ReturnType<typeof createFlowStore>

export const flowStore = createFlowStore()

export function useFlowStore<T>(selector: (state: FlowStore) => T): T {
  return useStore(flowStore, selector)
}

// Call once from an effect after the first paint to bring back the picks, names and card
// saved in this tab's sessionStorage.
export function restoreFlow(): Promise<void> {
  return flowStore.persist.rehydrate()
}

// The one object the components are handed. The link exists only while the card is on screen
// and follows the card, so it changes when the note arrives.
export function toFlowView(state: FlowStore, origin: string): FlowView {
  const { step, picks, pickNotice, from, to, message, card, cardError, reading, fold, actions } = state
  const shareUrl = step === 'card' && card ? `${origin}/c/${encodeCardPayload(card)}` : null
  return { step, picks, maxPicks: MAX_PICKS, pickNotice, from, to, message, card, shareUrl, cardError, reading, fold, actions }
}
