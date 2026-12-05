# Museum Card: guide for agents

Read `HANDOVER.md` first. It says what this project is, who owns which folders, and how the engine and the experience connect.

## Two zones

- **Experience** (Prayag): `components/`, `styles/`, `content/`, `app/dev/`. Presentational components, CSS, motion, copy.
- **Engine** (Benjamin): `lib/`, `containers/`, `app/api/`, `scripts/`, `data/`, `public/art/`. Data, logic, state, routes.

Work in your own zone. A change the other zone needs is proposed to its owner, not made directly. `lib/contracts/` and component prop types are the shared contract and change only by agreement.

## Rules that hold everywhere

- Components under `components/` do not fetch, read stores or navigate. They render the props they are given and call the actions they are given.
- No colour or typeface is baked into the card; it reads the CSS variables listed in `HANDOVER.md`.
- Nothing shown to a person is an internal id or a raw status word.
- Errors show the real message. A failed call is never hidden behind made-up content.
- Every animation has a reduced-motion alternative. Everything clickable works from the keyboard with a visible focus state.
- The Met's API blocks bursts of requests. Nothing in the running app calls it; pieces come from the catalog in `data/catalog/`. Only `scripts/` talks to the Met, slowly.

## Commands

```
pnpm dev          # http://localhost:3000, component bench at /dev
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

Run lint, typecheck and tests before handing work back. Commit messages are plain English about the change.
