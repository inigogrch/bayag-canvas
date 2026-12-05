# Bayag Canvas: handover

For Prayag and Benjamin, and for any agent working with either. It describes the app as it stands on `main`; the last section lists what is still open.

## What we are building

People wander an endless wall of artworks, public-domain works from the Met and early modern works from MoMA, and pick up to five pieces for someone: whatever resonates with them as the sender. They get a card made from those pieces. It arrives in an envelope that opens and deals out a note card and a card for each piece. It carries the pieces, a palette taken from the pieces' pixels, and a name and short note written by a vision model that looks at the chosen works. The note narrates the taste and art style of the selection. The sender can add who it is from, who it is for, and a few lines of their own, and gets a link to send. The tone is fun.

## How it works now: three pages

1. **The wall, `/`.** `app/page.tsx` reads the whole catalog on the server and hands a trimmed list to `containers/MuseumWall.tsx`, which renders `components/museum/MuseumCanvas.tsx`, `WallFilters` and `CreateBar`. The wall's controls read as one sentence with three blanks, "Showing {type} from {museum} in {colour}": a type-of-art filter, a museum switch (All · Met · MoMA) and a colour filter. The colour blank is a round dot that opens a menu of all colours or seven colour families (red & pink, orange & brown, gold & yellow, green & teal, blue & violet, dark, light), worked out in the browser from each piece's `colors`, so a piece can be in several. They narrow only what the wall shows (`lib/art/wall-filter.ts`); picks from a hidden museum, type or colour stay in the create bar, and a choice with no pieces is shown but cannot be chosen (a colour needs at least twelve pieces for the chosen museum and type, so the wall never repeats one piece). Picks (up to five), the place on the wall and the three choices are kept in the browser's session storage, under the keys in `lib/picks.ts`. Zoomed out past half size, the wall is drawn at half size and scaled up by less (`detailFor` in `components/museum/canvas.ts`), so it takes a quarter of the memory there. On a touch screen it still stops zooming out sooner than on a desktop (`touchMinScale`, about 30% on a phone): fully zoomed out at full size, a phone's browser ran out of memory and reloaded the page.
2. **Making the card, `/create?pieces=a,b,c`.** `containers/CreateCard.tsx` shows the picks laid out beside the form (`components/flow/PicksBoard.tsx`), asks for the optional names and lines, then calls the engine twice: `POST /api/card` builds the card, `POST /api/card/reading` asks Claude for the name and note. While that runs the picks gather into a stack and the front piece paints itself in (`components/painting/`, drawn with WebGL). The card's link opens once the note is back, `flowConfig.minMakingMs` has passed, the painting has finished (or nine seconds have gone by without it reporting) and the stack has left. If the note fails it shows the real message, a retry, and a way to open the card without the note.
3. **The card, `/c/<link>`.** `containers/SharedCard.tsx` rebuilds the card from the link and renders the card step of `components/flow/FlowStage.tsx`: the envelope on the table, which opens and deals out a note card and a card for each piece (`components/cards/`), with two buttons under it: Share and Start over. A click off the cards, or Escape, puts them back in the envelope. The sender and the person they send it to see the same page.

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
  components/        museum/ (wall, filters, create bar), flow/ (create page parts, card step),
                     painting/ (the painted piece on the create page), envelope/, cards/ (the dealt cards), card/
  styles/            tokens.css, fonts.ts, motion.ts
  content/           reading-voice.ts (how the note should sound), copy.ts (every line a person reads)
  app/page.tsx, app/create/, app/dev/ (the bench, with /dev/cards, /dev/paint and /dev/stack)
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
2. **The link.** `encodeCardPayload(card)` from `lib/card/link.ts` turns a finished card into the rest of the address after `/c/`: the packed card cut into pieces of 200 characters joined by slashes, which is why the page lives at `app/c/[...payload]`. The pieces matter: Apple's link detection (Messages, Mail, Notes) keeps a link only up to the first path piece longer than 301 characters, so a card sent as one long piece arrived cut off after `/c` and opened a "not found" page. Links made before the pieces were still open.
3. **The card step.** `SharedCard` hands `FlowStage` a `view` whose step is `card`. What is live in it: `view.card` (never null), `view.fold` (`closed`, `open`, `back`), `view.reading` (`ready`, `pending` during a retry, or `failed` with the real message), `view.shareUrl` (this page's address) and the actions `openCard`, `closeCard`, `retryReading` and `startOver` (forgets the picks and the wall's museum, type and colour choice, then loads the wall fresh, so a new run starts clean). `backToMuseum` (to the wall, picks kept) is still provided but the card page no longer has a button for it, and `flipCard` belonged to the folding card. The other steps and actions of `FlowView` belong to an earlier one-page flow that no page uses now.
4. **Each card takes its look from its own pieces.** `cardLook(card)` in `components/cards/look.ts` works it out and `CardSpread` applies it, using knobs the cards already had. The rules are all in `components/cards/look.config.ts`. On as it stands:
   - each piece's frame follows what the piece is: a photograph gets the snapshot frame (its title in handwriting), a work on paper the print frame, everything else the gallery label;
   - the piece cards' paper leans toward the palette's primary colour and the envelope's seal is inked in the palette's accent; a palette with no real colour keeps the envelope's own paper and red seal;
   - the older a piece, the more worn its card's edge.

   Built and switched off by Prayag in the same file, so every card keeps the saved arrangement and plain note paper:
   - `followLayout`: pieces of one type hang as a tidy wall, a mixed selection is scattered, a single piece sits beside the note, with the grain and the cards' spots seeded by the picks. If this goes back on, lower the tilt for scatter first: the keeper's 14 degrees is tuned for the tidy wall, which uses a quarter of it, and scatter uses all of it.
   - `tintNote`: the note's paper takes the pieces' colour too.

   `followPicks` in `components/cards/cards.config.ts` switches all of it off, and every card then uses the saved keeper; the lab at `/dev/cards` has the same switch, and its Seed, Layout and Art style controls only act while that switch is off. Apart from the snapshot frame's title, the type is Geist and Geist Serif for every card. `CardSpread` still sets `style={cardVars(card)}` on its root (`--color-ground`, `--color-ink`, `--color-primary`, `--color-accent`, `--color-support-1` to `--color-support-3`, `--font-heading`, `--font-body`), which only the bench's folding card reads now.
