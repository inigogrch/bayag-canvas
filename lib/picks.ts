// Where the wall keeps its picks, its place and its museum, type and colour choice in session storage. Shared so other pages can clear them.
export const PICKS_KEY = 'museum-card:picks'
export const CAMERA_KEY = 'museum-card:camera'
export const FILTER_KEY = 'museum-card:filter'

// Clears the wall's picks and its museum, type and colour choice, so the next run opens on the whole wall with
// nothing picked; its place on the wall stays. Storage can be switched off, so a refusal is ignored.
export function forgetPicks() {
  try {
    sessionStorage.removeItem(PICKS_KEY)
    sessionStorage.removeItem(FILTER_KEY)
  } catch {
    // Nothing was saved, so there is nothing to forget.
  }
}
