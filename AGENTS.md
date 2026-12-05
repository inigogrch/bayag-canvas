# Bayag Canvas: guide for agents

Read `HANDOVER.md` first. It says what this project is, who owns which folders, and how the engine and the experience connect.

## Two zones

- **Experience** (Prayag): `components/`, `styles/`, `content/`, `app/page.tsx`, `app/create/`, `app/dev/`, `containers/MuseumWall.tsx`, `containers/CreateCard.tsx`, `lab/`. The wall, the create page, the envelope and card, CSS, motion, copy.
- **Engine** (Benjamin): `lib/`, `app/api/`, `app/c/`, `containers/SharedCard.tsx`, `scripts/`, `data/`, `public/art/`. The catalog, the card's data and note, the link, routes.

Work in your own zone. A change the other zone needs is proposed to its owner, not made directly. `lib/contracts/` and component prop types are the shared contract and change only by agreement.

## Rules that hold everywhere

- Components under `components/` do not fetch or navigate. They render the props they are given and call the actions they are given; the containers do the rest.
- A card takes its look from its own pieces through `components/cards/look.ts`; the rules are in `look.config.ts`. Bake no per-card colour, frame or layout into a component: add a rule there instead.
- Nothing shown to a person is an internal id or a raw status word.
- Errors show the real message. A failed call is never hidden behind made-up content.
- Every animation has a reduced-motion alternative. Everything clickable works from the keyboard with a visible focus state.
- The Met's API blocks bursts of requests. Nothing in the running app calls the Met or MoMA; pieces come from the catalogs in `data/catalog/`. Only `scripts/` talks to a museum, slowly.

## Commands

```
pnpm dev          # http://localhost:3000, component bench at /dev
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

Run lint, typecheck and tests before handing work back. Commit messages are plain English about the change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
