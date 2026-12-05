// Strings the engine shows to people. Reword freely; keep the keys.
export const copy = {
  museum: {
    label: 'Museum',
    instructions: 'Drag, scroll or use the arrow keys to look around. Press Enter or Space to pick the piece in focus.',
  },
  picks: {
    limitReached: 'You can pick up to five pieces. Remove one to choose another.',
  },
  sharedCard: {
    opening: 'Opening the card…',
    noNote: 'This card was sent before its note was written.',
    cannotOpen: 'This card cannot be opened',
    toMuseum: 'Go to the museum',
  },
  errors: {
    catalogNotBuilt: 'The museum catalog has not been built yet, so there is nothing to show.',
    network: 'We could not reach the server. Check your connection and try again.',
    unexpected: 'Something went wrong on our side. Please try again.',
    readingSwitchedOff: 'The written note is switched off because this server has no Anthropic sign-in or API key.',
    readingInterrupted: 'The written note did not arrive before the page reloaded. Try again to get it.',
  },
} as const
