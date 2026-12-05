import type { ArtKind, ArtSource } from '@/lib/contracts/artwork'

// Narrowing the wall by museum, by type of art and by colour. The labels people see are in content/copy.ts.
export type MuseumChoice = 'all' | 'met' | 'moma'
export type KindChoice = 'all' | ArtKind
export type ColorFamily = 'red' | 'orange' | 'gold' | 'green' | 'blue' | 'dark' | 'light'
export type ColorChoice = 'any' | ColorFamily

export interface WallChoice {
  museum: MuseumChoice
  kind: KindChoice
  color: ColorChoice
}

// In the order the controls show them.
export const museumChoices: readonly MuseumChoice[] = ['all', 'met', 'moma']
export const kindChoices: readonly KindChoice[] = ['all', 'painting', 'sculpture', 'paper', 'photograph', 'object', 'textile']
export const colorChoices: readonly ColorChoice[] = ['any', 'red', 'orange', 'gold', 'green', 'blue', 'dark', 'light']

export const defaultWallChoice: WallChoice = { museum: 'all', kind: 'all', color: 'any' }

interface Narrowable {
  source: ArtSource
  kind: ArtKind
  colors: readonly string[]
}

// Hue windows in OKLCH degrees, start included, end excluded. Red and pink wraps through 0.
const hueFamilies: readonly [ColorFamily, number, number][] = [
  ['red', 330, 405],
  ['orange', 45, 75],
  ['gold', 75, 115],
  ['green', 115, 220],
  ['blue', 220, 330],
]
// Below this a colour reads as grey and belongs to no hue.
const MIN_CHROMA = 0.04
// The first, most prominent colour decides dark and light.
const DARK_BELOW = 0.3
const LIGHT_ABOVE = 0.85

// "#RRGGBB" to OKLCH: lightness 0 to 1, chroma, hue in degrees 0 to 360.
function oklch(hex: string): { l: number; c: number; h: number } {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  }
}

// The colour families a piece's dominant colours ("#RRGGBB", most prominent first) put it in. Several, or none.
export function colorFamilies(colors: readonly string[]): Set<ColorFamily> {
  const families = new Set<ColorFamily>()
  colors.forEach((hex, i) => {
    const { l, c, h } = oklch(hex)
    if (i === 0 && l < DARK_BELOW) families.add('dark')
    if (i === 0 && l > LIGHT_ABOVE) families.add('light')
    if (c < MIN_CHROMA) return
    for (const [family, from, to] of hueFamilies) {
      if ((h >= from && h < to) || (h + 360 >= from && h + 360 < to)) families.add(family)
    }
  })
  return families
}

// Worked out once per piece, not on every render.
const familiesOf = new WeakMap<Narrowable, Set<ColorFamily>>()
function familiesFor(piece: Narrowable): Set<ColorFamily> {
  let families = familiesOf.get(piece)
  if (!families) {
    families = colorFamilies(piece.colors)
    familiesOf.set(piece, families)
  }
  return families
}

const inMuseum = (piece: Narrowable, museum: MuseumChoice) => museum === 'all' || piece.source === museum
const ofKind = (piece: Narrowable, kind: KindChoice) => kind === 'all' || piece.kind === kind
const inColor = (piece: Narrowable, color: ColorChoice) => color === 'any' || familiesFor(piece).has(color)

// The pieces that match the choice, in the order given.
export function narrowWall<T extends Narrowable>(pieces: readonly T[], choice: WallChoice): T[] {
  return pieces.filter((p) => inMuseum(p, choice.museum) && ofKind(p, choice.kind) && inColor(p, choice.color))
}

// The museum choices that have at least one piece. Every museum at once is always offered.
export function availableMuseums(pieces: readonly Narrowable[]): Set<MuseumChoice> {
  return new Set<MuseumChoice>(['all', ...museumChoices.filter((m) => m !== 'all' && pieces.some((p) => p.source === m))])
}

// The type choices that have at least one piece in the chosen museum. All is always offered.
export function availableKinds(pieces: readonly Narrowable[], museum: MuseumChoice): Set<KindChoice> {
  return new Set<KindChoice>(['all', ...pieces.filter((p) => inMuseum(p, museum)).map((p) => p.kind)])
}

// A colour needs enough pieces to hang a wall: with one or two, the endless wall shows the same piece
// over and over. Twelve on the real catalog of about 3,000; a small catalog needs fewer.
const MIN_COLOR_PIECES = 12
const enoughFor = (catalogSize: number) => Math.min(MIN_COLOR_PIECES, Math.max(1, Math.floor(catalogSize / 250)))

// The colour choices that have enough pieces in the chosen museum and type. Any colour is always offered.
export function availableColors(pieces: readonly Narrowable[], museum: MuseumChoice, kind: KindChoice): Set<ColorChoice> {
  const counts = new Map<ColorFamily, number>()
  for (const p of pieces) if (inMuseum(p, museum) && ofKind(p, kind)) for (const f of familiesFor(p)) counts.set(f, (counts.get(f) ?? 0) + 1)
  const enough = enoughFor(pieces.length)
  const colors = new Set<ColorChoice>(['any'])
  for (const [family, count] of counts) if (count >= enough) colors.add(family)
  return colors
}

// The nearest choice that leaves pieces on the wall: a museum with no pieces falls back to all,
// then a type the museum does not have falls back to all, then a colour with too few pieces there falls back to any.
export function settleChoice(pieces: readonly Narrowable[], choice: WallChoice): WallChoice {
  const museum = availableMuseums(pieces).has(choice.museum) ? choice.museum : 'all'
  const kind = availableKinds(pieces, museum).has(choice.kind) ? choice.kind : 'all'
  const color = availableColors(pieces, museum, kind).has(choice.color) ? choice.color : 'any'
  return { museum, kind, color }
}

export function isWallChoice(value: unknown): value is WallChoice {
  if (typeof value !== 'object' || value === null) return false
  const { museum, kind, color } = value as Record<string, unknown>
  return (
    museumChoices.includes(museum as MuseumChoice) &&
    kindChoices.includes(kind as KindChoice) &&
    colorChoices.includes(color as ColorChoice)
  )
}
