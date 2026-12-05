# Envelope lab

A generator for the envelope the card arrives in. Not part of the app; nothing imports it.

```
pnpm --dir lab/envelope install
pnpm --dir lab/envelope dev     # http://localhost:5174
```

- Click the envelope to open or close it. Click the background, or press R, for a new seed (a new set of imperfections).
- Tabs switch the style (catalog, glassine sleeve, four-flap folder) and the stamp (ink seal, postage stamp).
- Save writes the full settings, seed included, to `configs/` and copies them. Saved ones appear along the bottom; click one to bring it back exactly.

The envelope is a pure function of the settings: `src/config.ts` lists every knob, and all randomness comes from the seed. When one is the keeper, its JSON plus the components in `src/` move into `components/card/`.
