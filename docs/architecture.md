# Potion Cooks architecture

The game is a browser game for iPad, drawn with three.js. It is set up so the same game rules can later run on a
multiplayer server, while the pages keep working as Claude artifacts.

```
src/
  content/   game data: drinks, stations, bots, balance, route, beetle presets, looks, avatars, patrons (plain data);
             features.js lists each feature's own balance file
  sim/       game rules: state, commands, tick, events                                    (no three.js, no DOM);
             features.js lists the feature modules that plug into the tick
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

### Features plug in; they don't edit sim.js

The short version, as a checklist: [adding-a-feature.md](adding-a-feature.md).

Many threads build features at once, and they used to collide in the same lines of `sim.js` (imports, the state
version, `COMMANDS`, `newGame`, `tick`, the command switch), `balance.js` and `sim/index.js`. Now a feature keeps
its rules, its slice of the state and its glue in its own file and **registers** itself:

- `src/sim/<feature>.js` exports `feature = { id, version, order, live, init, step, commands, ...hooks }` (the
  fields are documented at the top of `src/sim/features.js`). `init` makes `S[id]`; `step` runs in the tick at
  `order` among the core steps (crowds 10, beetle 20, spirits 30, bots 40, projectiles 50, players 60, brew 70);
  `init` may also set fields elsewhere in the state (forage adds `S.cafe.pantry`, towers `S.seeds`);
  `commands` adds commands with their docs; hooks (`beetleMoved`, `avatarMoved`, `airMoved` (the Bird), `avatarStepped`, `targets`, `hit`,
  `leftOutside`, `freeze`...) reach into the core steps where a feature needs to. A feature calls back into the core through the
  `api` it is given (`addGlow`, `leave`, `whiteHit`, `spawn`, `opened`...), never by importing `sim.js`.
- `src/sim/features.js` lists the features, one line each, sorted by file name.
- `src/content/<feature>.js` holds its balance numbers, merged into `BALANCE` under its key by
  `src/content/features.js` (also one line each, sorted).
- `src/sim/index.js` re-exports every sim module with `export *`, so new exports need no change there.
- Each feature's state version is its own (`feature.version`, recorded in `S.fv`); `STATE_VERSION` is the core's.
- **Client side**: `src/game/features/<feature>.js` exports `client = { id, toasts, positions, view }` and has one
  sorted line in `src/game/features/index.js`. `toasts` maps sim event types to toasts (`ui.js` calls them);
  `positions` adds things `main.js` interpolates between ticks; `view(ctx)` makes the feature's part of the forest
  view once and returns `{ sync, onEvent, spiritAt }` (`world-view.js` calls them); `chart({ scene, world, over })`
  adds marks to the Map chart and the minimap and returns `{ lens, sync(S, time, view), count(S) }` (`map-view.js`;
  how marks may show is in "Symbols" below). The fields and the ctx are
  documented at the top of `src/game/features/index.js`. Brambles, caches, forage, the map, towers and waves are
  set up this way.
- `test/sim/features.test.js` checks the registries. Give a feature its own test files
  (`test/sim/<feature>.test.js`, `test/browser/<feature>.test.js`) rather than adding to the shared ones.

Forage, the map, the bramble mazes, the Waiter's energy caches, towers and swarm waves are registered this way. Older parts (crowds, the beetle, patrons, bots,
brewing, avatars) are still core steps in `sim.js`; move one out when you next need to change it a lot.

## The client

`src/game/main.js` runs the sim locally: each frame it reads touch and keys, queues commands, runs as many 30 Hz
ticks as the clock needs, then draws. Views (`world-view.js`, `deck-view.js`, `nook-view.js`) only read state
and react to events; positions are interpolated between the last two ticks so motion stays smooth at 60 or 120 Hz.
Visual-only motion (ink flames, legs, bubbles, camera) lives in the views, not the sim. A feature's own toasts and its part of the forest view live in
`src/game/features/` (see "Features plug in" above), not in `ui.js` and `world-view.js`.

## Avatars

Avatars are suits a player spirit inhabits outside the cafe. The first is the **Beast**, a compact fox-wolf (a line frame in the old wire look).

- `src/content/avatars.js`: movement numbers (stick-to-speed curve, gait thresholds, acceleration, turning, jump).
- `src/sim/avatar.js`: `newAvatar()` and `stepAvatar(state, cfg, { x, z, jump }, dt)`. Pure like the rest of the sim
  (plain-data state, events out), but it steps at its own `AVATAR_HZ` = 60 because a player-driven body needs a
  quicker loop than the cafe. A server can run the same code and a client can predict its own avatar with it.
- `src/art/beast.js`: `makeBeast(opts, cfg)` draws and animates the frame from the sim state: gait cycles (stalk,
  walk, trot, lope, gallop) blended by speed, gallop spine flex, banking, leap pose, a spring-chain tail, and the
  ink spirit riding as the head. Purely visual.
- `src/game/avatar-play.js`: touch sticks (move left, look and jump right), keys and gamepad, the chase camera, an
  endless test field, and the fixed-step loop with interpolation. The viewer's Avatars › Beast page uses it.
- `src/game/gamepad.js`: game controllers in the game itself. Sticks feed the touch-stick values in `main.js`;
  buttons dispatch synthetic key events from the plain-data `padBindings(place)` table, so a new keyboard control
  gets a controller button by adding one line there (`test/sim/gamepad.test.js` checks every bound key is handled).

The second is the **Waiter**, a spirit-sized stick frame (`AVATARS.waiter.scale`) that energizes spirits with white brew (viewer Avatars › Waiter, and
in the game through the Exit hatch). Each player picks Beast or Waiter on the Exit pad
(`{ type: 'enter', station: 'exit', kind }`, kept as `player.avKind`) and keeps it until back inside: there is no
swapping outside, and Leave only works back at the hatch (`balance.avatar.returnReach`, `nearHatch`).

- `src/content/avatars.js` › `waiter`: movement plus `roll`, `lock`, `mace`, `bow` and `brew` numbers.
- `src/sim/waiter.js`: `newWaiter()` and `stepWaiter(state, cfg, input, dt, { targets, groundAt })`. A nimble body
  (velocity goes straight toward the stick), double jump, roll dash / air dash / long jump, lock-on (soft target, lock,
  cycle, strafe), a three-hit mace combo with hit tests, and the bow (bow mode only while the button is held; an arrow
  waits on the string, the spread closes and stays tight, loose, reload; locked on, the shot lobs onto the locked spirit). Arrows are plain data in the state and hit targets in the sim; randomness comes from
  `state.rng`. Events out: jump, land, roll, swing, hit, nock, loose, thunk, lock, unlock, mode, empty.
- `src/art/waiter.js`: `makeWaiter(opts, cfg)`: legs and arms all sprout from one hub under the ink spirit, a
  six-sided brew tank across the back with a quiver tube, the mace (handle line + brew orb) and the arc bow, each
  slung on the back while the other is in use, swing / roll / flip / bow poses, and the mind-eye fairy
  (`api.fairy`, a world-space group) that hovers over the locked spirit.
- `src/game/waiter-play.js`: buttons on top of the stick pad (Mace, Roll, Lock, a Bow button on each side), the lock
  camera, first-person archery with the triangle reticle (not while locked on: then the bow shoots from behind), practice spirits and arrow / hit effects.
- In the game, `sim.js` steps the Waiter for players outside: held buttons come in the `avatar` command (move, jump,
  bow, aim), quick presses in `avatarTap` (jump, roll, attack, lock with an optional spirit id, cycle, bomb, shot) so a tap is
  never lost between network sends. Targets are the nearby patrons; every mace or arrow hit is a white-brew hit on
  the spirit (a slam counts twice), like the launcher's white brew. The Waiter's own events go out as `av` events
  (with `act` and `pid`) for its art. `src/game/waiter-out.js` runs the game side: the buttons laid out around the
  game's sticks, aim, tap-a-spirit-to-lock, and the chase / lock / first-person camera.
- Vines and water wrap the Waiter's own step in `sim.js` (`waiterStep`): `climbBefore` (`src/sim/climb.js`) grabs a
  vine patch (`world.perches[i].vine`, put on every Beast-only perch by `addVines`), climbs, shimmies, kicks off or
  starts the pull over the lip (the scripted `av.climb`, like the Beast's scramble); while it clings the Waiter steps
  with its sticks and weapons let go, then is pinned back on the wall. `swimBefore` (`src/sim/swim.js`) hands the step
  the creek's speed (wade, paddle, or the crawl from the `swim` level stat) and a floor at the surface where the water
  is deep, and keeps the weapons down while it swims. State: `av.cling`, `av.regrab`, `av.swim`, `av.waterY`.
  Numbers: `balance.climb`, `balance.swim`. Art poses in `src/art/waiter.js` (climb, mantle, paddle, crawl, ripples).

The third is the **Bird** (id `overseer`): `src/sim/bird.js` flies it any way through the air (no collisions; a floor
and a ceiling over the ground; its own leash) and perches it, `src/sim/sleepy.js` runs its potions, `src/sim/towers.js`
its four towers (`tower { kind }`; `S.towers`, `S.seeds`) and `src/sim/claw.js` its claw. `src/art/bird.js` and
`src/art/towers.js` draw them, `src/game/bird-out.js` runs its input and chase view, `src/game/bird-ui.js` its buttons. Swarm waves (`src/sim/waves.js`, `S.waves`)
replace rush hour; every Glow change is tallied by reason in `S.ledger` and sent with each cleared wave. Each wave
hatches from a swarm nest along the route (`nestsOf(world)`: static spots from the route, not in the state; the state
only keeps which nests have hatched, the next one, and a preview of the coming wave that its pods show, drawn by
`src/art/nest.js` and `src/game/features/waves.js`). Spirits out of a nest carry `hunt` (they head for the cafe from any
distance); frenzies (`src/sim/frenzy.js`, `S.frenzy`) are small hunting feral packs that also carry `boost` (a speed
factor) while they run in. Neither clock runs before the cafe first leaves the Lantern Glade, or while it is back in it.

## The Kite

The Kite station (`kite`, any number of players) is an observation mode, not an avatar: the player's mode is `kite`
(never `exit`), so no rule that reaches for avatars (shadow spirits, bosses, foraging, the map's scouting) touches it.
`src/sim/kite.js` floats `p.av` (`kind: 'kite'`) at an altitude over the ground on a string tied to the beetle's back
(`kiteAnchor`): the `avatar` command's wish drifts it, the string stops it `balance.kite.string` from the knot along
the ground and tows it when the beetle walks on, and `leave` works from anywhere. It steps inside `stepPlayer`, so online
prediction moves it like an avatar. The client half: `src/game/features/kite.js` draws every kite (`src/art/kite.js`)
between ticks, `src/game/kite-out.js` runs its drift input and orbit camera, and `src/game/light-pools.js` darkens the
main view to black outside two pools of light (the cafe's and the kite's, `balance.kite.light`), reading the frame's depth
texture to find each pixel's place in the world.

## The map

The Map station (`map`) keeps the cafe's chart of the route. `src/sim/map.js` holds the rules: a fog grid over the
route (`S.map.seen`, one number per row, one bit per 3-unit cell) that the beetle and any Beast out scouting uncover
every tick, and the navigation markers (`S.map.marks`, in order) that players at the table set with `mark` and take
away with `unmark`. The beetle reaching the first marker removes it (`markReached`). `src/game/map-view.js` draws the
chart in its own scene with a top-down orthographic camera (fog as a small texture the grid fills); the Steer player
sees only the first marker, as a beacon in the forest (`src/game/nav-marker.js`).

## Symbols

Asked 2026-12-20: "too many icons on the map in general... show them only when you get closer or in special view
modes". `src/game/symbols.js` holds one rule for every feature's marks, so the clutter doesn't creep back:

- **Map chart**: the route, the cafe, avatars, the family's pins and beacons, and anything urgent. Everything else
  belongs to a **lens** (`LENSES`: forage, traps, mines, nests, folk) in the Map's bag (`src/game/map-bag.js`, button
  `#bBag`, card `#bagCard`, lit lenses kept in `localStorage potionCooks.lenses`). A feature's `chart()` names its
  `lens` and a `count(S)` for the bag, and in `sync(S, time, view)` asks `chartStyle(view, lens, { alert })` per mark:
  `'badge'` (its icon: lens on), `'dot'` (plain colour: the minimap, or urgent with the lens off) or `null` (hidden).
  `chartMark()` makes a mark that can be either.
