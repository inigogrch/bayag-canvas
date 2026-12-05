import type { Artwork } from '@/lib/contracts/artwork'
import type { CardFacts } from '@/lib/contracts/taste-card'

// The distinct non-empty values, in pick order.
function distinct(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => v !== null && v !== ''))]
}

function years(values: readonly (number | null)[]): number[] {
  return values.filter((v): v is number => v !== null)
}

// Plain facts from the museum records of the chosen pieces. Nothing is guessed: an unknown stays empty.
export function buildFacts(pieces: readonly Artwork[]): CardFacts {
  const starts = years(pieces.map((p) => p.dateStart ?? p.dateEnd))
  const ends = years(pieces.map((p) => p.dateEnd ?? p.dateStart))
  return {
    earliestYear: starts.length > 0 ? Math.min(...starts) : null,
    latestYear: ends.length > 0 ? Math.max(...ends) : null,
    artists: distinct(pieces.map((p) => p.artist)),
    cultures: distinct(pieces.map((p) => p.culture)),
    mediums: distinct(pieces.map((p) => p.medium)),
    departments: distinct(pieces.map((p) => p.department)),
  }
}
