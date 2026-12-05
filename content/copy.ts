// Strings the engine shows to people. Reword freely; keep the keys.
export const copy = {
  museum: {
    label: 'Museum',
    instructions: 'Drag, scroll or use the arrow keys to look around. Press Enter or Space to pick the piece in focus.',
  },
  wallFilters: {
    museumGroup: 'Museum',
    kindGroup: 'Type of art',
    /** The filters read as one sentence: "Showing {kind} from {museum}". */
    showing: 'Showing',
    from: 'from',
    kindPhrases: {
      all: 'every type of art',
      painting: 'paintings',
      sculpture: 'sculpture',
      paper: 'works on paper',
      photograph: 'photographs',
      object: 'design & objects',
      textile: 'textiles & fashion',
    },
    museumPhrases: { all: 'both museums', met: 'the Met', moma: 'MoMA' },
    /** The options in the museum menu. */
    museums: { all: 'Both museums', met: 'Met', moma: 'MoMA' },
    kinds: {
      all: 'All types',
      painting: 'Paintings',
      sculpture: 'Sculpture',
      paper: 'Works on paper',
      photograph: 'Photographs',
      object: 'Design & objects',
      textile: 'Textiles & fashion',
    },
  },
  picks: {
    limitReached: 'You can pick up to five pieces. Remove one to choose another.',
  },
  sharedCard: {
    opening: 'Opening the card…',
    noNote: 'This card was sent before its note was written.',
    cannotOpen: 'This card cannot be opened',
    toMuseum: 'Go to the museum',
    /** What a pasted card link shows in a chat or a search result. */
    linkTitle: 'A card from Bayag Canvas',
    linkTitleFor: (title: string, to: string | null) => (to ? `${title}, for ${to}` : title),
    linkDescription: 'Someone picked pieces from the museum and made you a card. Open it to see what they chose.',
  },
  share: {
    /** Shown only when the browser will not copy: the link, selected, to copy by hand. */
    linkLabel: 'Link to this card',
    share: 'Share',
    /** After Share copies the link (no share sheet on this device, or it would not open). */
    copied: 'Link copied',
    copyFallback: 'Your browser would not copy it for you. The link is selected: copy it yourself and paste it anywhere.',
    /** Title of the share sheet. */
    title: (to: string | null, from: string | null) =>
      to && from ? `A card for ${to}, from ${from}` : to ? `A card for ${to}` : from ? `A card from ${from}` : 'A card from Bayag Canvas',
    /** The friendly line the share sheet sends with the link. */
    line: 'I made you a card from pieces I picked at the museum. Open it here:',
  },
  errors: {
    catalogNotBuilt: 'The museum catalog has not been built yet, so there is nothing to show.',
    network: 'We could not reach the server. Check your connection and try again.',
    unexpected: 'Something went wrong on our side. Please try again.',
    readingSwitchedOff: 'The written note is switched off because this server has no Anthropic sign-in or API key.',
    readingInterrupted: 'The written note did not arrive before the page reloaded. Try again to get it.',
  },
} as const
