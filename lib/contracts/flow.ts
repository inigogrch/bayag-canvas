import { z } from 'zod'
import type { Artwork } from './artwork'
import type { TasteCard } from './taste-card'

export type FlowStep = 'museum' | 'details' | 'making' | 'card'
export type FoldState = 'closed' | 'open' | 'back'
export type ReadingStatus =
  | { status: 'idle' } | { status: 'pending' } | { status: 'ready' }
  | { status: 'failed'; message: string }
export interface FlowActions {
  removePick(id: string): void
  clearPicks(): void
  startCard(): void          // museum -> details; needs at least one pick
  setFrom(value: string): void
  setTo(value: string): void
  setMessage(value: string): void
  backToPicking(): void      // details -> museum, picks kept
  backToDetails(): void      // making -> details; abandons the run in flight and clears cardError
  makeCard(): void           // details -> making -> card; also the retry when building the card failed
  retryReading(): void
  openCard(): void
  closeCard(): void
  flipCard(): void           // open <-> back
  backToMuseum(): void       // card -> museum, picks kept
  startOver(): void          // clears picks, names and card
}
export interface FlowView {
  step: FlowStep
  picks: Artwork[]
  maxPicks: number           // 5
  pickNotice: string | null  // set briefly after a refused sixth pick
  from: string
  to: string
  message: string            // the sender's own lines, optional
  card: TasteCard | null     // never null when step is 'card'
  shareUrl: string | null    // a link that opens this card for anyone; null until the card is on screen
  cardError: string | null   // building the card failed: the real message
  reading: ReadingStatus
  fold: FoldState
  actions: FlowActions
}

// Runtime checks for the parts of the flow that are stored and restored.
export const flowStepSchema: z.ZodType<FlowStep> = z.enum(['museum', 'details', 'making', 'card'])
export const foldStateSchema: z.ZodType<FoldState> = z.enum(['closed', 'open', 'back'])
export const readingStatusSchema: z.ZodType<ReadingStatus> = z.discriminatedUnion('status', [
  z.object({ status: z.literal('idle') }),
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('ready') }),
  z.object({ status: z.literal('failed'), message: z.string() }),
])
