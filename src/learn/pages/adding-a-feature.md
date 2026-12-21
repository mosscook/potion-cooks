---
summary: The checklist for adding a game feature without conflicting with work happening in parallel.
status: reference
code: docs/adding-a-feature.md, src/sim/features.js, src/content/features.js, src/game/features/index.js
updated: 2026-12-16
---
## Own files, sorted registries

Several people and agents build features at the same time. To keep their changes from colliding, a feature lives in **its own files** and plugs in through small **registries**, one sorted line each. For a made-up feature `glowworms`:

| What | Where | Registry line |
| --- | --- | --- |
| Rules, state, commands | `src/sim/glowworms.js` exporting `feature` | `src/sim/features.js` |
| Balance numbers | `src/content/glowworms.js` | `src/content/features.js` |
| Sim exports for the client | `src/sim/glowworms.js` | `src/sim/index.js` |
| Toasts, view, interpolated positions | `src/game/features/glowworms.js` exporting `client` | `src/game/features/index.js` |
| Models | `src/art/glowworms.js` | imported by the client file |
| Tests | `test/sim/glowworms.test.js`, `test/browser/glowworms.test.js` | |
| **Guide** | `src/learn/pages/glowworms.md`, or a section in an existing article | `src/learn/toc.js` |
| **What's new** | a line in `src/learn/pages/whats-new.md` | |

## Rules of thumb

- **Don't bump `STATE_VERSION`** for a feature. Its own `feature.version` is kept in the state: bump that when the shape of its state changes, so a run saved before the update is dropped instead of played on with state the new rules don't expect (see [Online play](online-play)).
- **Don't add sections to `balance.js`.** Put numbers in the feature's own content file.
- **Reach the core through `api`** (`addGlow`, `leave`, `whiteHit`, `spawn`...), never by importing `sim.js`.
- **Need a new hook?** Add it to the hook list in `sim.js` and `src/sim/features.js`, and say so in the pull request.
- **New tests in new files.** The shared test files are for everyone.
- **Prove nothing else changed** when moving code: the same seed and commands should give the same events and state.
- **Update the guide** in the same pull request: the article for the part you changed, its `updated:` date, and a line in [What's new](whats-new). See [Editing this guide](editing-this-guide).

Still central for now: `src/index.html` (buttons and CSS), `src/content/sounds.js` (written whole by the sound generator) and the avatar controllers in `main.js`. Keep edits there small.

> [!note] Source
> The checklist lives in the repository as `docs/adding-a-feature.md`; keep the two in step.
