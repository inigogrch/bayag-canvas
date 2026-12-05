'use client'

import type { TasteCard } from '@/lib/contracts/taste-card'
import { cardCopy } from '@/content/card-copy'
import { Paperclip } from './Paperclip'
import { Printed } from './Printed'
import { HAND, INK, INK_SOFT, SANS, SERIF, Sheet } from './Sheet'

export const NOTE_W = 300
export const NOTE_H = 400

/**
 * The written note: the card's name, the note, its traits and ruled fields.
 * The sender's own lines ride on a glassine slip clipped to it.
 */
export function NoteCard({
  card, readingError, seed, tone, hue, chroma, slipOpacity, paperclip, tucked = false, slideSeconds = 0.6,
}: {
  card: TasteCard
  readingError: string | null
  seed: number
  tone: number
  /** The paper's colour, when the card takes its look from its pieces. */
  hue?: number
  chroma?: number
  slipOpacity: number
  paperclip: boolean
  /** In the envelope the slip sits inside the note's edges; once dealt it slides out past them. */
  tucked?: boolean
  slideSeconds?: number
}) {
  const reading = card.reading
  const name = reading?.name ?? cardCopy.noteMissingName
  const words = reading ? reading.text.split(/\s+/).length : 0
  const bodySize = Math.max(9.5, Math.min(12.5, 13.5 - words / 28))
  const headSize = Math.max(18, Math.min(27, 34 - name.length * 0.55))
  const fields: [string, string][] = [
    [cardCopy.fields.for, card.to ?? cardCopy.blank],
    [cardCopy.fields.from, card.from ?? cardCopy.blank],
    [cardCopy.fields.works, cardCopy.works(card.pieces.length)],
    [cardCopy.fields.period, cardCopy.period(card.facts.earliestYear, card.facts.latestYear)],
  ]
  const signOff = cardCopy.signOff(card.from)

  return (
    <div style={{ position: 'relative', width: NOTE_W, height: NOTE_H }}>
      <Sheet w={NOTE_W} h={NOTE_H} seed={seed} salt="note" tone={tone} hue={hue} chroma={chroma}>
        {/* Everything printed on the card reads as ink on the paper, not type laid over it. */}
        <Printed seed={seed} style={{ position: 'absolute', inset: '22px 24px', display: 'flex', flexDirection: 'column', color: INK }}>
          <h3 style={{ margin: '4px 0 14px', fontFamily: SERIF, fontWeight: 400, fontSize: headSize, lineHeight: 1.05, letterSpacing: '-0.01em', textWrap: 'balance' }}>
            {name}
          </h3>
          {reading ? (
            <p style={{ margin: 0, fontFamily: SANS, fontSize: bodySize, lineHeight: 1.5, flex: '1 1 auto', overflow: 'hidden' }}>{reading.text}</p>
          ) : (
            <p style={{ margin: 0, fontFamily: SANS, fontSize: 11, lineHeight: 1.5, fontStyle: 'italic', color: INK_SOFT, flex: '1 1 auto' }}>
              {readingError}
            </p>
          )}
          {reading && reading.traits.length > 0 && (
            <div style={{ fontFamily: SANS, fontSize: 7.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: INK_SOFT, margin: '8px 0 10px' }}>
              {reading.traits.join(' · ')}
            </div>
          )}
          <dl style={{ margin: 0 }}>
            {fields.map(([label, value]) => (
              <div key={label} style={{ display: 'grid', gridTemplateColumns: '64px 1fr', alignItems: 'baseline', borderBottom: `0.5px solid ${INK_SOFT}`, padding: '4px 0 3px' }}>
                <dt style={{ fontFamily: SANS, fontSize: 7, letterSpacing: '0.14em', color: INK_SOFT }}>{label}</dt>
                <dd style={{ margin: 0, fontFamily: SANS, fontSize: 9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</dd>
              </div>
            ))}
          </dl>
        </Printed>
      </Sheet>

      {card.message && (
        <div
          style={{
            position: 'absolute',
            right: 10,
            bottom: 12,
            // Slides out by transform, so the move is the compositor's and nothing is laid out again.
            transition: `transform ${slideSeconds}s cubic-bezier(0.22, 1, 0.36, 1)`,
            width: NOTE_W * 0.6,
            minHeight: NOTE_H * 0.26,
            padding: '18px 16px 14px',
            transform: tucked ? 'rotate(3.5deg)' : 'translate(44px, 42px) rotate(3.5deg)',
            background: `rgba(246, 244, 238, ${slipOpacity})`,
            backdropFilter: 'var(--slip-blur, blur(1.4px))',
            WebkitBackdropFilter: 'var(--slip-blur, blur(1.4px))',
            boxShadow: '0 1px 2px rgba(0,0,0,0.18), inset 0 0 0 0.5px rgba(255,255,255,0.6)',
            color: INK,
          }}
        >
          <p style={{ margin: 0, fontFamily: HAND, fontSize: 18, lineHeight: 1.12 }}>{card.message}</p>
          {signOff && <p style={{ margin: '6px 0 0', fontFamily: HAND, fontSize: 17, textAlign: 'right' }}>{signOff}</p>}
          {paperclip && <Paperclip style={{ position: 'absolute', left: 14, top: -22, transform: 'rotate(-8deg)' }} />}
        </div>
      )}
    </div>
  )
}
