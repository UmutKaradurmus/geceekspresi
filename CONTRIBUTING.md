# Contributing

- Node 22.12 or newer. `npm install`, then `npm run dev`.
- Before a pull request: `npm run check` and `npm run test:e2e -- --build`.
- `src/core` must stay deterministic (the layer test enforces it). A change to generation or rules changes old recordings: raise `RULES_VERSION` in `src/core/replay.ts`.
- Every player-facing text is written in both English and Turkish.
- No runtime dependencies and no downloaded assets.
