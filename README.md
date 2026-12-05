# Bayag Canvas

Wander an endless museum wall, pick up to five pieces for someone, and send them a card made from those pieces.

**Live:** https://bayag-canvas.vercel.app

![The museum wall: works from the Met and MoMA on a dark ground, the filter sentence at the top, three pieces picked](docs/wall.jpg)

## What it does

1. **The wall.** 1,556 public-domain works from the Metropolitan Museum of Art and 1,469 early modern works from the Museum of Modern Art, on an endless wall you can drag, scroll and zoom. One sentence at the top narrows it: "Showing every type of art from both museums in all colours". Each underlined part opens a menu: the type of art (paintings, sculpture, works on paper and so on), the museum (both, the Met or MoMA), and a colour dot for one colour family, such as red & pink, green & teal or dark. Click a piece to pick it, up to five; picks stay when you change the sentence.
2. **Make the card.** Say who it is from and who it is for, and add a few lines of your own if you like. All optional.
3. **The card.** An envelope opens and deals out a note card and one card for each piece. The note has a name for the selection, a short reading of its taste and art style, and the span of years the pieces cover. Each card takes part of its look from the pieces: a photograph gets a snapshot frame and a work on paper a print frame, the envelope's seal is inked in a colour from the pieces, and older pieces get more worn edges. Click a card to open it large.
4. **Send it.** Every card has its own link, and Share hands it to the device's share sheet or copies it. Whoever opens it sees the same envelope and the same cards.

![An opened card: the note "Bold Lines, Big Faces" beside three works from MoMA](docs/card.jpg)

## How it works

- **The pieces** come from a catalog that is built ahead of time and kept in this repo, with a local image for each piece. The running app never calls a museum.
- **The colours** a card uses are taken from the pixels of the chosen pieces by code. No colour on a card is invented.
- **The note** is written by Claude (`claude-opus-5-5`), which is shown the chosen images and their museum records. It may describe what is visible; any fact about a work has to come from its record. Names typed by the sender are never sent to the model.
- **The link is the card.** The pieces, the names, the sender's lines and the note are packed into the address, so nothing is stored on a server. The address is cut into short pieces, because messaging apps cut off a link with one very long piece.

## Run it

You need Node 22 or later. pnpm comes through corepack, pinned in `package.json`.

```
corepack enable
pnpm install
cp .env.example .env.local   # then put your Anthropic key after ANTHROPIC_API_KEY=
pnpm dev                     # http://localhost:3000
```

Without a key the app still works: the card is made without its note and says why.

Checks:

```
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## The catalog

The catalog is two files, `data/catalog/met-highlights.json` for the Met and `data/catalog/moma-modern.json` for MoMA, with one image per piece in `public/art/`. The app serves them as one list, mixed evenly. Four scripts rebuild them:

- `pnpm catalog:fetch` collects the Met's highlighted works into `.cache/met/`, one request at a time. The Met's bot protection blocks bursts, so this is slow on purpose and safe to stop and rerun.
- `pnpm catalog:build` turns that cache into the catalog without touching the network: it keeps public-domain works that have an image, makes a 480 px image for each, and records its size and dominant colours.
- `pnpm catalog:fetch:moma` reads MoMA's open collection records (downloading the records file once) and collects the images of the works it picks into `.cache/moma/`, one request a second. It is safe to stop and rerun.
- `pnpm catalog:build:moma` turns that cache into the MoMA catalog without touching the network: it keeps works dated 1880 to 1930 by artists who died by 1955, leaves out pale, colourless sheets, makes an image of up to 480 px for each, and records its size and dominant colours.

## Deploying

The app runs on Vercel from the `main` branch. It needs one setting, `ANTHROPIC_API_KEY`, in the project's environment variables. Use the production address rather than a preview link: previews sit behind a login, and the note route fetches the app's own images.

## Where things are

`HANDOVER.md` describes the three pages, which folders belong to the engine and which to the design, how the two connect, and what is still open. `AGENTS.md` is the short version for coding agents. `/dev` is a bench that shows the components with sample data, and `lab/` holds standalone tools used to tune the envelope.

## Credits

Built by Benjamin and Prayag at the Northstar Hackathon, 5 December 2026. The Met's artworks and their records come from the Metropolitan Museum of Art's Open Access collection and are in the public domain. The MoMA works come from the Museum of Modern Art's open collection data, with their images from moma.org; we take only works dated 1880 to 1930 by artists who died by 1955.
