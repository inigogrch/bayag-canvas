import type { CSSProperties } from 'react'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { fontFamily, isFontId } from './fonts'

function family(id: string): string {
  if (!isFontId(id)) throw new Error(`The card asks for font "${id}", which is not one of the curated fonts`)
  return fontFamily[id]
}

// The card's colours and typefaces as CSS variables, for the card's root element.
// --color-support-1..3 are always defined: unused ones take the primary colour.
export function cardVars(card: TasteCard): CSSProperties {
  const { palette, fonts } = card
  const vars: Record<string, string> = {
    '--color-ground': palette.ground.hex,
    '--color-ink': palette.ink.hex,
    '--color-primary': palette.primary.hex,
    '--color-accent': palette.accent.hex,
  }
  for (let i = 0; i < 3; i++) {
    vars[`--color-support-${i + 1}`] = (palette.support[i] ?? palette.primary).hex
  }
  vars['--font-heading'] = family(fonts.headingId)
  vars['--font-body'] = family(fonts.bodyId)
  return vars as CSSProperties
}
