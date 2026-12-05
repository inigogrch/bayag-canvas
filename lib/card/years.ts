// Years as a person reads them. The museum records years before the common era as negative numbers.
export function formatYear(year: number): string {
  return year < 0 ? `${-year} BCE` : String(year)
}

// The span a card's pieces were made in: one year when both ends agree or only one is known, nothing
// when neither is.
export function formatYearSpan(earliest: number | null, latest: number | null): string | null {
  const known = earliest ?? latest
  if (known === null) return null
  if (earliest === null || latest === null || earliest === latest) return formatYear(known)
  return `${formatYear(earliest)} to ${formatYear(latest)}`
}
