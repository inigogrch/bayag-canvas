import type { ArtKind, ArtSource } from '@/lib/contracts/artwork'

// Narrowing the wall by museum and by type of art. The labels people see are in content/copy.ts.
export type MuseumChoice = 'all' | 'met' | 'moma'
export type KindChoice = 'all' | ArtKind

export interface WallChoice {
  museum: MuseumChoice
  kind: KindChoice
}

// In the order the controls show them.
export const museumChoices: readonly MuseumChoice[] = ['all', 'met', 'moma']
export const kindChoices: readonly KindChoice[] = ['all', 'painting', 'sculpture', 'paper', 'photograph', 'object', 'textile']

export const defaultWallChoice: WallChoice = { museum: 'all', kind: 'all' }

interface Narrowable {
  source: ArtSource
  kind: ArtKind
}

const inMuseum = (piece: Narrowable, museum: MuseumChoice) => museum === 'all' || piece.source === museum

// The pieces that match the choice, in the order given.
export function narrowWall<T extends Narrowable>(pieces: readonly T[], choice: WallChoice): T[] {
  return pieces.filter((p) => inMuseum(p, choice.museum) && (choice.kind === 'all' || p.kind === choice.kind))
}

// The museum choices that have at least one piece. Every museum at once is always offered.
export function availableMuseums(pieces: readonly Narrowable[]): Set<MuseumChoice> {
  return new Set<MuseumChoice>(['all', ...museumChoices.filter((m) => m !== 'all' && pieces.some((p) => p.source === m))])
}

// The type choices that have at least one piece in the chosen museum. All is always offered.
export function availableKinds(pieces: readonly Narrowable[], museum: MuseumChoice): Set<KindChoice> {
  return new Set<KindChoice>(['all', ...pieces.filter((p) => inMuseum(p, museum)).map((p) => p.kind)])
}

// The nearest choice that leaves pieces on the wall: a museum with no pieces falls back to all,
// then a type the museum does not have falls back to all.
export function settleChoice(pieces: readonly Narrowable[], choice: WallChoice): WallChoice {
  const museum = availableMuseums(pieces).has(choice.museum) ? choice.museum : 'all'
  const kind = availableKinds(pieces, museum).has(choice.kind) ? choice.kind : 'all'
  return { museum, kind }
}

export function isWallChoice(value: unknown): value is WallChoice {
  if (typeof value !== 'object' || value === null) return false
  const { museum, kind } = value as Record<string, unknown>
  return museumChoices.includes(museum as MuseumChoice) && kindChoices.includes(kind as KindChoice)
}
