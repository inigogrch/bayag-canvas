# Museum Card: handover

For Prayag, and for any agent working with him. Benjamin's side keeps this file current; the last section says what has landed.

## What we are building

People move through an endless grid of public-domain artworks from the Met (the museum), pick up to five pieces that resonate with them, and get a personal card made from those pieces. The card is a greeting-card-like object that opens, folds and flips. It carries their pieces, a palette taken from the pieces' pixels, and a name and short written reading produced by a vision model that looks at the chosen works. It can be addressed from one person to another.

## The flow

Everything happens on one page, in four steps. Staying on one page is deliberate: nothing unmounts between steps, so a picked piece can travel from the grid to the card in one continuous animation.

1. **Museum.** An endless grid in every direction. Tap a piece to pick it, up to five.
2. **Details.** After "Make my card": who the card is from and who it is for.
3. **Making.** A designed wait while the engine builds the palette and the model looks at the picks.
4. **Card.** Closed cover, then open, then the back.

## Who owns what

| Area | Benjamin + agent: engine | Prayag + agent: experience |
|---|---|---|
| Museum grid | Which pieces exist, loading, where each tile sits, scroll, drag, keyboard, picking up to five | How a tile looks at rest, on hover, in focus, when picked; how tiles arrive; the feel of the drag |
| Selection to card | The step logic and the data behind each step | Everything a person sees from "Make my card" to the finished card: the names step, the making moment, every transition |
| Card | The card's data: palette, facts, the vision call that writes the reading; the fold states | The faces, the open, fold and flip choreography, how pieces, palette, name and reading are set; the voice of the written note |
| Look | None | Colour, type, spacing and motion tokens; all copy; loading, empty and error visuals |
| Plumbing | Repo, data shapes, API routes, catalog, deploy | None |

## Where to work

```
components/      yours    Markup, CSS and motion. One folder per area.
  museum/                 ArtTile, TilePlaceholder, PieceLabel, PickTray, MuseumStatus, museum.config.ts
  flow/                   FlowStage (the root of everything on screen), CardDetails, MakingMoment, flow.config.ts
  card/                   CardScene, CardCover, CardInside, CardBack, card.motion.ts
styles/          yours    tokens.css, fonts.ts, motion.ts
content/         yours    reading-voice.ts: how the written note should sound; copy.ts: the engine's messages
app/dev/         yours    The bench: every component in every state, with sample data

containers/      engine   Stateful wiring: the grid mechanics, the flow
lib/             engine   Data shapes, catalog, grid maths, flow logic, card builder
app/api/         engine   Routes
scripts/ data/ public/art/   engine   The generated catalog and its thumbnails
```

`app/page.tsx` and `app/layout.tsx` are thin and shared: ask before changing them.

## How the two sides connect

1. **One object in.** `components/flow/FlowStage.tsx` is the root of everything visible. It receives `view` (the current step, the picks, the names, the card, the reading status, the fold state, and the actions a person can take) and `museum` (the live grid, as a ready-made element for you to place). You decide what shows at each step and how one step becomes the next. The shape of `view` is `FlowView` in `lib/contracts/flow.ts`.
2. **Props are the contract.** Every component is presentational: props in, markup, CSS and motion out. No fetching, no stores, no routing. Change anything inside a component. Ask Benjamin before changing a component's prop names or types, or a file under `lib/contracts/`.
3. **Behaviour arrives as `controls`.** Where a component must respond to clicks, keys and focus (a tile, for example), it receives a `controls` object. Spread it on the component's root element and leave it intact; everything around it is yours.
4. **The grid places tiles for you.** Each tile is rendered into a box the engine has already sized and positioned. A tile fills its box. Tile size and gap are numbers in `components/museum/museum.config.ts`.
5. **The card's colours and fonts arrive as CSS variables** on the card's root: `--color-ground`, `--color-ink`, `--color-primary`, `--color-accent`, `--color-support-1` to `--color-support-3`, `--font-heading`, `--font-body`. Bake no colour or typeface into the card.
6. **Feel is yours to tune.** Drag friction, wheel speed and how long the making moment lasts at minimum are in `museum.config.ts` and `flow.config.ts`. Card timings and easings are in `card.motion.ts`.
7. **The note's voice is yours.** The string exported by `content/reading-voice.ts` is read into the model's instructions: tone, length, what to talk about. The engine adds the rules that keep it honest (describe what is visible, take facts only from the museum record) and checks the result.

