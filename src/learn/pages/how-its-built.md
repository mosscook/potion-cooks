---
summary: The shape of the code: game rules apart from drawing, content as plain data, and one Worker serving it all.
status: reference
code: docs/architecture.md, src/sim/sim.js, src/game/main.js, worker/routes.js
updated: 2026-12-17
---
## Four layers

The game is a browser game drawn with three.js, built so the same rules can run on an iPad and on a server.

| Folder | What lives there | Rules |
| --- | --- | --- |
| `src/content/` | Game data: drinks, stations, bots, balance numbers, the route, patrons, ingredients, evolutions | Plain data only. Change numbers here, not in code |
| `src/sim/` | The game rules | A fixed 30 Hz tick over a plain JSON state. Seeded randomness. No three.js, no DOM, no clock |
| `src/game/` | The client: input, cameras, views, HUD | Reads state and events; never changes the rules |
| `src/art/` | Every 3D model builder and its presets | Purely visual; shared by every page |

Plus `worker/` (the Cloudflare Worker and the online room) and `src/learn/` (this guide).

## The sim

- **State** is one plain object. It survives `JSON.stringify`, so it can be saved, sent over the network or compared in a test.
- **World** is everything that never changes in a run (terrain, creek, rocks), rebuilt from content on every machine.
- **Commands** are the only way players change the game, for example `{ pid: 'p1', type: 'enter', station: 'brew' }`.
- **Tick**: `tick(state, world, commands)` applies commands, advances 1/30 s and returns **events** (served, feralHit, brewed...). Clients turn events into toasts, sounds and effects.
- Same state and same commands give the same result. Tests check this.

## Features plug in

Many threads build features at once. Instead of editing `sim.js`, a feature lives in its own files and registers itself in sorted one-line lists. See [Adding a feature](adding-a-feature).

## The client

`src/game/main.js` reads touch and keys, queues commands, runs as many ticks as the clock needs, and draws. Views interpolate between the last two ticks so motion is smooth at 60 or 120 Hz. Visual-only motion (flames, legs, cameras) lives in the views, never in the sim.

## The site

One Cloudflare Worker serves everything at potioncooks.com from `src/`:

| Address | What |
| --- | --- |
| `/` | The game's [practice lobby](practice-lobby), online for your home Wi-Fi |
| `/play/` | The game, online for your home Wi-Fi |
| `/learn/` | This guide |
| `/spirit`, `/viewer`, `/diorama`, `/sfx.html` | Workshop pages |
| `/room/here/ws` | The game's connection to its room |

Every push to `main` deploys; every pull request gets its own preview.

> [!note] The long version
> The full write-up is `docs/architecture.md` in the repository. This page is the overview.
