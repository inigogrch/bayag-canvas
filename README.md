# Bayag Canvas

Walk an endless museum of public-domain art, pick up to five pieces that resonate with you, and get a personal card made from them: your pieces, a palette taken from them, and a short written reading.

Start with `HANDOVER.md`: who owns what, where to work, and how the two sides connect.

## Run it

You need Node 22 or later. pnpm comes through corepack, pinned in `package.json`.

```
corepack enable
pnpm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for the written reading
pnpm dev                     # http://localhost:3000
```

Checks:

```
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The pieces come from the catalog in `data/catalog/met-highlights.json` and the thumbnails in `public/art/`. Until the catalog is built, the museum has nothing to show. `pnpm catalog:fetch` collects records from the Met slowly into `.cache/met/`; `pnpm catalog:build` turns that cache into the catalog without touching the network. The running app never calls the Met.
