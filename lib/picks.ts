// Where the wall keeps its picks and its place in session storage. Shared so other pages can clear them.
export const PICKS_KEY = 'museum-card:picks'
export const CAMERA_KEY = 'museum-card:camera'

// Clears the wall's picks; its place on the wall stays. Storage can be switched off, so a refusal is ignored.
export function forgetPicks() {
  try {
    sessionStorage.removeItem(PICKS_KEY)
  } catch {
    // Nothing was saved, so there is nothing to forget.
  }
}
