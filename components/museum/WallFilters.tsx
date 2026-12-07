'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { copy } from '@/content/copy'
import { colorChoices, kindChoices, museumChoices, type ColorChoice, type KindChoice, type MuseumChoice, type WallChoice } from '@/lib/art/wall-filter'
import styles from './wallFilters.module.css'

export interface WallFiltersProps {
  choice: WallChoice
  museums: ReadonlySet<MuseumChoice> // the museum choices that have pieces; the rest are shown disabled
  kinds: ReadonlySet<KindChoice> // the type choices that have pieces in the chosen museum
  colors: ReadonlySet<ColorChoice> // the colour choices that have pieces in the chosen museum and type
  onMuseumChange(museum: MuseumChoice): void
  onKindChange(kind: KindChoice): void
  onColorChange(color: ColorChoice): void
}

// What each colour dot is filled with: a rainbow for all colours, else one colour that stands for the family.
const colorDots: Record<ColorChoice, string> = {
  any: 'conic-gradient(#d8434f, #d9a32e, #4f9a5c, #3f7fc1, #7b55b8, #d8434f)',
  red: '#c8384e',
  orange: '#a8642a',
  gold: '#d6aa2c',
  green: '#3e8a68',
  blue: '#4a5bb0',
  dark: '#141210',
  light: '#efe8d8',
}

/*
 * The wall's filters as one sentence over the top of the wall: "Showing every type of art from
 * both museums in all colours". Each underlined phrase, and the colour dot that ends it, opens a
 * small menu below it.
 *
 * Decided from a prototype (/proto/wall-filters, since deleted):
 * - Chosen: the sentence. It reads like a gallery placard and keeps the wall almost free of controls.
 * - The chosen phrase is marked by its underline (brighter, thicker), not a filled box or ring.
 * - The menus open below the pill, centred under their phrase, in the same dark glass as the
 *   other menus, with a check by the current option; options with no pieces are shown but disabled.
 * - Rejected: a row of pills for every option (ten pills crowded the art); quiet text tabs under the
 *   wordmark (lighter, but still all ten options on screen); one Filter button with a menu (cleanest,
 *   but hid the current choice behind a click and felt like an app, not a gallery).
 */
export function WallFilters({ choice, museums, kinds, colors, onMuseumChange, onKindChange, onColorChange }: WallFiltersProps) {
  const [open, setOpen] = useState<'kind' | 'museum' | 'color' | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const { wallFilters: words } = copy

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    // A div, not a paragraph: each phrase's menu holds a fieldset, which a paragraph may not contain.
    <div ref={root} className={styles.sentence} role="group" aria-label={words.label}>
      {words.showing}{' '}
      <Phrase
        label={words.kindGroup}
        text={words.kindPhrases[choice.kind]}
        open={open === 'kind'}
        onOpenChange={(next) => setOpen(next ? 'kind' : null)}
        options={kindChoices.map((k) => ({ value: k, text: words.kinds[k], disabled: !kinds.has(k) }))}
        value={choice.kind}
        onChange={(k) => onKindChange(k as KindChoice)}
      />{' '}
      {words.from}{' '}
      <Phrase
        label={words.museumGroup}
        text={words.museumPhrases[choice.museum]}
        open={open === 'museum'}
        onOpenChange={(next) => setOpen(next ? 'museum' : null)}
        options={museumChoices.map((m) => ({ value: m, text: words.museums[m], disabled: !museums.has(m) }))}
        value={choice.museum}
        onChange={(m) => onMuseumChange(m as MuseumChoice)}
      />{' '}
      {words.in}{' '}
      <Phrase
        label={words.colorGroup}
        text={words.colorPhrases[choice.color]}
        dot={colorDots[choice.color]}
        open={open === 'color'}
        onOpenChange={(next) => setOpen(next ? 'color' : null)}
        options={colorChoices.map((c) => ({ value: c, text: words.colors[c], disabled: !colors.has(c), dot: colorDots[c] }))}
        value={choice.color}
        onChange={(c) => onColorChange(c as ColorChoice)}
      />
    </div>
  )
}

interface PhraseProps {
  label: string
  text: string
  dot?: string // shows a round dot of this fill in place of the words, which stay for screen readers and as a tooltip
  open: boolean
  onOpenChange(open: boolean): void
  options: { value: string; text: string; disabled: boolean; dot?: string }[]
  value: string
  onChange(value: string): void
}

// One underlined phrase and its menu. The menu is a group of native radios: the arrow keys move the
// choice (and the wall follows), a click, Enter or Escape closes it and hands focus back to the phrase.
function Phrase({ label, text, dot, open, onOpenChange, options, value, onChange }: PhraseProps) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const current = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) current.current?.focus()
  }, [open])

  const close = () => {
    onOpenChange(false)
    trigger.current?.focus()
  }

  return (
    <div className={styles.phrase}>
      <button
        ref={trigger}
        type="button"
        className={dot ? styles.dotChoice : styles.choice}
        title={dot ? text : undefined}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => onOpenChange(!open)}
      >
        {dot ? (
          <>
            <span className={styles.dot} style={{ background: dot }} aria-hidden="true" />
            <span className={styles.visuallyHidden}>{text}</span>
          </>
        ) : (
          <>
            {text}
            <span className={styles.caret} aria-hidden="true">▾</span>
          </>
        )}
      </button>
      {open && (
        <div id={id} className={styles.menu} onKeyDown={(e) => (e.key === 'Escape' || e.key === 'Enter') && close()}>
          <fieldset className={styles.group}>
            <legend className={styles.legend}>{label}</legend>
            {options.map((o) => (
              <label key={o.value} className={styles.option}>
                <input
                  ref={o.value === value ? current : undefined}
                  type="radio"
                  name={`${id}-choice`}
                  value={o.value}
                  checked={o.value === value}
                  disabled={o.disabled}
                  onChange={() => onChange(o.value)}
                  // A click (not an arrow key) chooses and closes.
                  onClick={(e) => e.detail > 0 && close()}
                />
                {o.dot ? (
                  <span className={styles.dotted}>
                    <span className={styles.dot} style={{ background: o.dot }} aria-hidden="true" />
                    {o.text}
                  </span>
                ) : (
                  o.text
                )}
                <span className={styles.check} aria-hidden="true">✓</span>
              </label>
            ))}
          </fieldset>
        </div>
      )}
    </div>
  )
}