- **Minimap** (`view.local`): always dots, never icons.
- **Forest**: an icon badge over a thing shows only up close: `badgeFade(x, z)` from where I am looking (`setSight`,
  set by `main.js` each frame: my avatar, else the cafe), between `looks.symbols.near`; the Bird and the Kite are scouts
  and use `looks.symbols.scout`. Far off, the thing shows by its colour (its model, ring, glow).
- **Colours, not icons**, say what a mark is for. Boss focus points glow in their seat's colour with no seat icon.

## Patrons

Patron spirits come in kinds, each with its own movement, tastes and tactics. Plain ink spirits (`kind: 'spirit'`)
still make up part of every crowd.

- `src/content/patrons.js`: one entry per kind: tier (common, augmented, boss), `tastes` (how much each drink pleases
  it; the order is picked from these), `servings` (drinks before it is full), `patience`, group size, and a `sim`
  block of rule numbers (spawn weight, how far along the route it starts showing up, speed, and the kind's tactic).
- `src/sim/patrons.js`: kind picking, orders, per-kind speed and the small per-kind state (hopper hop clock, pillbug
  curl, duskwing altitude). `src/sim/sim.js` holds the tactics: drifters drift off instead of turning feral and
  startle at Ember, hoppers jump the line, striders stand off (launcher only, refuse white), inchlings take two
  queue slots and cling to slow the beetle, pillbug knights curl (drinks bounce off) and ram, duskwings circle and
  drain Glow and snatch drinks in flight, and Old Hollow (a boss, once per run past halfway) calms the line around it
  but stomps when kept waiting, so bots stumble and ferals spread. Everything is in `S.spirits`, so the room server
  and clients need nothing extra.
- `src/art/patrons.js`: `makePatron(kind)` rigs. In the game, `world-view.js` places each rig where the sim has it
  (`place`) and passes the kind's state (hop, curl, altitude); legs, wings and segments animate in the view.

## Bramble mazes

Dark thickets at the route's outer edges (`route.brambles`, numbers in `balance.bramble`). Each is a small maze grown
from the world seed, with two doors on the side facing the path and a glowing bramble heart (Glow) in its deepest cell.

- `src/sim/brambles.js`: `makeBrambles` builds the static mazes for `world.brambles` (cells, links, wall segments,
  doors, heart, lairs; rocks and plants keep out). `newBrambles` / `stepBrambles` run the shadow spirits in
  `S.brambles`: asleep until an avatar steps inside, then patrol cell to cell. They see in a cone in front
  (`clearView`: hedges block it), feel anything right beside them, hear an avatar moving faster than a share of its top
  speed (through hedges), chase through the maze, search where they last saw or heard you, and never leave their
  thicket. A catch saps Glow, spills the pack and throws the avatar out at the nearest entrance (nearestDoor, throwOut). A white-brew hit from the Waiter
  dazzles a shadow (`stunShadow`). Hedges stop avatars (`hedgeWalls`, also in client prediction); the beetle walks
  round thickets (`patchFence`). Shadows use negative ids so they never clash with patrons.
- `src/art/brambles.js`: hedges (a dark skin wound with thorny vines and a crest line), a black floor, door arches,
  the heart, and `makeShadowSpirit` (a dark ink spirit on tendrils with an aura and a sight fan cut short by hedges,
  coloured by mood: violet patrol, amber search, pink chase). One batch per thicket, drawn only near the beetle.
- The chase cameras rise over the maze while your avatar is inside (`makeChaseCam({ overAt })`).

## The cafe's life: Growth, stages, rest

The game loop (plan doc, "The game loop: from larva to beetle"). A family's cafe starts as a larva and grows up over
many runs; the family's save keeps what lasts.

- `src/sim/growth.js` (feature `grow`): Growth from content patrons, ingredient brews, cleared waves and Beast finds
  fills toward the next molt; the family picks one evolution (`content/evolutions.js`) and the cafe molts once it
  stands still. `cafeStats` turns the life stage (`STAGES`) and evolutions into `S.cafe.stats`, which the core reads
  instead of balance.js (speed, sac, rack, pantry, hits, notice, locked stations, where sippers stand). Pebbles too.
- Life stages: a new family's save (`newSave`) is the larva (`STAGES.larva`, `start: true`): slow, a small sac, short
  shelves, no Launch or Automate (`stationLocked`; entering them gives a `locked` event). A game made without a save
  plays the full-grown beetle, so tests and tools see balance.js's numbers. The forest view swaps the body by the
  stage's `body` (`art/larva.js` or the Cozy beetle).
- `src/sim/progress.js`: the save (`{ v, stage, evo, pebbles, purses, runs, won, lost }`), folded back in after each molt and
  at the end of a run. Online it lives in the Room Durable Object's storage, solo in localStorage (`game/save-store.js`).
- `src/sim/purses.js` (feature `purses`): each player's own pebbles. At the end of a run `saveAfter` shares the run's
  pebbles (plus the pot, `save.pebbles`) evenly between the players in `S.players` (`runShare`, `shareOut`; watchers'
  kites get none) into `save.purses` by `whoOf(p)`; what doesn't divide waits in the pot. A town visit's first tick
  shares out the pot too, if it gives everyone there a pebble (`pebblesShared`, a save moment: an old save's family
  pebbles). `buy` spends from the buyer's purse. `who` is set by the room from the device TOKEN, hashed
  (`whoFromToken` in `worker/room-core.js`), so a purse follows the iPad and no TOKEN is in the state; without a TOKEN
  (solo, tests) a player is known by its id.
- `src/sim/rest.js` (feature `rest`): the Steer player beds the cafe down (`rest { on }`). It holds still and shut
  (the `hold` hook), spirits notice it less (the `notice` hook), and Glow comes back up to part of the sac; in a hollow
  (`balance.rest.hollows`, on the path) faster, all the way, and unseen. The stick wakes it. The client draws the
  hollows and a breathing glow (`game/features/rest.js`, `art/hollow.js`); the Rest button is at Steer.
- `src/sim/foragor.js` (feature `foragor`): with the Foragor evolution, a stone golem climbs out of the stopped cafe,
  walks to the nearest ripe plant within `balance.foragor.reach` that the family has scouted (the map's fog is lifted
  there; never on a perch top or in a thicket), picks it and brings it to the pantry, for a little Glow a trip. It
  hurries home when the cafe walks on. Drawn by `game/features/foragor.js` (`art/foragor.js`).
- `src/sim/ferry.js` (feature `ferry`): the Waiter's buddy (its floating mind eye) ferries what the Waiter picks to the
  pantry, once the family owns the Buddy basket from Auntie Loop's shop (`content/town.js`; Buddy wings: faster,
  Bigger basket: more a trip; an item's `needs` names the one it waits for). State `S.ferry.by[pid]` for a buddy on a
  trip; `devFerry` gives it to testers (the dev panel's Buddy ferry). Drawn by `game/features/ferry.js` through the Waiter art's
  `setFerry`.

## The town

Mushroom Hollow (Moss 2026-12-16: "a little rpg town with shops and npcs for the players to individually run around
in"). Between runs the family can go into town from the end card. The town is a game of its own phase:
`newGame(world, { phase: 'town', progress: save })`, made from the family's save like a run.

- `src/content/town.js` (`balance.town`): the layout (well, trees, pond, garden, houses, the gate where the cafe parks),
  the shops (keeper, items, levels with a price in pebbles and an `fx` on the cafe's numbers) and the townsfolk (a
  patron rig kind, where they stand or the route they walk, their lines).
- `src/sim/town.js` (feature `town`): `S.town` (the townsfolk's places, who they are talking to) and each player's
  `tw` (their spirit in town). Walking is the ordinary `stick` command: `stepPlayer` calls `stepWalker` in town, so
  online prediction works there as on the deck. Commands `talk`, `buy`, `board` run only in town (a feature command
  may list other phases it runs in: `phases: ['town']`). Everyone aboard gives `setOff`: the client (solo) or the room
  (online) starts the next run. A purchase is a save moment (`bought`), paid from the buyer's own purse: `saveAfter` keeps the purses and
  `save.town` (levels by item id); `cafeStats` adds every owned level's `fx` (`upgradeFx`), so a run started from
  that save has the bigger pack (`packSize`), shelf, pantry, sac or cheaper walk.
- `src/art/town.js`: the houses, stalls (goods out on the counter), square, well, lamps, trees, pond, garden, fence
  and gate, one batch for everything that never moves.
- `src/game/town-view.js`: its own scene and a fixed three-quarter camera that follows your spirit; players' spirits,
  townsfolk (patron rigs placed where the sim has them), the parked cafe in the family's life stage.
  `src/game/town-ui.js`: the board button (top left, where Leave sits elsewhere), pebbles, who is aboard, the action
  button (talk, shop, board), talk bubbles and the shop card. `main.js` draws the town instead of the forest and
  cabin while `S.phase === 'town'`.
- Online, `{ t: 'town' }` from the end card takes the room into town (`roomTown`); `setOff` starts the next run.

### Pets

Cosmetic pets (Moss 2026-12-20: "little cosmetic pet/familiars for pebbles"). They change no number in the game.

- `src/content/pets.js` (`balance.pets`): the pets (id, name, line, price, how it moves, colour) and how they keep up.
  `content/town.js` turns the list into the items of Tansy's pet burrow (`pet: true`, one level, empty `fx`), so buying
  one is the ordinary `buy` and the family's save keeps it in `save.town` like any upgrade. The shop's `pen` is a
  little paddock beside the stall (a solid circle in `townSpots`) where every pet waits.
- `src/sim/pets.js` (feature `pets`): each player's `p.pet` (or none) and the `pet` command (`{ type: 'pet', pet }`,
  null puts it away), which takes any pet the family owns, in every phase, even paused. Buying a pet also takes it
  along. The room keeps `pet` with look and name across runs and rejoins (`worker/room-core.js`).
- `src/art/pets.js`: the paper-look models (`makePet(id)` with `set({ speed, hurry, sit })`), `PET_K` their size beside a
  spirit, `MOVES` each kind's height and pace. `src/game/pets.js`: `makePetPack`, the follow logic every view shares
  (behind its owner on the go, beside them as the camera sees it when they stop, pops back if left far behind) and the
  device's remembered pick (`potion-cooks.pet`, sent on joining). Town (`town-view.js`, also the pen), the cabin
  (`deck-view.js`) and outside after the Waiter or Beast (`game/features/pets.js`) each run a pack.
  `src/game/pet-portraits.js` renders the shop card's pictures.

## Roads and towns

Two roads and three towns (Moss 2026-12-20: "Add in a second route map ... Add a new town at the end and the ability
to travel back and forth. Make the lobby into the first town"): the Lantern Glade (the practice lobby) --the Hollow
Road-- Mushroom Hollow --the Mistfen-- Dewmere. Every road runs both ways.

- `src/content/roads.js`: `ROUTES` (each road's route, from/to towns), `ROADS`, `routeFor(key)`. A road key is the
  road's id (`'mistfen'`) or id + `':back'`. The way back is `flipRoute(R)`: the valley rotated half round
  (x -> -x, z -> town.z + start.z - z), towns swapped, a fresh glade at the start, `terrain.flip` so the ground turns
  with it (`sim/terrain.js`).
- `src/content/towns.js` (`balance.towns`): every town by id; `src/content/dewmere.js` the new one (same shape as
  `content/town.js`). `src/content/places.js` `contentFor(key)`: CONTENT with that road's route and its end town as
  `balance.town`. A page or room holds one world, `makeWorld(contentFor(key))`; a town visit is played in the world of
  a road that ends there. Shops' `fx` from every town count everywhere (`allShops` in `sim/town.js`), but you can only
  buy in the town you are in.
- `src/sim/travel.js` (feature `travel`): `save.at` (the town the cafe is parked in: a win moves it to `route.to`,
  `sim/progress.js`), `whereNext(content, save, how, S)` -> `{ phase: 'lobby' | 'town' | 'play', key }`, the same for
  the room and a solo page, and the town's `road` command (the signpost: `S.travel.dest`). `S.route` names a run's
  road.
- Online, `worker/room-core.js` keeps a world per road (`worldFor(key)`) and swaps `this.world` in `start(phase, key)`.
  The client builds its world for one road too: when the room's `S.route` differs, `game/main.js` reloads the page
  onto that road (`game/travel.js`: a travel card, the road in sessionStorage). `?road=KEY` opens a solo run there.
- A route may carry `palette` (paper colours: `setPalette` in `art/paper.js`, read when shaders are built),
  `weather` (`game/features/weather.js`: rain in one LineSegments, mist in one InstancedMesh), `ambience` (sound beds),
  `home` (the houses of the town a run sets off from, drawn round the start), `reeds`/`lilies` (`game/features/fen.js`),
  `puddles` (`sim/puddles.js`: slow avatars unless the Wader boots) and `wisps` (`sim/wisps.js`: catch for Glow).

## The practice lobby

potioncooks.com/ (Moss 2026-12-17: a tutorial and practice lobby replaces the landing page). The lobby is an ordinary
run (phase `play`) with `S.lobby` set, made by `makeLobby(S, world)` right after `newGame`: the cafe parked in the
Lantern Glade in daylight, no route patrons, full Glow, no growth. Nothing in it is saved.

- `src/content/lobby.js` (`balance.lobby`): leash and roam, the friendly patron trickle, the start pad and wardrobe
  places, the count, the renew time, and the practice yard round the glade.
- `src/sim/yard.js`: the yard's plants, shrubs, hives and sky puffs, appended to `world.plants`, `world.caches` and
  `skyOf(world)` after everything else (so no index moves) and marked `yard: true`. They are in every world, but
  `yardOff(S, item)` makes them absent outside the lobby: nothing picks, hits, catches or draws them in a run.
- `src/sim/lobby.js` (feature `lobby`, order 31): keeps Glow full; trickles patrons in already craving and keeps them
  patient (never feral, never leaving); renews the yard; the start pad (every player who is not watching out as an
  avatar on it for `count` seconds gives `lobbyCount` then `lobbyGo`); the `practice` command (any bot, upgrade or the
  life stage); leash and roam hooks. `glade.js` lets the lobby's patrons in and lets them notice the cafe.
- Solo, `lobbyGo` starts a real run like `setOff`. Online, the client sends `{ t: 'lobby' }` on a page marked
  `data-lobby` (the Worker sets it on `/`), and the room starts with `start('lobby')`; `lobbyGo` makes the room start a
  run from the family's save. `/play/` pages never ask for the lobby.
- Client: `src/game/lobby.js` (the small logo drawn into a corner box, Learn, practice and tutorial buttons, the
  countdown, daylight through `setDaylight` in `art/paper.js` and the post shader's `day`, the wardrobe opening the
  spirit maker), `game/practice.js` (the switches card), `game/tutorial.js` + `content/tutorial.js` (lessons whose
  steps tick off from game events; progress in localStorage), `game/features/lobby.js` + `art/lobby.js` (the start pad
  and the wardrobe, and the lobby's toasts).

## Content

`src/content` is plain data: numbers, ids, colours, text. The sim takes content as an argument, so tests (and
later, game modes) can run with other numbers. `looks.js` says which art presets the game uses (the cafe is the
`cozy` beetle (art/cafe-beetle.js), patrons use the ink spirit defaults). Art presets themselves (`INK_PRESETS`, `FLAMEHEAD_PRESETS`,
`CAFE_OPTIONS`...) still live next to their builders in `src/art`; the viewer's Copy settings JSON pastes into
those or into `looks.js`.

`sounds.js` is the game's sound bank: a procedural sound recipe per sim event type. `music.js` holds the songs (town music). See [sound.md](sound.md).

## Online play

Server-authoritative: one `Room` Durable Object per cafe runs `src/sim` unchanged. Only for family in the same room
on separate iPads (Moss, 2026-12-15): no accounts, no codes to type.

```
iPad --(WebSocket /room/here/ws)--> Worker (worker/routes.js) --> Room Durable Object (worker/room.js)
                                                                    RoomCore (worker/room-core.js): sim at 30 Hz
iPad <-- { t: 's', S, ev } 10 times a second -------------------------------'
```

- **Which room**: `/play/` connects to `/room/here/ws`. The Worker names the room after a hash of the caller's
  public IP (an IPv6 address by its /64), so every device on one home Wi-Fi lands in the same cafe and nobody else
  does. The address itself is never stored. `?room=CODE` joins a named room instead (for tests, or family on
  different networks); `?solo` plays alone with the local sim, as the artifact and `npm run serve` always do.
- **Family invite** (Moss 2026-12-17: a joiner landed in a cafe by themselves): one Wi-Fi doesn't always show one public
  address (iCloud Private Relay gives each iPad its own; IPv4 vs IPv6). Each Room keeps a second key, 'joinKey', and
  tells players it with the watch link (`{ t: 'link', id, key, join }`). The Invite button (`src/game/invite.js`, top bar
  and title card) shares `/play/?join=ID.JOIN`, which connects to `/join/ID/ws?key=JOIN&me=TOKEN` as a player (wrong
  key: 4004, the client forgets it and connects to `/room/here` instead). A device keeps ID.JOIN in localStorage
  ('potion-cooks.family') once it has been in its 'here' cafe with another player, or came by invite; after that `/play/`
  connects by id. `?room=CODE`, `?solo` and watch links ignore it; `?watch` alone watches the remembered cafe.
  IPv6 /64s are taken from the expanded address (`v6Net`), so '::' written in different places is still one network.
- **Players**: up to 8 (`MAX_PLAYERS`; 5 until 2026-12-16). Each gets the lowest free id (`p1`...). Anyone can start a run from the
  title or end card, and it starts for everyone. When a player leaves, their station is simply left empty.
- **Messages** (JSON, listed at the top of `worker/room-core.js`): clients send batches of sim commands at most
  20 times a second, keeping only the latest stick/avatar value; the room stamps each command with the sender's
  id, so a client can't act for someone else. The room sends the whole state plus the events since the last send.
- **Client** (`src/game/net.js`, `main.js`): online, `send` queues commands for the room instead of the local
  tick, and each state from the room replaces `S`; drawing interpolates between the last two states. Views are
  unchanged. It reconnects on its own after a drop.
- **Coming back** (`?me=TOKEN` on the WebSocket URL): each tab makes a random token and keeps it in sessionStorage.
  An iPad that slept or changed Wi-Fi can reconnect before the room notices its old socket is dead; the token tells
  the room it is the same page, so the new socket takes over that spirit where it stands (station and all) and the
  old socket is closed with 4001 `replaced`. Before this the old spirit stayed behind as a copy with the player's
  name. A tab that gets 4001 while still open (a duplicated tab copied the token) makes a new
  token and joins as its own spirit. Pages ping every 5 s, and the room drops a tokened socket it hasn't heard from
  in 30 s (close 4002 `silent`), so a socket that died without closing doesn't keep its spirit, or the room, alive.
- **Back after a drop**: when a tokened player drops mid-run, the room keeps a copy of their player for 10 minutes of
  play (`AWAY_TICKS`, that run only). The same token gets the same id back, waits on the deck, and `hello` carries
  `back: { mode, kind }`; the client's card (`src/game/back-card.js`, behind the spirit maker) answers `{ t: 'back', spot }`.
  Spot restores the copy (a station someone took meanwhile leaves you beside it); ship from outside runs
  `sendHome` (src/sim/sim.js: as in through the hatch, so the pack unloads). A quick reconnect that took over a spirit
  at a station gets the same choice. The token is also kept in localStorage, so a closed tab can come back; a new
  tab sends `new=1` and only reclaims a dropped player, never a live one (close 4003 `in use`, then a token of its own).
- **Watchers** (`src/game/watch.js`, Moss 2026-12-16: a spectator mode for grandparents): `/play/?watch` connects with
  `?watch=1`, or from another network a watch link `/play/?watch=ID.KEY` connects to `/watch/ID/ws?key=KEY` (ID: the
  Room's Durable Object id; KEY: random, kept in its storage as 'watchKey'; wrong key closes 4004). The room keeps
  watchers apart from players (`RoomCore.watch`, up to `MAX_WATCHERS`): hello with `pid: null`, every state message
  (with `w`, the watcher count, for the players' eye button), and nothing they send but pings counts. Watchers fly a
  kite by default (`{ t: 'kite', on }`): the room adds a player `w1`... marked `watcher`, put straight into Kite mode
  (not through `enter`, so a larva's locks don't matter), taking only `WATCHER_COMMANDS` (avatar drift, look, name),
  raised again on a new run, removed when it lands or the watcher goes. Room counts (roomLine) skip `watcher` players. The client
  stands a stub `me` in for the spirit, hides the controls (`body.watching`), and lets watch.js move both cameras.
- **Cost**: the room ticks only while a player is connected (watchers alone don't keep it ticking); empty rooms stop
  and Cloudflare unloads them.
  A state message is about 15 KB (18 KB at most in a minute of play with 5 players), about 150 KB/s per iPad. Each
  player adds only about 0.1 KB, so 8 players cost each iPad about the same; the room sends 8 copies.

- **Your own spirit moves at once** (`src/game/predict.js`): the client keeps a copy of its own player and steps it
  with the sim's own `stepPlayer`/`applyMove` every tick. Each state carries `ack[pid] = { n, tick }` (the last
  message with movement the room applied, and its tick), so the client takes the room's copy of itself and replays
  only the ticks the room hasn't run yet. With steady lag the two agree exactly; jitter costs a correction smaller
  than one tick's walk (`test/worker/predict.test.js`). Deck walking, the launcher swivel and the Beast and Waiter
  outside are predicted; Waiter hits, stations and everything else stay with the room.
- **The shared pause** (`src/sim/pause.js`, `src/game/pause.js`): anyone sends `pause { on }` and the whole room
  stops. It is a sim feature with a `freeze` hook: while it is truthy, `tick` takes only movement input (so a stick
  let go is heard) and commands marked `frozen: true`, runs no steps and leaves `S.tick` and `S.time` alone. The room
  keeps sending state, so every iPad shows the veil; the predictor stands still and snaps to the room's copy.

- **The run outlives the room**: a deploy resets every active Room (Cloudflare defers it by up to 5 minutes, then the object
  restarts and its memory is gone). `RoomCore.snapshot()` copies the run out (state, who has which TOKEN, dropped players)
  every `RUN_SAVE_TICKS`, at each start, when the last player leaves, and with every save change; `worker/room.js` stores it
  under 'run', in the same write as 'save' when both change, so a run's pebbles are never banked and played again. A new Room calls `resume(run)`: refused when older than `RUN_KEEP_MS`, when `STATE_VERSION` or a
  feature's version differs, or when a second of trial ticks throws; a feature the copy lacks starts fresh. **So bump a
  feature's `version` when its state's shape changes**, or a run may come back in a shape the new rules don't expect. Players come
  back through the usual TOKEN and `back` card. The lobby and town visits are not kept (the save has all that matters).

Not done yet: sending smaller deltas instead of the whole state.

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
- Ink spirits adapt their detail in the game (`src/art/ink-lod.js`, numbers in `content/looks.js` `inkLod`). A
  spirit's own Detail and Frame rate are its full look; the game only lowers them: small on screen traces a coarser
  outline grid (about one cell per 2 px of height, stepped with a margin so it doesn't flicker); when outline tracing
  for all spirits takes longer than `budgetMs` a frame, everyone steps down a level (the family's own spirits, `lod:
  'hero'`, at most `heroFloor` levels) and steps back up after a few quiet seconds; and each spirit re-traces at its
  own moment so a crowd doesn't all trace on one frame. Chunky and colours are never touched. Off in the asset viewer
  and spirit maker; `?nolod` turns it off in the game, and `?perf` shows `ink ms, level, spirits, traced, reduced`.
- Dev mode (`src/game/dev.js`): open the game once with `?dev` (e.g. potioncooks.com/play/?dev) and the device stays
  in dev mode (localStorage `potionCooks.dev`) until the panel's "Dev mode off" (or `?dev=0`). The menu then has a
  dashed wrench that opens the dev panel (` on a keyboard). The panel is a registry: `CORE` in dev.js (the cafe as a
  whole: all bots, Glow, rack, pantry, Growth, next life stage, pebbles, reset to larva, skip ahead, send spirits home;
  and the page's tools: sim speed when playing alone, frame stats, the Zoom log, dev mode off) plus each client feature's `dev` list
  (`game/features/<f>.js`: bosses, waves, map, levels, ferry), grouped Cafe / Run / Spirits / Page. A control is an
  action (optionally `confirm`: two taps), a toggle or a cycle; `keep` ones are remembered on the device and sent again
  into every run that differs (so they work online too: the room takes dev commands from anyone). Sim side, each dev
  command lives with the rules it bends, named `dev*`, `frozen: true` (works while paused), answering `devDone { what }`
  for the tester's toast (`game/features/dev.js`). Forced stations never go into the family's save. Reset to larva
  (`devReset`) and Next life stage (`devStage`, sent as `metamorphosed`) do write the save, even from the practice
  lobby (`saveMoment(ev, lobby)`). Pebbles, town upgrades and regulars stay through a reset.
- Page zoom (`src/zoom-guard.js`, a plain script in every page's head, before the styles): iPad Safari ignores
  `user-scalable=no`, and its double-tap zoom on a `width=device-width` page is not governed by `touch-action`, so the
  guard cancels the touch events that would become a zoom (every touch on a `touch-action: none` control, a second
  finger, a second tap within 700 ms) and dispatches the click a cancelled tap lost. Only where `GestureEvent` exists
  (Safari); elsewhere it just keeps its log. The header comment has the WebKit reasoning. When the page is zoomed
  anyway it stands aside, sets `html.page-zoomed` (touch-action becomes `pinch-zoom`, so it can be pinched out), and
  saves the last touches in localStorage `potionCooks.zoomLog` (five at most). `window.__zoom.text()` prints them on any
  page; in the game `game/zoom-log.js` shows them in a card, from a menu button that appears once a zoom was saved and
  from the Dev panel's Zoom log. New pages need the same `<script src="./zoom-guard.js">` line (the build copies it).

## Artifacts

`artifacts.json` lists the published pages. `npm run build` writes `dist/prototype`, `dist/viewer`,
`dist/diorama` and `dist/sfx` (the sound generator), each with its page as `index.html` and only the modules it imports (folders kept). Publish a
folder to its artifact replacing the old files. The pages load three.js from jsdelivr, so they need no build
step and still open from `src/` with `npm run serve`.
