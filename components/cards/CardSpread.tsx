'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { cardVars } from '@/lib/card/vars'
import { cardCopy } from '@/content/card-copy'
import { Envelope, ENVELOPE_SIZE } from '@/components/envelope/Envelope'
import { EnvelopeTilt } from '@/components/envelope/EnvelopeTilt'
import { lightVec, envelopeConfig } from '@/components/envelope/envelope.config'
import { ArtCard, artArtist, artCardSize, artTitle } from './ArtCard'
import type { CardsConfig } from './cards.config'
import { bounds, layoutSpread, layoutStack, type Placed } from './layout'
import { cardLook } from './look'
import { lookConfig } from './look.config'
import { NOTE_H, NOTE_W, NoteCard } from './NoteCard'
import styles from './cards.module.css'

type Phase = 'closed' | 'opening' | 'dealing' | 'spread' | 'gathering'

export interface CardSpreadProps {
  card: TasteCard
  /** The real message when the note could not be written. */
  readingError: string | null
  open: boolean
  onOpen(): void
  /** Asked to put the cards back: a click anywhere off the cards, or Escape, while they are out. */
  onClose?(): void
  config: CardsConfig
}

const EASE = [0.22, 1, 0.36, 1] as const
/** The expanded view: the card glides to the middle and grows; closing is a little quicker. */
const EXPAND = { open: 0.45, close: 0.34, fill: 0.82, maxArtWidth: 560, maxNoteWidth: 620 }
const MARGIN = 48

/**
 * The envelope, and the cards inside it: the written note plus one printed card per piece.
 * Once the flaps are open the cards are dealt out one by one into a spread where each can be
 * read; focusing a card brings it to the front, and clicking it (or Enter) opens it large in the
 * middle over a dimmed page.
 */