## The data you will render

`Artwork` (`lib/contracts/artwork.ts`), one museum piece:

- `id`, `title`, `artist`, `artistDisplayBio`, `dateText`, `dateStart`, `dateEnd`
- `culture`, `medium`, `classification`, `department`, `tags`
- `thumb`: the local image (480 px wide) used by the grid and the card; the only image to put in an `<img>`
- `imageSmall` (about 600 px) and `imageLarge` (the original) are museum URLs: links to larger views, never an image source
- `width`, `height`: the piece's pixel size
- `colors`: its dominant colours, taken from its pixels, most prominent first. Useful as a placeholder while the image loads.
- `museumUrl`: the piece's page at the museum

Any text field can be `null`. Many works have no named artist.

`TasteCard` (`lib/contracts/taste-card.ts`), the finished card:

- `pieces`: the one to five chosen artworks, in the order they were picked
- `palette`: `ground`, `ink`, `primary`, `accent` and up to three `support` colours, each with the piece it came from. Ink on ground always meets reading contrast.
- `facts`: plain facts computed from the museum records: earliest and latest year, cultures, mediums, departments, artists
- `reading`: `name` (a short name for this taste), `text` (the written note), `traits` (three to five words for the visual style). `null` if the model call failed; `view.reading` then carries the real error message and a retry action.
- `fonts`: a heading and body pairing from the curated list of eight
- `from`, `to`: the names entered in the details step, or `null`
- `message`: the sender's own lines from the details step, or `null`

## What the engine guarantees at each step

- **Museum.** `view.picks` holds zero to five artworks. A sixth pick is refused and `view.pickNotice` carries a short message to show. Each tile knows whether it is picked, its pick number, and whether it can still be picked.
- **Details.** Both names are optional as far as the engine is concerned. Require them in the design if you want them required.
- **Making.** Lasts at least `flowConfig.minMakingMs`, and until the reading has arrived or failed. `view.reading.status` is `pending`, `ready` or `failed`.
- **Card.** `view.fold` is `closed`, `open` or `back`. `view.actions` has `openCard`, `closeCard`, `flipCard`, `backToMuseum` (keeps the picks) and `startOver` (clears everything).

Picks, names and the finished card survive a page refresh.

## Run it

```
corepack enable
pnpm install
pnpm dev          # http://localhost:3000, the bench is at /dev
pnpm test
pnpm lint && pnpm typecheck
```

The written reading needs `ANTHROPIC_API_KEY` in `.env.local` (copy `.env.example`). Without it the card still appears, with no reading and a message saying why.

## If you are an agent working with Prayag

- Work only in `components/`, `styles/`, `content/` and `app/dev/`. Everything else belongs to the engine side; propose a change to it rather than making it.
- Do not rename or retype component props, and do not edit `lib/contracts/`. If the design needs data or an action that `FlowView` lacks, say exactly what is missing so it can be added on the engine side.
- Keep components presentational. Do not fetch, read stores or navigate inside them. Call the actions you are given.
- Always spread `controls` on the root element it was meant for, unchanged.
- Animate with `motion` (`motion/react`), which is installed. Shared timings live in `styles/motion.ts` and `card.motion.ts`. Honour reduced motion: give each animation a calm static alternative.
- Never show an internal id or a raw status word to a person. Show titles, names and the real message.
- Use the bench at `/dev` to see a component in every state without walking the whole flow.
- Run `pnpm lint && pnpm typecheck && pnpm test` before handing work back.

## Open questions for Prayag

1. How does the card reach the other person: a link, a saved image, an email? This decides whether cards need to be stored.
2. Is the card about the sender's own taste, or pieces chosen for the recipient?
3. Is the note fully written by the model, or does the sender add a line of their own?
4. Should the names be required?

## State of the build

- Landed: this document.
- Next, in order: the app scaffold with every file named above in place as a plain working version; then, in parallel, the catalog of Met pieces, the grid and flow logic, the card data and reading, and the card's fold mechanism.
- `components/card/` receives the fold mechanism from the engine side in one drop. Until this section says it has landed, leave that folder alone; everything else under `components/` is yours as soon as the scaffold lands.
