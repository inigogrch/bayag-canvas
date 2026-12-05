# Museum Card: handover

For Prayag, and for any agent working with him. Benjamin's side keeps this file current; the last section says what has landed.

## What we are building

People move through an endless grid of public-domain artworks from the Met (the museum) and pick up to five pieces for someone: whatever resonates with them as the sender. They get a card made from those pieces. The card is a greeting-card-like object that opens, folds and flips. It carries the pieces, a palette taken from the pieces' pixels, and a name and short note written by a vision model that looks at the chosen works. The note is mostly a narration of the taste and art style of the selection. The sender can add who it is from, who it is for, and a few lines of their own, and gets a link to send. The tone is fun.

Our side ships the structure and the logic. Every visible component arrives as a plain working stand-in. Your designs replace their insides.

## The flow

Everything happens on one page, in four steps. Staying on one page is deliberate: nothing unmounts between steps, so you can animate from one step into the next.

1. **Museum.** An endless grid in every direction, on black. Tap a piece to pick it, up to five.
2. **Details.** After "Make my card": who the card is from, who it is for, and the sender's own lines. All optional.
3. **Making.** A designed wait while the engine builds the palette and the model looks at the picks.
4. **Card.** Closed cover, then open, then the back, with a link to send.

A sent link opens the card on its own page (`/c/...`) with a way to make your own.

## Who owns what

| Area | Benjamin + agent: engine | Prayag + agent: experience |
|---|---|---|
| Museum grid | Which pieces exist, loading, where each tile sits, scroll, drag, keyboard, picking up to five | How a tile looks at rest, on hover, in focus, when picked; how tiles arrive; the feel of the drag |
| Selection to card | The step logic and the data behind each step | Everything a person sees from "Make my card" to the finished card: the details step, the making moment, every transition |
| Card | The card's data: palette, facts, the vision call that writes the note, the link; the fold states and a working fold mechanism | The faces, the open, fold and flip choreography, how pieces, palette, name, note and the sender's lines are set; the voice of the note |
| Look | None | Colour, type, spacing and motion tokens; all copy; loading, empty and error visuals |
| Plumbing | Repo, data shapes, API routes, catalog, deploy | None |

## Where to work

```
components/      yours    Markup, CSS and motion. One folder per area.
  museum/                 ArtTile, TilePlaceholder, PieceLabel, PickTray, MuseumStatus, museum.config.ts
  flow/                   FlowStage (the root of everything on screen), CardDetails, MakingMoment, flow.config.ts
  card/                   CardScene, CardCover, CardInside, CardBack, card.motion.ts
styles/          yours    tokens.css, fonts.ts, motion.ts
content/         yours    reading-voice.ts (how the note should sound), copy.ts (lines the engine shows)
app/dev/         yours    The bench: every component in every state, with sample data

containers/      engine   Stateful wiring: the grid mechanics, the flow
lib/             engine   Data shapes, catalog, grid maths, flow logic, card builder
app/api/  app/c/ engine   Routes, and the page a sent link opens
scripts/ data/ public/art/   engine   The generated catalog and its images
tests/fixtures/  engine   Sample data for tests and the bench: use it, do not edit it
```

`app/page.tsx` and `app/layout.tsx` are thin and shared: ask before changing them.

## How the two sides connect

