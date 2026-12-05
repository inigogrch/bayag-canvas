# Bayag Canvas: handover

For Prayag and Benjamin, and for any agent working with either. It describes the app as it stands on `main`; the last section lists what is still open.

## What we are building

People wander an endless wall of artworks, public-domain works from the Met and early modern works from MoMA, and pick up to five pieces for someone: whatever resonates with them as the sender. They get a card made from those pieces. It arrives in an envelope, opens, folds and flips. It carries the pieces, a palette taken from the pieces' pixels, and a name and short note written by a vision model that looks at the chosen works. The note narrates the taste and art style of the selection. The sender can add who it is from, who it is for, and a few lines of their own, and gets a link to send. The tone is fun.

## How it works now: three pages

1. **The wall, `/`.** `app/page.tsx` reads the whole catalog on the server and hands a trimmed list to `containers/MuseumWall.tsx`, which renders `components/museum/MuseumCanvas.tsx`, `WallFilters` and `CreateBar`. The wall has two controls: a museum switch (All · Met · MoMA) and a type-of-art filter. They narrow only what the wall shows (`lib/art/wall-filter.ts`); picks from a hidden museum or type stay in the create bar, and a choice with no pieces is shown but cannot be chosen. Picks (up to five), the place on the wall and the two choices are kept in the browser's session storage, under the keys in `lib/picks.ts`.
2. **Making the card, `/create?pieces=a,b,c`.** `containers/CreateCard.tsx` shows the picks, asks for the optional names and lines, then calls the engine twice: `POST /api/card` builds the card, `POST /api/card/reading` asks Claude for the name and note. It waits at least `flowConfig.minMakingMs`, then goes to the card's link. If the note fails it shows the real message, a retry, and a way to open the card without the note.
3. **The card, `/c/<link>`.** `containers/SharedCard.tsx` rebuilds the card from the link and renders the card step of `components/flow/FlowStage.tsx`: the envelope on the table, which opens and deals out a note card and a card for each piece (`components/cards/`), with the link, two ways to send it, and the way back to the museum. The sender and the person they send it to see the same page.

Live at https://bayag-canvas.vercel.app. The earlier address, https://museum-card.vercel.app, still works and must stay attached: cards made before the rename carry it in their links.

