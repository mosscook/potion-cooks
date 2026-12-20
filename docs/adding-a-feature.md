# Adding a feature

Several threads build features at the same time. To keep their pull requests from conflicting, a feature lives in
its own files and plugs into the game through small registries, instead of editing the central files (`sim.js`,
`balance.js`, `ui.js`, `world-view.js`, `main.js`). The details are in [architecture.md](architecture.md) under
"Features plug in". Here is the checklist, using a made-up feature `glowworms`:

| What | Where | Registry line |
| --- | --- | --- |
| Rules, state, commands | `src/sim/glowworms.js` exporting `feature` | `src/sim/features.js` |
| Balance numbers | `src/content/glowworms.js` exporting `GLOWWORMS` | `src/content/features.js` (`export { GLOWWORMS as glowworms } ...`) |
| Sim exports for the client | `src/sim/glowworms.js` | `src/sim/index.js` (`export * from './glowworms.js'`) |
| Toasts, its part of the forest view, interpolated positions | `src/game/features/glowworms.js` exporting `client` | `src/game/features/index.js` |
| Tester tools in the ?dev panel | `dev: [...]` in that same `client` (control shape in `src/game/dev.js`); the sim command named `dev*` in `src/sim/glowworms.js` with `frozen: true`, answering `devDone { what }` | nothing |
| Models | `src/art/glowworms.js` | (imported by the client file) |
| Marks on the Map chart and the minimap | `chart()` in that same `client`, with a `lens` from `LENSES` in `src/game/symbols.js` (add one there for a new kind of thing) and `chartStyle()` per mark | nothing |
| Asset viewer page | an entry in `ASSETS` in `src/viewer.html` (its group in `GROUPS`; the viewer test fails while an art module has no page) | |
| Sim tests | `test/sim/glowworms.test.js` | |
| Browser tests | `test/browser/glowworms.test.js` | |
| Docs | a section in `docs/architecture.md`, or `docs/glowworms.md` | |
| Player guide (potioncooks.com/learn) | `src/learn/pages/glowworms.md` or a section in an existing article, plus a line in `src/learn/pages/whats-new.md` | `src/learn/toc.js` |

Each registry line goes in sorted order by file name, so two features added at once land on different lines.

Rules of thumb:

- **Commands run only during a run** unless they name other phases (`phases: ['town']`, see `src/sim/town.js`).
- **Don't bump `STATE_VERSION`** for a feature. Its state version is `feature.version` (kept in `S.fv`).
- **Don't add sections to `balance.js`.** The sim still reads `world.content.balance.glowworms`.
- **Reach the core through `api`** (`addGlow(S, v, why)`, `leave`, `whiteHit`, `spawn`, ...), never by importing
  `sim.js`. If the feature needs something the api lacks, add it to `API` in `sim.js`. That's a one-line change.
- **Need a new hook point** inside a core step? Add it to `HOOK_NAMES` in `sim.js` and to the list at the top of
  `src/sim/features.js`, call it from the step, and say so in the PR. Keep it general enough for the next feature.
- **No new icons on the maps or floating in the forest by default** (2026-12-20: too many icons). On the Map a
  mark sits behind a lens in the bag unless it is urgent, the minimap gets plain dots, and a badge over something in
  the forest fades in only up close (`badgeFade`). Say what a thing is with its colour. See "Symbols" in
  [architecture.md](architecture.md).
- **New tests go in new files.** `rules.test.js` and `prototype.test.js` are shared by everyone.
- **Prove behaviour didn't change** when you move existing code: same seed and same commands should give the same
  events and state (see `test/sim/determinism.test.js`).
- Still central for now: `index.html` (buttons and CSS), `content/sounds.js` (written whole by the sound generator
  page), avatar controllers in `main.js`. Keep edits there small and close to related lines.
