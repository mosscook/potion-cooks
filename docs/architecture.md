# Potion Cooks architecture

The game is a browser game for iPad, drawn with three.js. It is set up so the same game rules can later run on a
multiplayer server, while the pages keep working as Claude artifacts.

```
src/
  content/   game data: drinks, stations, bots, balance, route, beetle presets, looks, avatars (plain data)
  sim/       game rules: state, commands, tick, events                                    (no three.js, no DOM)
  game/      prototype client: input -> commands, state -> drawing, HUD                   (browser)
  art/       3D model builders and their presets, shared by every page                    (browser)
  index.html, viewer.html, diorama.html                                                    (published pages)
test/
  sim/       Node tests: content, purity, determinism, rules, sim perf
  browser/   headless Chromium: pages boot, prototype play-through, render perf
  perf-budget.js
scripts/     serve.mjs (local server), build-artifacts.mjs (dist/<page>/ for publishing)
```

## The sim

`src/sim` holds every game rule of the cafe run. It knows nothing about drawing.

- **State** is one plain object (`newGame(world, { seed })`): the beetle, the cafe (Glow, rack, bots, brew games,
  cafe mode), players, patron spirits and drinks in flight. It survives `JSON.stringify` and back, so it can be
  saved, sent over a network or compared in a test. The random generator's position is part of it (`state.rng`).
- **World** (`makeWorld(content)`) is everything that never changes in a run: terrain height, the creek, sand,
  rocks. Every machine rebuilds it from content, so it is never sent.
- **Commands** are the only way players change the game: `{ pid, type, ...fields }`, for example
  `{ pid: 'p1', type: 'enter', station: 'brew' }`. The list is `COMMANDS` in `sim.js`. Several players can play
  one state; only one player works a station at a time.
- **Tick**: `tick(state, world, commands)` applies the commands, advances the game by 1/30 s and returns
  **events** (served, feralHit, brewed, cafeOpen...). Events are what clients turn into toasts and effects.
- Same state + same commands gives the same result in the same JavaScript engine. Tests check this.

## The client

`src/game/main.js` runs the sim locally: each frame it reads touch and keys, queues commands, runs as many 30 Hz
ticks as the clock needs, then draws. Views (`world-view.js`, `deck-view.js`, `nook-view.js`) only read state
and react to events; positions are interpolated between the last two ticks so motion stays smooth at 60 or 120 Hz.
Visual-only motion (ink flames, legs, bubbles, camera) lives in the views, not the sim.

## Avatars

Avatars are suits a player spirit inhabits outside the cafe. The first is the **Beast**, a wolf/feline line frame.

- `src/content/avatars.js`: movement numbers (stick-to-speed curve, gait thresholds, acceleration, turning, jump).
- `src/sim/avatar.js`: `newAvatar()` and `stepAvatar(state, cfg, { x, z, jump }, dt)`. Pure like the rest of the sim
  (plain-data state, events out), but it steps at its own `AVATAR_HZ` = 60 because a player-driven body needs a
  quicker loop than the cafe. A server can run the same code and a client can predict its own avatar with it.
- `src/art/beast.js`: `makeBeast(opts, cfg)` draws and animates the frame from the sim state: gait cycles (stalk,
  walk, trot, lope, gallop) blended by speed, gallop spine flex, banking, leap pose, a spring-chain tail, and the
  ink spirit riding as the head. Purely visual.
- `src/game/avatar-play.js`: touch sticks (move left, look and jump right), keys and gamepad, the chase camera, an
  endless test field, and the fixed-step loop with interpolation. The viewer's Avatars › Beast page uses it.

## Content

`src/content` is plain data: numbers, ids, colours, text. The sim takes content as an argument, so tests (and
later, game modes) can run with other numbers. `looks.js` says which art presets the game uses (the cafe is the
`cozy` beetle (art/cafe-beetle.js), patrons use the ink spirit defaults). Art presets themselves (`INK_PRESETS`, `FLAMEHEAD_PRESETS`,
`CAFE_OPTIONS`...) still live next to their builders in `src/art`; the viewer's Copy settings JSON pastes into
those or into `looks.js`.

## Multiplayer later

The plan is server-authoritative: a Cloudflare Durable Object per forest session runs `src/sim` unchanged,
receives commands from each player over a WebSocket, ticks at 30 Hz and sends state (or diffs) back. Clients keep
drawing from state exactly as now and can predict their own avatar. What is ready for that:

- the sim has no browser or clock dependencies (a test enforces this) and takes `pid` on every command
- state is JSON-safe and small (about 2 to 10 KB for a run); a delta or quantised format can come later
- stations already refuse a second worker, and every player has their own deck position, ammo and launcher view

The `potion-cooks` Worker (`wrangler.jsonc`, `worker/index.js`) already serves `src/` and routes potioncooks.com, so the server code can be added to it as a Durable Object.

Not done yet: the server itself, player join/leave flow in the UI, and quantising state for the wire.

## Tests and the iPad perf budget

- `npm test`: Node only, about a second. Content checks, sim purity (no three/DOM/clock/`Math.random` in sim or
  content), determinism, rules played through commands, and the sim side of the perf budget.
- `npm run test:browser`: headless Chromium. Every page boots from `src/` and from `dist/` without console
  errors, the prototype is played through every station, and each view's draw calls, triangles and lines are
  checked against the budget.
- `test/perf-budget.js` holds the numbers. They are set a little above today's cost, and should only go down.
  The biggest iPad cost today is about 1,000 draw calls a frame (every rock, mushroom and spirit is its own
  mesh); merging static decor is the first optimisation to make.
- On a real iPad, open the prototype with `?perf` to see fps, frame time and draw calls.

## Artifacts

`artifacts.json` lists the three published pages. `npm run build` writes `dist/prototype`, `dist/viewer` and
`dist/diorama`, each with its page as `index.html` and only the modules it imports (folders kept). Publish a
folder to its artifact replacing the old files. The pages load three.js from jsdelivr, so they need no build
step and still open from `src/` with `npm run serve`.