The link itself carries the card (pieces, names, the sender's lines, the note), so nothing is stored anywhere.

## Who owns what

| Area | Benjamin + agent: engine | Prayag + agent: experience |
|---|---|---|
| The wall | The catalog and its images | The wall, picking, the create bar |
| Making the card | The two routes: card data (palette, facts) and the Claude-written note | The create page: layout, the names step, the making moment |
| The card | The link, rebuilding a card from it, the page that hosts the card step, the fold mechanism's logic | The envelope, the card's faces and choreography, the card step's layout, the voice of the note |
| Look | None | Colour, type, spacing, motion, all copy |
| Plumbing | Repo, data shapes, deploy | None |

## Where to work

```
experience (Prayag)
  components/        museum/ (wall, create bar), flow/ (create page parts, card step), card/, envelope/
  styles/            tokens.css, fonts.ts, motion.ts
  content/           reading-voice.ts (how the note should sound), copy.ts (every line a person reads)
  app/page.tsx, app/create/, app/dev/ (the bench)
  containers/MuseumWall.tsx, containers/CreateCard.tsx
  lab/               standalone tools; excluded from the app's typecheck and build

engine (Benjamin)
  lib/               data shapes (lib/contracts), catalog, card builder, palette, note, link
  app/api/           artworks, card, card/reading
  app/c/, containers/SharedCard.tsx    the card's own page
  scripts/ data/ public/art/           the generated catalog and its images
  tests/fixtures/    sample data for tests and the bench
```

`app/layout.tsx`, `tsconfig.json` and `package.json` are shared: say so before changing them.

## How the two sides connect

1. **The routes.** `POST /api/card` takes `{ pieces, from?, to?, message? }` and returns a `TasteCard` with no note yet. `POST /api/card/reading` takes `{ pieces }` and returns `{ reading, fonts }`. Errors come back as `{ error: { message } }` with a message meant to be shown. The shapes and their checks are in `lib/contracts/api.ts`.
2. **The link.** `encodeCardPayload(card)` from `lib/card/link.ts` turns a finished card into the last part of `/c/<link>`.
3. **The card step.** `SharedCard` hands `FlowStage` a `view` whose step is `card`. What is live in it: `view.card` (never null), `view.fold` (`closed`, `open`, `back`), `view.reading` (`ready`, `pending` during a retry, or `failed` with the real message), `view.shareUrl` (this page's address) and the actions `openCard`, `closeCard`, `flipCard`, `retryReading`, `backToMuseum` (to the wall, picks kept) and `startOver` (forgets the picks and loads the wall fresh, so a new run starts clean). The other steps and actions of `FlowView` belong to an earlier one-page flow that no page uses now.
4. **The card's colours and fonts arrive as CSS variables.** `CardSpread` (the dealt cards) keeps `style={cardVars(card)}` on its root, as the folding card did: `--color-ground`, `--color-ink`, `--color-primary`, `--color-accent`, `--color-support-1` to `--color-support-3`, `--font-heading`, `--font-body`. Bake no colour or typeface into the card. The card is dark by default; `flowConfig.cardGround` switches it to light.
5. **Sending.** `components/flow/ShareLinks.tsx` sits in the card step's footer: the link in a field, Copy link, and Share where the device has a share sheet. Its wording is in `content/copy.ts` under `share`. Restyle it freely; keep its two props (`url`, `card`).
6. **The folding card.** `components/card/` holds an earlier single card that opens, folds and flips. No page uses it since the envelope began dealing separate cards; only the bench shows it. Keep it or remove it.
7. **The note's voice.** `content/reading-voice.ts` is read into the model's instructions: tone, length, what to talk about. The engine adds the rules that keep it honest (describe what is visible, take facts only from the museum record) and checks the result loosely. Names typed by the sender are never sent to the model.
8. **Copy.** The engine reads a few lines from `content/copy.ts` (`errors.*`, `sharedCard.*`, `share.*`). Reword them freely; keep the keys.

## The data

`Artwork` (`lib/contracts/artwork.ts`), one museum piece:

- `id`, `title`, `artist`, `artistDisplayBio`, `dateText`, `dateStart`, `dateEnd`, `culture`, `medium`, `classification`, `department`, `tags`
- `source`: the museum the piece comes from, `met` or `moma`. `kind`: its type of art (`painting`, `sculpture`, `paper`, `photograph`, `object` or `textile`), worked out when the catalog is built. The labels people read are in `content/copy.ts` under `wallFilters`.
- `thumb`: the piece's image, a local file up to 480 px wide (some MoMA images are narrower). Use it for every image. `width` and `height` give its proportions.
- `imageSmall`, `imageLarge`, `museumUrl`: addresses at the museum. Links only, never an image source: the museum blocks busy visitors, and the app must not depend on it during a demo.
- `colors`: its dominant colours from its pixels, most prominent first.

Any text field can be `null`. Many works have no named artist.

`TasteCard` (`lib/contracts/taste-card.ts`), the finished card:

- `pieces`: the one to five chosen artworks, in pick order
- `palette`: `ground`, `ink`, `primary`, `accent` and up to three `support` colours, each with the piece it came from. Ink on ground always meets reading contrast.
- `facts`: earliest and latest year, artists, cultures, mediums, departments. Years before the common era are negative numbers; `formatYearSpan` in `lib/card/years.ts` writes them for people.
- `reading`: `name`, `text` (the note), `traits`. `null` when there is no note.
- `fonts`: a heading and body pairing from the curated list of eight
- `from`, `to`, `message`: the names and the sender's own lines, or `null`

## Run it

```
corepack enable
pnpm install
pnpm dev          # http://localhost:3000, the bench is at /dev
pnpm test
pnpm lint && pnpm typecheck
```

The note needs Anthropic credentials on the machine running the app: `ANTHROPIC_API_KEY=...` in `.env.local` (copy `.env.example`), or a sign-in with `ant auth login`. Without them the card is still made, with no note and a message saying why.

Deployed, the same key goes in the host's environment variables. Use the production address, not a preview link: previews sit behind a login, and the note route fetches the app's own images.

## If you are an agent

- Stay in your side's folders (above). Propose changes to the other side rather than making them.
- Do not change `lib/contracts/` or a component's prop types without both people agreeing.
- Keep `style={cardVars(card)}` on the root of whatever shows a card, and use each piece's `thumb` for every image.
- Animate with `motion` (`motion/react`). Give every animation a reduced-motion alternative. Everything clickable works from the keyboard with a visible focus state.
- Never show an internal id, a raw status word or a raw negative year to a person.
- This project runs a recent Next.js that differs from older versions. Read the guide under `node_modules/next/dist/docs/` before writing page, route or config code.
- Nothing in the running app calls the Met or MoMA. Only `scripts/` does, slowly: `pnpm catalog:fetch` for the Met and `pnpm catalog:fetch:moma` for MoMA. `pnpm catalog:build` and `pnpm catalog:build:moma` turn their caches into the two catalogs offline.
- Pull before you start, and check every branch, not only `main`. Run `pnpm lint && pnpm typecheck && pnpm test` before handing work back.

## Decided

1. The card reaches the other person as a link. Nothing is stored.
2. The sender picks whatever resonates with them, for someone.
3. The note is written by the model and narrates the taste and art style of the selection. The sender can add lines of their own.
4. Names are optional.
5. The wall and the create page are Prayag's design. The engine's first grid and one-page flow were removed.

## Open

For Prayag:
- At phone width the dealt cards scale down until the note's text is very small.
- The envelope's seal still reads "The Museum Card" (`content/envelope-copy.ts`, `sealRing`), with an M at its centre. The app is now called Bayag Canvas; the lettering is part of the artwork, so it was left alone.
- The share controls and the footer of the card step are plain. Restyle them.
- The museum switch and the type-of-art filter over the wall (`components/museum/WallFilters.tsx`) are a plain working default. Restyle them.
- The envelope's words now follow where the card's pieces came from: the sentence inside the left flap and the words around the seal have one wording for the Met alone (as before), one for MoMA alone and one for both. All three are in `content/envelope-copy.ts`; rewrite them freely.
- The seal still prints "1870", the Met's founding year, on every envelope, including cards of MoMA pieces (`components/envelope/ink.tsx`).
- Stand-ins left from the first one-page flow that no page uses: `FlowStage`'s museum, details and making branches, `ArtTile`, `TilePlaceholder`, `PieceLabel`, `PickTray`, and the folding card in `components/card/`. Only the bench renders them.

For Benjamin:
- The opening animation stutters on phones. A fix is in progress that draws the paper and ink textures once instead of on every frame; it changes `components/envelope/` and `components/cards/` without changing the look.
- `/api/artworks` is unused now that the wall reads the catalog on the server. Remove it or keep it for a later search.
- The note route is open to anyone who has the address. Spending is capped by the Anthropic account's credit.
- Cards are not stored. Short links, a code to scan, or a record of cards made would need a small database.