export function CardSpread({ card, readingError, open, onOpen, onClose, config: base }: CardSpreadProps) {
  const reduced = useReducedMotion() ?? false
  // What this card's own pieces decide about its look: where the cards land, each piece's frame,
  // the paper's tint and wear, and the seal's ink. Without it every card uses the config as given.
  const look = useMemo(() => (base.followPicks ? cardLook(card) : null), [base.followPicks, card])
  const cfg = useMemo(
    () => (look && lookConfig.followLayout ? { ...base, seed: look.seed, layout: look.layout } : base),
    [base, look],
  )
  const frameOf = (id: string) => look?.frames[id] ?? cfg.artStyle
  const [phase, setPhase] = useState<Phase>(open ? 'spread' : 'closed')
  // A sealed envelope arriving on the page fades up into place; an already-open card just appears.
  const [arrives] = useState(!open)
  const [order, setOrder] = useState<string[]>([])
  // The card opened large in the middle, if any.
  const [expanded, setExpanded] = useState<string | null>(null)
  const settled = useRef({ phase: 'closed' as Phase, count: 0 })

  const arts = useMemo(
    () =>
      card.pieces.map((a) => {
        const size = artCardSize(a, look?.frames[a.id] ?? cfg.artStyle, cfg.cardWidth, cfg.border)
        // The caption (title and artist) must stay readable wherever the card lands.
        const keep = { x0: 0, y0: size.h - size.caption - cfg.border * 0.5, x1: size.w, y1: size.h }
        return { artwork: a, ...size, keep, id: a.id }
      }),
    [card.pieces, look, cfg.artStyle, cfg.cardWidth, cfg.border],
  )
  const note = { id: 'note', w: NOTE_W, h: NOTE_H }
  const spread = useMemo(() => layoutSpread(arts, note, cfg), [arts, cfg]) // eslint-disable-line react-hooks/exhaustive-deps
  const stack = useMemo(() => layoutStack(arts, note, cfg.seed), [arts, cfg.seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = useMemo(() => [...arts.map((a) => a.id), 'note'], [arts])
  const zOf = (id: string) => {
    const i = order.indexOf(id)
    return i === -1 ? ids.indexOf(id) : ids.length + i
  }

  // Asked to open or close: the cards play their part first, and the envelope follows.
  const [asked, setAsked] = useState(open)
  if (open !== asked) {
    setAsked(open)
    if (open && phase === 'closed') setPhase('opening')
    if (!open && phase === 'opening') setPhase('closed')
    if (!open && (phase === 'dealing' || phase === 'spread')) {
      setOrder([])
      setExpanded(null)
      setPhase('gathering')
    }
  }

  // Escape puts the cards back too, for anyone using the keyboard.
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  const isOut = phase !== 'closed' && phase !== 'gathering'
  const expandedRef = useRef(expanded)
  useEffect(() => {
    expandedRef.current = expanded
  })
  useEffect(() => {
    if (!isOut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Escape closes the large view first, then puts the cards back.
      if (expandedRef.current) setExpanded(null)
      else closeRef.current?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOut])

  const onOpened = useCallback(() => setPhase((p) => (p === 'opening' ? 'dealing' : p)), [])

  const onCardSettled = () => {
    if (settled.current.phase !== phase) settled.current = { phase, count: 0 }
    settled.current.count += 1
    if (settled.current.count < ids.length) return
    setPhase((p) => (p === 'dealing' ? 'spread' : p === 'gathering' ? 'closed' : p))
  }

  // Camera: frame the envelope while it opens, then pull back to frame the whole spread.
  const env = envelopeAfter(cfg)
  const showSpread = phase === 'dealing' || phase === 'spread'
  const frame = useMemo(() => {
    const ew = (ENVELOPE_SIZE.width * (showSpread ? env.scale : 1)) / 2
    const eh = (ENVELOPE_SIZE.height * (showSpread ? env.scale : 1)) / 2
    const ey = showSpread ? env.y : 0
    let b = { x0: -ew, y0: ey - eh, x1: ew, y1: ey + eh }
    if (showSpread) {
      const c = bounds(spread)
      b = env.opacity === 0 && cfg.envelopeAfter === 'slide' ? c : { x0: Math.min(b.x0, c.x0), y0: Math.min(b.y0, c.y0), x1: Math.max(b.x1, c.x1), y1: Math.max(b.y1, c.y1) }
    }
    return { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, w: b.x1 - b.x0 + MARGIN * 2, h: b.y1 - b.y0 + MARGIN * 2 }
  }, [showSpread, spread, env.scale, env.y, env.opacity, cfg.envelopeAfter])

  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const scale = size.w ? Math.min(size.w / frame.w, size.h / frame.h, 1.3) : 0.5

  const [lx, ly] = lightVec(envelopeConfig)
  const shadow = (lift: number) =>
    `drop-shadow(${(-lx * (2 + lift * 6) * cfg.shadow).toFixed(2)}px ${(-ly * (3 + lift * 8) * cfg.shadow).toFixed(2)}px ${(4 + lift * 10) * cfg.shadow + 1}px rgba(0,0,0,${(0.35 + lift * 0.15).toFixed(2)}))`

  const renderFace = (p: Placed, tucked: boolean) => {
    if (p.id === 'note') {
      return (
        <NoteCard
          card={card}
          readingError={readingError}
          seed={cfg.seed}
          tone={cfg.paperTone}
          hue={lookConfig.tintNote ? look?.paperHue : undefined}
          chroma={lookConfig.tintNote ? look?.noteChroma : undefined}
          slipOpacity={cfg.slipOpacity}
          paperclip={cfg.paperclip}
          tucked={tucked}
          slideSeconds={reduced ? 0 : cfg.dealDuration}
        />
      )
    }
    const a = arts.find((x) => x.id === p.id)!
    return (
      <ArtCard
        artwork={a.artwork}
        style={frameOf(a.id)}
        width={cfg.cardWidth}
        border={cfg.border}
        seed={cfg.seed}
        tone={cfg.paperTone}
        hue={look?.paperHue}
        chroma={look?.pieceChroma}
        wear={look?.wear[a.id]}
      />
    )
  }

  const labelOf = (id: string) => {
    if (id === 'note') return cardCopy.noteLabel
    const a = arts.find((x) => x.id === id)!.artwork
    return cardCopy.artLabel(artTitle(a), artArtist(a))
  }

  // Whatever moves while the cards are dealt or gathered gets its own layer, drawn once and then only
  // moved; at rest the layers are dropped so everything is drawn sharp at its final size.
  const moving = phase === 'dealing' || phase === 'gathering'

  // Where an expanded card sits: the middle of the space, as large as fits (the pictures are 480 px,
  // so they stop growing before they blur).
  const expandedScale = (p: Placed) => {
    if (!size.w) return 1
    const maxW = p.id === 'note' ? EXPAND.maxNoteWidth : EXPAND.maxArtWidth
    const onScreen = Math.min((size.w * EXPAND.fill) / p.w, (size.h * EXPAND.fill) / p.h, maxW / p.w)
    return Math.max(1, onScreen / scale)
  }
  const toggleExpanded = (id: string) => {
    setOrder((o) => [...o.filter((x) => x !== id), id])
    setExpanded((e) => (e === id ? null : id))
  }

  const delayOf = (i: number) =>
    phase === 'gathering' ? (ids.length - 1 - i) * cfg.dealStagger * 0.5 : phase === 'spread' ? 0 : cfg.dealDelay + i * cfg.dealStagger

  return (
    <div
      ref={box}
      className={styles.space}
      style={cardVars(card) as CSSProperties}
      data-open={phase !== 'closed' ? '' : undefined}
      // Once the cards are out, a click anywhere that is not a card puts them back.
      onClick={(e) => {
        if (phase === 'closed' || phase === 'gathering' || !onClose) return
        if ((e.target as HTMLElement).closest('[role="group"]')) return
        if (expanded) return setExpanded(null)
        onClose()
      }}
    >
      <motion.div
        className={styles.camera}
        initial={false}
        animate={{ scale, x: -frame.cx * scale, y: -frame.cy * scale }}
        transition={reduced ? { duration: 0 } : { duration: cfg.dealDuration * 1.3, ease: EASE }}
      >
        <motion.div
          className={styles.envelope}
          style={{ left: -ENVELOPE_SIZE.width / 2, top: -ENVELOPE_SIZE.height / 2, willChange: moving ? 'transform' : 'auto' }}
          initial={false}
          animate={showSpread ? { scale: env.scale, y: env.y, opacity: env.opacity } : { scale: 1, y: 0, opacity: 1 }}
          transition={reduced ? { duration: 0 } : { duration: cfg.dealDuration * 1.2, ease: EASE }}
        >
          <motion.div
            initial={arrives ? { opacity: 0, y: 16, scale: 0.97 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={reduced ? { duration: 0 } : { duration: 0.4, ease: [0.32, 0.72, 0, 1], delay: 0.06 }}
          >
          <EnvelopeTilt active={phase === 'closed'}>
          <Envelope
            open={phase !== 'closed'}
            onOpen={onOpen}
            onOpened={onOpened}
            liftCard={false}
            to={card.to}
            from={card.from}
            titles={card.pieces.map((p) => p.title)}
            sources={card.pieces.map((p) => p.source)}
            inkHue={look?.inkHue}
          >
            {(phase === 'closed' || phase === 'opening') && (
              <div className={styles.slot} aria-hidden="true">
                {stack.map((p) => (
                  <div key={p.id} className={styles.card} style={{ transform: `translate(${p.x - p.w / 2}px, ${p.y - p.h / 2}px) rotate(${p.rot}deg)`, filter: shadow(0) }}>
                    {renderFace(p, true)}
                  </div>
                ))}
              </div>
            )}
          </Envelope>
          </EnvelopeTilt>
          </motion.div>
        </motion.div>

        {(phase === 'dealing' || phase === 'spread' || phase === 'gathering') && (
          <div className={styles.cards}>
            <AnimatePresence>
              {expanded && (
                <motion.div
                  key="overlay"
                  className={styles.overlay}
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: reduced ? { duration: 0 } : { duration: EXPAND.open, ease: [0.32, 0.72, 0, 1] } }}
                  exit={{ opacity: 0, transition: reduced ? { duration: 0 } : { duration: EXPAND.close, ease: [0.32, 0.72, 0, 1] } }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpanded(null)
                  }}
                />
              )}
            </AnimatePresence>
            {spread.map((p, i) => {
              const from = stack[i]
              const out = phase !== 'gathering'
              const to = out ? p : from
              // In flight the shadow sits inside the card and is drawn with it once, never per frame; at
              // rest it goes back on the card itself, where it has always been drawn.
              const isExpanded = expanded === p.id
              const cast = shadow(isExpanded ? 1 : phase === 'spread' && order.at(-1) === p.id ? 0.6 : 0.25)
              return (
                <motion.div
                  key={p.id}
                  className={moving ? `${styles.card} ${styles.moving}` : styles.card}
                  tabIndex={phase === 'spread' ? 0 : -1}
                  role="group"
                  aria-label={labelOf(p.id)}
                  data-expanded={isExpanded ? '' : undefined}
                  style={{
                    left: -p.w / 2,
                    top: -p.h / 2,
                    zIndex: isExpanded ? 1001 : zOf(p.id),
                    filter: moving ? undefined : cast,
                    willChange: moving || isExpanded ? 'transform' : 'auto',
                  }}
                  initial={{ x: from.x, y: from.y, rotate: from.rot, scale: 1 }}
                  animate={
                    isExpanded
                      ? { x: frame.cx, y: frame.cy, rotate: 0, scale: expandedScale(p) }
                      : { x: to.x, y: to.y, rotate: to.rot, scale: !reduced && phase !== 'spread' ? [1, 1.05, 1] : 1 }
                  }
                  transition={
                    reduced
                      ? { duration: 0 }
                      : phase === 'spread'
                        ? // Opening large or settling back: one spring for every property, no bounce, so a
                          // second click mid-way simply turns it around.
                          { type: 'spring', duration: isExpanded ? EXPAND.open : EXPAND.close, bounce: 0 }
                        : {
                          x: { type: 'spring', duration: cfg.dealDuration, bounce: cfg.bounce, delay: delayOf(i) },
                          y: { type: 'spring', duration: cfg.dealDuration, bounce: cfg.bounce, delay: delayOf(i) },
                          rotate: { type: 'spring', duration: cfg.dealDuration, bounce: cfg.bounce, delay: delayOf(i) },
                          scale: { duration: cfg.dealDuration, times: [0, 0.4, 1], ease: 'easeInOut', delay: delayOf(i) },
                        }
                  }
                  onClick={() => phase === 'spread' && toggleExpanded(p.id)}
                  onKeyDown={(e) => {
                    if (phase !== 'spread' || (e.key !== 'Enter' && e.key !== ' ')) return
                    e.preventDefault()
                    toggleExpanded(p.id)
                  }}
                  onAnimationComplete={onCardSettled}
                  onFocus={() => setOrder((o) => [...o.filter((x) => x !== p.id), p.id])}
                  onPointerDown={() => setOrder((o) => [...o.filter((x) => x !== p.id), p.id])}
                >
                  <div style={{ filter: moving ? cast : undefined }}>{renderFace(p, phase !== 'spread')}</div>
                </motion.div>
              )
            })}
          </div>
        )}
      </motion.div>
    </div>
  )
}

function envelopeAfter(cfg: CardsConfig) {
  // Behind the cards the envelope steps back: it fades toward the dark ground so the cards lead.
  if (cfg.envelopeAfter === 'stay') return { scale: 1, y: 0, opacity: cfg.envelopeDim }
  if (cfg.envelopeAfter === 'slide') return { scale: cfg.envelopeScale, y: ENVELOPE_SIZE.height * 0.7, opacity: 0 }
  return { scale: cfg.envelopeScale, y: 0, opacity: cfg.envelopeDim }
}
