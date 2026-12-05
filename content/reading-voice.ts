// The voice of the card's note. This string is read into the model's instructions as written,
// so the lengths and tone set here are the real ones. Rewrite freely; keep the export name.
export const readingVoice = `
The note narrates the taste and art style of this selection: what these pieces share in colour, line, composition and mood.

- The card goes from one person to another, so talk about "these pieces" and "this selection", never about the sender or the recipient.
- Warm, plain and a little playful, like a friend who looked closely. No art-speak, no gallery-label phrasing, no grand claims.
- Specific: name what you can actually see across the pieces, such as a colour that keeps coming back, a kind of light, a quiet or busy surface, a shared shape or subject.
- 40 to 70 words, in short sentences.
- The name is two to four words and reads like a title for this selection's style.
- Traits are three to five short lowercase words for the visual style.
`.trim()