5. **Sending.** `components/flow/ShareLinks.tsx` sits in the card step's footer as one Share button. It opens the device's share sheet where there is one; elsewhere, or if the sheet fails, it copies the link and says so. If the browser will not copy either, the link appears in a field, selected, to copy by hand. Its wording is in `content/copy.ts` under `share`. Keep its props `url` and `card`; its children sit beside the button (the card page puts Start over there).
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
6. The wall also shows early modern works from MoMA, beside the Met's. One card can mix both museums.
7. "Start over" clears the picks and the wall's museum, type and colour choice, so a demo can be repeated from a clean wall.
8. A card's look follows its picks, by fixed rules rather than by asking the model. Benjamin's side built the mechanism; Prayag tunes the rules.

## Open

For Prayag:
- The rules that give each card its own look (`components/cards/look.config.ts`) are a first pass, checked on a handful of real cards at desktop and phone width. Tune them: which frame each type of art gets, which layout each kind of selection gets, how strong the paper's tint is, how worn old pieces look. New outlines for the cards (an arched top, a perforated stamp edge) would need drawing; `Sheet` takes the outline from `wobblePoints`.
- At phone width the dealt cards scale down until the note's text is very small; opening a card large on a tap now makes it readable.
- Phones cannot zoom the wall out as far as a desktop. The limit is a memory budget, `museumConfig.zoom.touchMemoryBudget` (about 0.27 to 0.33 on a phone, against 0.18; it stopped at 0.42 before the wall was drawn at half size when zoomed out). On a real phone 0.42 was confirmed not to reload the page; the new limit is worked out from the same sums, not yet confirmed on one. Raise the budget to let phones go further, lower it if one reloads. Where the browser reports the device's memory (Android), the budget scales with it.
- The envelope and the dealt cards now draw their paper and shadows once as images and only move them while they open and deal (`components/envelope/flat.ts`, `paper.tsx`, `CardSpread.tsx`). When you change them, keep CSS filters and live SVG filters off anything that turns, flies or fades, or phones stutter again. `Envelope.paint.test.tsx` and `CardSpread.paint.test.tsx` guard this.
- The envelope's seal still reads "The Museum Card" (`content/envelope-copy.ts`, `sealRing`), with an M at its centre. The app is now called Bayag Canvas; the lettering is part of the artwork, so it was left alone.
- The note card's printed-text effect (`components/cards/Printed.tsx`) is a live SVG filter on a card that moves when it is dealt and opened large, which the rule in the bullet above advises against. It has not been measured on a phone. If the note card hitches there, take the `Printed` wrapper out of `NoteCard.tsx`.
- Reported by the colour filter's author, not checked further: opening any menu in the wall's filter sentence logs "`<fieldset>` cannot be a descendant of `<p>`" in development, because the sentence is a `<p>`. A `<div>` would clear it.
- The envelope's words now follow where the card's pieces came from: the sentence inside the left flap and the words around the seal have one wording for the Met alone (as before), one for MoMA alone and one for both. All three are in `content/envelope-copy.ts`; rewrite them freely.
- The seal still prints "1870", the Met's founding year, on every envelope, including cards of MoMA pieces (`components/envelope/ink.tsx`).
- Stand-ins left from the first one-page flow that no page uses: `FlowStage`'s museum, details and making branches, `ArtTile`, `TilePlaceholder`, `PieceLabel`, `PickTray`, and the folding card in `components/card/`. Only the bench renders them.

For Benjamin:
- The fix for the stuttering opening animation is live. It was measured in Chrome only; confirm it on an iPhone, and that the paper still looks like paper there.
- MoMA's terms allow downloading its images for non-commercial, educational use and ask permission for wider publication. The works shown are dated 1880 to 1930 by artists who died by 1955, but whether the public site and the public repo may carry the images is a decision still to make.
- Two MoMA works rest on dates that are not a person's life: one by a design workshop (Atelier Martine) and one by a two-name firm (Cassey & Riley). Both are dated 1930 or earlier.
- The model still picks a font pairing for every card, and nothing shows it since the cards were set in Geist. Use it again or stop asking for it.
- Twice in testing, a click on the sealed envelope in the first seconds after a cold page load (a freshly started server, or straight after a deploy) did nothing, and the next click opened it. On a warm page the first click opens it. Not tracked down.
- `/api/artworks` is unused now that the wall reads the catalog on the server. Remove it or keep it for a later search.
- The note route is open to anyone who has the address. Spending is capped by the Anthropic account's credit.
- Cards are not stored. Short links, a code to scan, or a record of cards made would need a small database.