1. **One object in.** `components/flow/FlowStage.tsx` is the root of everything visible. It receives `view` (the current step, the picks, the names, the sender's lines, the card, the reading status, the fold state, the link, and the actions a person can take) and `museum` (the live grid, as a ready-made element for you to place). You decide what shows at each step and how one step becomes the next. The shape of `view` is `FlowView` in `lib/contracts/flow.ts`.
2. **Place the museum once.** Render the `museum` element at one stable spot and keep it mounted on every step. Cover it, dim it or move it; do not remove it, or the grid reloads and loses its place.
3. **Props are the contract.** Every component is presentational: props in, markup, CSS and motion out. No fetching, no stores, no routing. Change anything inside a component. Ask Benjamin before changing a component's prop names or types, a file under `lib/contracts/`, or the exported names in `content/copy.ts`, `content/reading-voice.ts`, `museum.config.ts` and `flow.config.ts` (the engine imports them; their values are yours).
4. **Behaviour arrives as `controls`.** A tile receives a `controls` object carrying its click, keyboard and focus handling. Spread it on the tile's root `<button>` and leave it intact; everything around it is yours.
5. **The grid places tiles for you.** Each tile is rendered into a box the engine has already sized and positioned. A tile fills its box. Tile size and gap are numbers in `components/museum/museum.config.ts`.
6. **The card's colours and fonts arrive as CSS variables.** `CardScene` keeps `style={cardVars(card)}` on its root. That sets `--color-ground`, `--color-ink`, `--color-primary`, `--color-accent`, `--color-support-1` to `--color-support-3` (always defined), `--font-heading` and `--font-body`. Bake no colour or typeface into the card. The card is dark by default whatever the pieces; `flowConfig.cardGround` switches it to light.
7. **Feel is yours to tune.** Drag friction, wheel speed, the minimum length of the making moment and the length limits for names and the sender's lines are in `museum.config.ts` and `flow.config.ts`. Card timings and easings are in `card.motion.ts`.
8. **The note's voice is yours.** `content/reading-voice.ts` exports a text that is read into the model's instructions: tone, length, what to talk about. The engine adds the rules that keep it honest (describe what is visible, take facts only from the museum record) and checks the result loosely (a name of one to six words, a note of 15 to 150 words, three to five traits). Names typed by the sender are never sent to the model.

Which action each callback is wired to:

| Component | Callback | Action |
|---|---|---|
| `PickTray` | `onMakeCard` | `startCard`: opens the details step |
| `PickTray` | `onRemove`, `onClear` | `removePick`, `clearPicks` |
| `CardDetails` | `onSubmit` | `makeCard`: starts the making step |
| `CardDetails` | `onBack` | `backToPicking`: back to the museum, picks kept |
| `MakingMoment` | `onRetry` | `makeCard`: tries again after a failure |
| `MakingMoment` | `onBack` | `backToDetails`: back to the details step |
| `CardScene` | `onOpen`, `onClose`, `onFlip`, `onRetryReading` | `openCard`, `closeCard`, `flipCard`, `retryReading` |

Also on `view.actions`: `setFrom`, `setTo`, `setMessage`, `backToMuseum` (from the card, picks kept) and `startOver` (clears everything).

## The data you will render

`Artwork` (`lib/contracts/artwork.ts`), one museum piece:

- `id`, `title`, `artist`, `artistDisplayBio`, `dateText`, `dateStart`, `dateEnd`
- `culture`, `medium`, `classification`, `department`, `tags`
- `thumb`: the piece's image, a local file 480 px wide. Use it everywhere, in the grid and on the card. `width` and `height` give its proportions.
- `imageSmall`, `imageLarge`, `museumUrl`: addresses at the museum. Use them as links ("see it larger", "view at the Met"), never as an image source: the museum's servers block busy visitors, and the app must not depend on them during a demo.
- `colors`: its dominant colours, taken from its pixels, most prominent first. Useful as a placeholder while the image loads.

Any text field can be `null`. Many works have no named artist.

`TasteCard` (`lib/contracts/taste-card.ts`), the finished card:

- `pieces`: the one to five chosen artworks, in the order they were picked
- `palette`: `ground`, `ink`, `primary`, `accent` and up to three `support` colours, each with the piece it came from. Ink on ground always meets reading contrast.
- `facts`: plain facts computed from the museum records: earliest and latest year, artists, cultures, mediums, departments
- `reading`: `name` (a short name for this selection), `text` (the note), `traits` (three to five words for the visual style). `null` if the model call failed; `view.reading` then carries the real error message, and `retryReading` tries again.
- `fonts`: a heading and body pairing from the curated list of eight
- `from`, `to`, `message`: the names and the sender's own lines from the details step, or `null`

## What the engine guarantees at each step

- **Museum.** `view.picks` holds zero to five artworks. A sixth pick is refused and `view.pickNotice` carries a short message to show. Each tile knows whether it is picked, its pick number, and whether it can still be picked.
- **Details.** Names and the sender's lines are optional. Require them in the design if you want them required.
- **Making.** Lasts at least `flowConfig.minMakingMs`, and until the note has arrived or failed. If building the card fails, `view.cardError` carries the real message; offer the retry and the way back.
- **Card.** `view.card` is never null here. `view.fold` is `closed`, `open` or `back`. `view.reading.status` is `ready` or `failed`. `view.shareUrl` is the link to send.

Picks, names, the sender's lines and the finished card survive a page refresh.

## Run it

```
corepack enable
pnpm install
pnpm dev          # http://localhost:3000, the bench is at /dev
pnpm test
pnpm lint && pnpm typecheck
```

The note needs Anthropic credentials on the machine running the app: either put `ANTHROPIC_API_KEY=...` in `.env.local` (copy `.env.example`), or sign in with `ant auth login`. Without them the card still appears, with no note and a message saying why. You do not need them to design: the bench shows a card with a sample note.

## If you are an agent working with Prayag

- Work only in `components/`, `styles/`, `content/` and `app/dev/`. Everything else belongs to the engine side; propose a change to it rather than making it.
- Do not rename or retype component props, and do not edit `lib/contracts/` or `tests/fixtures/`. If the design needs data or an action that `FlowView` lacks, say exactly what is missing so it can be added on the engine side.
- Keep components presentational. Do not fetch, read stores or navigate inside them. Call the actions you are given.
- Always spread `controls` on the tile's root button, unchanged, and keep `style={cardVars(card)}` on the card's root.
- Use each piece's `thumb` for every image.
- Animate with `motion` (`motion/react`), which is installed. Shared timings live in `styles/motion.ts` and `card.motion.ts`. Honour reduced motion: give each animation a calm static alternative.
- Never show an internal id or a raw status word to a person. Show titles, names and the real message.
- This project runs a recent Next.js that differs from older versions. Read the guide under `node_modules/next/dist/docs/` before writing page or config code (`AGENTS.md` says the same).
- Use the bench at `/dev` to see a component in every state without walking the whole flow. The bench is yours to extend.
- Run `pnpm lint && pnpm typecheck && pnpm test` before handing work back.

## Decided with Benjamin

1. The card reaches the other person as a link. Nothing is stored: the link itself carries the card.
2. The sender picks whatever resonates with them, for someone.
3. The note is written by the model and narrates the taste and art style of the selection. The sender can add lines of their own beside it.
4. Names are optional.

Still open: sending the link by email needs an email-sending service and is not built yet. Copying the link and the phone's share sheet work without one.

## State of the build

- Landed: the scaffold and the bench at `/dev`; the catalog (1,556 pieces from the Met's highlights, each with a local image); the card engine (palette, the Claude-written note, and the page a link opens at `/c/...`); the card's fold mechanism; Prayag's envelope and its lab.
- `components/card/` is yours now, like the rest of `components/`. Two things to know about the fold:
  - The open card is two card widths wide: the cover swings out to the left of the inside page. Whatever holds `CardScene` has to give it that room, or the cover is hidden or cut off.
  - The choreography is in `card.motion.ts`. Its variants are told where the parts really are (`coverOpen`, `turned`) and whether motion is reduced, so a second press mid-movement does not stall the card. Keep that when you rewrite the timings.
- The envelope and the fold now meet: on the card step the envelope wraps the real folding card, not the flat stand-in it was built against. When the envelope opens, the card is in its open state, and its inside page can be taller than the envelope's window, so the note is cut off at the bottom on the bench today. That sizing, and whether the envelope shows the cover or the inside first, is yours to settle.
- `lab/` is a standalone project with its own dependencies. It is excluded from the app's typecheck and build; run its checks from inside it.
- In review now: the grid and the flow logic. Until they land, `/` shows a placeholder; the bench shows every component with sample data.
- Known gap: the page a link opens (`/c/...`) still keeps its frame and wording on the engine side. It will move into a component you can restyle.
