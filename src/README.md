# Spirit cafe source

How the code is split (full write-up in `docs/architecture.md`):

- `content/`: game data. Drinks, stations, bots, balance numbers, the route, beetle presets and which looks the game uses. Plain data only; change numbers here, not in code.
- `sim/`: the game rules. Fixed 30 Hz tick over a plain JSON-safe state, seeded random, commands in, events out. No three.js, no DOM, so a server can run it as is.
- `game/`: the prototype client. `main.js` (loop, input, cameras, render), `world-view.js`, `deck-view.js`, `nook-view.js` (draw from state) and `ui.js` (HUD, toasts); `waiter-out.js` (the Waiter outside: buttons, aim, camera), with `avatar-play.js` and `waiter-play.js` shared with the viewer.
- `art/`: every 3D model builder. `assets.js` (beetle, spirits, bots, deck, rocks, mushrooms, grass, log, lantern, projectile, shared helpers, post shader), `cafe-beetle.js` (the game's Cozy beetle), `cabin.js` (the cabin inside it), `batch.js` (merges static decor into a few draw calls), `golems.js` (the stone slab golem bots), `beast.js`, `waiter.js` (the Waiter avatar), `cafe.js`, `flamehead.js`, `flames.js`, `ink.js`, `flame-forms.js` (player base looks), `ink-edge.js` (their outline tracer). The notes below describe these.
- `index.html` (prototype), `viewer.html` (asset viewer: every model the game draws, grouped Spirits, Patrons, Avatars, Cafe, Bots, Towers, Forest, Brand, with the old cafe explorations folded away at the bottom; a find box, variants under the open asset, the list a sheet on phones; `test/browser/viewer.test.js` checks every `art/` module has a page), `diorama.html` (style tests): the three pages published as artifacts. `npm run build` writes each to `dist/<name>/` with only the files it imports; publish that folder.

Three.js 0.183.2 loads from jsdelivr through an importmap. To try locally: `npm run serve` and open http://127.0.0.1:8080/ (ES modules do not load from file://). Add `?perf` to the prototype's URL for an fps and draw-call readout.

## Variants and flame tips (2026-12-15)
- `makeBeetle(style)` takes a preset id from `BEETLE_STYLES` (sleek, chibi, bun, roller, knight). Every part is placed from the shell sizes, so a new preset is just numbers. Returns `sockets` (horn, back, flank, rear, head) for later accessories/enhancements.
- `makeSpiritMesh(color, scale, { style, flame })`: `style` from `SPIRIT_STYLES` (drop, mochi, bell, wisp, crown, pip); `flame` overrides `FLAME_DEFAULTS` (count, center, size, height, spread, falloff, jitter, lean, curl, flicker, speed, swirl, drips, seed). Call `m.tick(t, wild)` each frame; `m.setFlame({...})` changes it live. Slider ranges are in `FLAME_RANGES`.
- Viewer: ◀ ▶ (or arrow keys) cycle variants, "Line up all" shows them side by side, the Flame panel tunes a spirit and "Copy settings" puts its JSON on the clipboard. Links like `#spirit/mochi` or `#beetle/chibi` open a variant.

## Mobile cafe visual system (2026-12-15)
- `cafe.js` holds `makeCafe(cfg)`: base form (beetle, grub, pill, snail) × life stage (grub, nymph, adult, elder) × mode (walk, cafe, battle, camp, cocoon), plus launcher nozzle (squirt, lob, long, spray, swing) with spare mags, locomotion (native, legs, stilts, treads, runners), upgrades 0-3 (speed, shell, tank, stations), shell palette, and ecosystem critters (moss, moth, canary, kite, barricade, spittle). All options with names/descriptions are in `CAFE_OPTIONS`; defaults in `CAFE_DEFAULTS`. Call `cafe.update(t, dt, { walk })` each frame.
- Forms expose sockets (back, lamp, flank, rear, front, tanks, roof, ridge, rim) and hips; modules mount on sockets, so new upgrades or accessories just pick a socket.
- The viewer artifact needs `cafe.js` published next to `assets.js`. The game still uses `makeBeetle('sleek')`.

## Player spirit embers (2026-12-15)
- `makeEmber(opts)` in `assets.js` builds a player spirit. `opts` override `EMBER_DEFAULTS`: `body` (any `SPIRIT_STYLES` id), `pattern` (`EMBER_PATTERNS`: symmetrical, asymmetrical, wave, crown, bunched, custom), `count`, `height`, `seed`, `custom` (list of tips `{ x, z, h, w, lean, curl, turn }` in crown units, 1 = crown rim, +z = front), `move` (`EMBER_MOVES`: legs2, legs4, slither, hover), `size`, `color`, `crackle` (0..1: flicker, tip pops, halo flicker and sparks).
- Call `e.tick(t, dt, moving)` each frame (moving 0..1 blends idle into a walk cycle). `e.set({...})` changes tips, colour, size and crackle live; it returns false if `body` or `move` changed, which needs a new ember. `e.root` is the group to add; `e.sockets` has top, orb, base, back for accessories.
- Pattern tips go through the same tongue renderer as forest spirits: `flameTips` uses `emberLayout(p)` when `p.pattern` is set, so `makeSpiritMesh(color, s, { flame: { pattern: 'wave', ... } })` works too. Forest spirits without a pattern are unchanged.
- `EMBER_PRESETS` (sprout, foxfire, ripple, halo, bonfire, mote) are starting points. `emberCustomFrom(p)` turns any pattern into editable custom tips.
- Viewer: Spirits › Player ember. The Build panel has every option, a top-down custom tip editor (tap to add, drag to move, per-tip sliders, mirror), line-ups by preset, pattern or move, and Copy settings (JSON). Old `#player` links open it. The game still draws its own Pip avatar on the deck.

## Flame-head spirits (2026-12-15)
- `flamehead.js` holds `makeFlameHead(opts)`: one continuous flame mass is head and body (no separate orb or tips). A round-bottomed teardrop wrapped round a bending spine (tip lean + hook), with side licks pushed out of a patch of the same ring/up-stroke grid, so the surface stays one closed mesh. Inner core: `'orb'` (mind eye, the default since Moss asked for it back), `'flame'` (nested flame) or `'none'`; `coreColor` is white or black in the viewer (black is drawn solid with flame-coloured edges). Stick-figure line legs (2 or 4) with little bent feet, two-bone IK, walk cycle.
- All settings are in `FLAMEHEAD_DEFAULTS` (shape, licks L/R/back, core, wire: sides, rings, facet, twist, lines grid/rings/streaks/tris, legs, colour, coreColor, glow, flicker, speed). Slider ranges and groups in `FLAMEHEAD_RANGES`; `FLAMEHEAD_PRESETS` (teardrop, twin, hook, bonfire, candle, gem, swirl, badge, mindeye); `flameHeadPreset(id)` gives full settings.
- Call `f.tick(t, dt, moving 0..1)` each frame; `f.set({...})` changes anything live (rebuilds geometry in place). `f.root` is the group to add; `f.sockets` has top, face, back, left, right, base.
- Viewer: Spirits › Flame head, with a Build panel and Copy settings (JSON, only values that differ from defaults; colours as '#rrggbb', which makeFlameHead accepts). Publish `flamehead.js` next to `index.html`. Not used in the game yet.

## Flame lab: rendering techniques (2026-12-15)
- `flames.js` holds `makeFlameSpirit(opts)`: one flame mass (belly + curved main tongue + side licks as tapered capsules, smooth-blended into a single distance field) on stick-figure line legs with bent feet. The same shape is drawn by 8 techniques (`FLAME_TECHS`): `shell` (low-poly lathe shrink-wrapped onto the field), `blob` (surface nets on a coarse voxel grid), `slices` (contour rings / ribs / cage), `cards` (nested paper-cutout layers, face-camera or cross/star cards), `sprite` (one quad, 2D field in the fragment shader with bands, turbulence, pixelation), `march` (3D field raymarched in a box, toon bands, gloss, rim, core popping out the front), `points` (square pixel embers living inside the field), `ink` (outline only with line boil).
- Settings: shape keys in `FLAME_SHAPE_DEFAULTS`/`FLAME_SHAPE_RANGES` (height, width, taper, lean, hook, licks, lickSize, lickLow, lickOut, around, asym, goo, core, flicker, sway, speed, seed), look/legs in `FLAME_LOOK_DEFAULTS` (tech, color, heat, fps for stepped stop-motion, glow, eye = mind-eye orb, on by default; inner flame `core` is 0 by default since Moss prefers the orb, legs, legLen, stance, foot, knee), per-technique params in `opts.tp[tech]`. Shape presets in `FLAME_SHAPES` (drop, flick, twin, blaze, swoosh, ring, candle).
- Call `f.tick(t, dt, moving 0..1, camera)` each frame (camera lets flat techniques face it); `f.set({...})` changes anything live, including `tech`. The JS field and the GLSL field (`GL_FIELD`) are twins: change both together.
- Viewer: Spirits › Flame lab. ◀ ▶ switch technique, Line up all shows all eight with the same shape, Build panel has technique params, shape presets and sliders, legs, colour, frame rate, mind eye, Copy settings. Publish `flames.js` next to the viewer's `index.html`. Not used in the game yet. (Separate from `flamehead.js`, the 3D mesh flame-head thread.)

## Boiling-ink spirits and patron hordes (2026-12-15)
- Moss picked the Flame lab's Boiling ink. `ink.js` takes it further. `InkBody` is one spirit: physics (steering, jump arc, flame drag/stretch/squash springs, flare/startle/bow actions, pinch-off blobs) and its line list. Each animation step it projects the flames.js capsules onto the camera's view plane, so the 2D outline is the true silhouette from any angle at billboard cost.
- Extras on the outline: roil warp travelling up (`roil`, `roilFreq`, `roilSpeed`), licks that climb the flanks and fade (`climb`, `climbSpeed`), blobs that neck off tips and rise (`blobs`, `blobSize`, `blobRise`), overlap lines for front licks (`overlap`), belly contour rings (`rings`), shadow-side stroke (`shade`), onion-skin trails (`onion`), heat gradient, pixel snap, pen breaks, extra strokes. All in `INK_DEFAULTS` / `INK_RANGES`; `INK_DEFAULTS` = Moss's saved defaults (10:04 AM, red, squat, long legs, dark fill, big blobs); horde patrons start from them too (Look: Your defaults; Mixed shapes is the old random mix). Presets in `INK_PRESETS` (moss, lab = first Flame lab pick, roiling, solid, pixel, sketch, calm, frenzy).
- `makeInkSpirit(opts)`: each frame `e.drive(vx, vz)` then `e.tick(t, dt, camera)`; `e.jump()`, `e.act('flare'|'startle'|'bow')`, `e.set({...})`.
- `makeInkHorde({ count, frenzy, spread, look })`: every patron in one LineSegments (outlines + legs) and one Points (mind eyes). Calm patrons stroll and idle; frenzied ones dart, hop, flare and turn feral purple/red. Frenzy = share of instigators; spread passes it to neighbours. LOD drops outline detail as the crowd grows. `h.panic()`, `h.calm()`, `h.stats.ms`.
- Adaptive detail (`ink-lod.js`): in the game, far-off spirits trace coarser, busy frames lower everyone's Detail and Frame rate a level (the family's spirits less), and a crowd's re-traces are spread over frames. See docs/architecture.md (Tests and the iPad perf budget).
- Viewer: Spirits › Ink spirit (presets, Move chips Stand/Walk/Run/Dash, Jump/Flare/Startle/Bow, space = jump, Build panel) and Spirits › Patron horde (Patrons, Frenzy, Spread, Look, Panic wave, Calm all; stats show ms per frame). Publish `ink.js` and `flames.js` next to the viewer's `index.html`.

## Base looks and edge tracing for player spirits (2026-12-16)
- Moss: the player flame was "too erratic and the outputs too mushy/indistinct"; his Figma sketches ("spirit shapes") show eight clean silhouettes. Cause: the classic trace reads the outline back off a coarse grid every frame and then keeps every 4th point, so tips are chopped, joins melt and the corners land somewhere new each frame.
- `flame-forms.js`: a base look is plain data, a few parts in sketch units. Two kinds of part, both chains of circles: a **ball** and a **petal** (a circle drawn up to a sharp tip, with a bowed spine). `FLAME_FORMS` holds the eight sketches (drop, duo, tulip, crown, bun, puff, ears, cloud), three more from the same parts (horns, sprout, blaze) and ten added 2026-12-20 (wisp, dumpling, pigtails, ponytail, spiky, bunny, candle, stack, toadstool, fox; a pill's ends may take a z, so crossed pills make a cap round from every side). `genForm(s, T, F)` fills the same frame `genPrims` fills, so physics, hair cuts and sparks work on top. Sliders: height (tips), width, side, spread, lean, hook, taper.
- `ink-edge.js`: `traceEdges` outlines every part exactly (flank tangent lines, an arc round each end, a vertex on every tip), then joins parts with a hard union: outline against outline, keeping what lies outside every other part. Arc vertices sit on fixed angles, so a round belly keeps its facets. An edge grid keeps the join cheap.
- What moves, moves the circles before the outline is made: tips sway and pump, a ripple runs up each petal, `licks` are small teeth that climb the flanks. `crackle` pushes outline vertices outward in small teeth that slide up the upper edge (never the base, never hair, never sharp tips); the fill follows.
- `InkBody.shape` takes this path when `opts.form` is set (every player style: `content/spirit-style.js` appends `form`, `side`, `spread`, `crackle`); `opts.trace = 'edge'` traces a classic shape the same way. Patrons and all other ink spirits are unchanged. A style code without a form digit keeps colour, hair, legs and moves and takes the starter shape.
- Cost per trace (desktop Chromium): Drop 0.08 ms, Crown 0.15, Blaze 0.24, against 0.16 for the classic trace; long hair on top costs up to about 0.5 ms. `ink-lod.js` still lowers Detail for far spirits (fewer arc and spine segments).
- Viewer: Spirits › Base looks. Tests: `test/sim/flame-looks.test.js`.

## Prototype uses ink spirits and the bun beetle (2026-12-15)
- The prototype's spirits come from `art/ink.js` (which imports `art/flames.js`); `npm run build` gathers the files.
- Patrons and the player are `makeInkSpirit` with `INK_DEFAULTS` (Moss's defaults); a patron's outline colour is the drink it wants, feral ones switch to purple with `INK_WILD` settings. The game moves spirits itself and feeds each frame's velocity to `e.drive()`, resetting `body.pos` so the holder group stays the source of truth (`inkSpirit` / `inkStep` in index.html).
- The cafe is `makeBeetle('bun')`; impatient spirits stand on the shell at `SHELL_TOP`.

## Prototype additions (2026-12-15, later)
- **Launchor** (4th bot, pink, Automate row 4 / key 4): lobs drinks at craving and feral spirits 6 to 28 away, ferals first, leads moving targets, keeps one of a drink back if someone at the window wants it. `launchDrink(i, p, bot)` is shared with the player's `fire()`.
- **Brew nook**: Brew mode renders its own scene (`nook`, `nookCam`) as the main view, with the outside in the inset. One game per drink, all scoring 0 to 3 good actions into `[1,2,2,3]` drinks: Ember = Stir (tap as the ladle passes the glowing rim arc), Dew = Pour (hold to tip the leaf, release between the rings), Moss = Pick (tap rim bulbs while ripe; Space picks the oldest). Jars on the shelf are tappable to start a batch. Brewor shows up at the pot while it brews. Test hooks: `brewTap`, `brewHold(on)`, `pickSpore(k)`.
- **Camp**: after 2.5 s still, the beetle hunkers (legs spread, stakes, two lanterns flanking the window gap, a faint green dome). Patrons crave from 75 instead of 50, drain need at half speed, lose patience at 0.4x and sip half as much; feral hits cost 2 instead of 5. Driving breaks camp. Navigator makes camp when 3+ are queued or 4+ craving nearby (or now and then), holds 8 to 24 s.
- **Rack** is 18 (was 6): three shelves of six on the deck, HUD rack is a 9x2 grid. Brewor tops up when the rack is under 8.
- **Cafe mode replaces "camp"** (Moss corrected it): same benefits, but the dressing is an awning over the window, string lights between two lantern posts, an Open sign and three stools (`openCafe`, `cafeVisuals`, `S.open`, `S.openK`). Working the Counter halts the beetle and opens the cafe after 0.3 s. Navigator's stop logic is `navOpenStep`.
- **Counter view** is from inside: the camera sits behind the window with the beetle hidden, and `winRig` draws the inside wall, frame and sill at a fixed distance in front of it. The queue fans out sideways in front of the window.
- **Looming lens**: outside camera is low and close with fov 62 (steer), 58 (launch, counter), 60 (title). Patron spirits are half size (`INK_SCALE` 0.75). Beetle speeds are 3 (steer) and 2 (Navigator). Launch view has its own heading `S.launchYaw`, swivelled with A/D.

## Diorama for style tests (2026-12-15)
- `diorama.html` is a standalone diorama, published as the "Spirit cafe diorama" artifact (its `index.html`) with `assets.js`, `cafe.js`, `ink.js` and `flames.js`. It does not change the game.
- Scene: a square earth-cut slab (land built in its own units, `world.scale = K = 0.72`, so the cafe and spirits read larger). The cafe is `makeCafe` parked in serving mode (`cafeMode` switch: Serving or Camp). There are 11 patrons in line along `QPATH`, each with a drink icon, 8 frenzied lurkers at `LURK` in grass screens, and 4 player spirits with accessories (leaf cap, acorn hat, flower crown, lantern pack) and a foot ring. Everybody idles: `drive(0, 0)`.
- Styles: a registry (`styleTree`) records every fill mesh, edge line and halo once. `applyStyle()` swaps fills between black, lit flat (Lambert, flat shading), toon and off, and it recolours lines in place (own, moon or ink). A post shader adds resolution, tilt-shift, bloom, depth outline, posterize with Bayer dither, palette ramps (moon, 4-shade, lantern), grain, vignette and fog. There are 9 presets in `PRESETS`, and `#presetId` opens one. Copy settings gives JSON for the style and world keys.
- "Spirits drawn as" rebuilds every spirit as boiling ink or as any Flame lab technique.
- **Avatar minimap**: out as an avatar (`exit`) the inset draws the Map station's chart (`mapView.scene`) from `mapView.localCam`, centred on you and turned to the camera's heading (`aimLocal`); the fog of visitation opens round you (`LOOKS.outside.minimap.see`). `#cafePin` sits just inside its rim pointing to the beetle while the beetle is off it.
- **Counter mini view**: in Counter mode the inset renders the world from `mapCam`, an angled top-down camera behind the beetle looking over the queue (beetle shown from outside for that render only).

## Cozy beetle, cabin and the Exit hatch (Moss, 2026-12-15)
- **Cozy beetle** (`art/cafe-beetle.js`, preset `cozy` in `content/beetles.js`, picked in `content/looks.js`): chibi, squat dome on a flat pronotum, an ellipsoid head (no eyes), single-line legs that sit low and tuck under the body while the cafe is open (clear of the counter window). `makeCafeBody(id)` builds Cozy or any older `makeBeetle` preset.
  - Head: a player working **Steer** becomes the head (`seats.pilot`; the shell fades with `setPilot(k)`).
  - Launcher: swivel base `launcher.base` (yaw) and nozzle `launcher.nozzle` (pitch) are separate; `aim(yaw, pitch)` follows the aim point or the launch view heading. A player working **Launch** appears in the seat on top (`seats.gunner`). The ammo bulb takes the loaded drink's colour.
  - Abdomen: the energy sac behind the wing covers. `setEnergy(glow, max)`: its size follows capacity (sqrt of max / 150), it swells and brightens with how full it is, and blinks pink when low.
  - Cafe trim: counter bay with ledge, flower box, awning, cup sign; portholes; chimney with smoke rings; crystal antenna lantern; radio dish; glow conduits; fairy lights; the exit hatch with a ramp (opens while someone is out). Ecosystem: moss tufts, lichen, mushrooms, a fern, a snail on the sac, moths at the lantern, a spider on a thread.
  - The sim's numbers for it (shell top, launcher origin) are `BEETLE_STYLES.cozy.sim`; keep them in step with `cozyGeometry()`.
- **Cabin** (`art/cabin.js`): ellipse 7 x 10 plus a round abdomen alcove at the back. Steer cockpit in the head dome (viewport, console, compass, map table, cushion); Launch column with ladder, hopper, periscope; Counter with serving window, register, cups, menu board; Brew corner with stove, cauldron, jars, drying herbs and the 18-bottle rack; Automate bot dock with charging bays and a workbench; Exit hatch with the Beast suit on its stand; the **Glow tank** in the alcove fills and drains with the real meter (label shows Glow / max). Plus rug, ribs, hammock, potted mushrooms, bookshelf, moss patch, a sleeping pill bug, string lights. Static parts are batched, so the whole cabin is a few draw calls.
- **Bots as stone golems** (`art/golems.js`, Moss 2026-12-15): rough low-poly stones stacked into bodies, a glowing rune in the job's colour, no eyes. Navigator is a tall menhir with a compass disc and a floating lantern stone; Servor is squat with a tabletop slab and a tray of cups; Brewor is a boulder with a glowing belly, moss and a ladle arm that stirs; Launchor is low and braced with a stacked-stone throwing arm and a sling cup that flings when it lobs. `makeGolem(job)`; call `g.userData.act(t, working, throwU)` each frame.
- **No feet on any leg** (Moss 2026-12-15): legs end where they meet the ground, with no toe, claw, foot blob or foot slab. Ink and flame spirits stop at the ankle, the Beast's Z legs stop at the paw, the Cozy beetle lost its claws, the older beetle presets lost the tarsus (the tibia reaches the ground), embers lost their foot blobs and golems stand on single slabs. The `foot` setting is gone from the viewer sliders (old settings JSON with `foot` still loads; it is ignored).
- **Steer on desktop** (Moss 2026-12-15): WASD or arrows drive the beetle, the mouse looks around freely (yaw and pitch, orbiting a point over the head). Moving the cursor over the view turns it; a click locks the pointer for unlimited turning and Esc frees it (that Esc doesn't also leave the station). The right swivel stick still turns the view on touch.
- Walking the deck, the deck camera now drifts after your spirit (closer, so details read); station views frame their station.
- **Exit station** (`exit`, any number of players): you step out of the hatch as the Beast (`p.av`, stepped in the sim with `stepAvatar`, 2 substeps a tick), slide off rocks and stay within `balance.avatar.leash` of the cafe and inside the valley (`route.bounds`). Left stick runs relative to the chase camera, the swivel stick looks, Jump (or Space) leaps. Pick Beast or Waiter on the Exit pad (its two icons replace Enter); you keep that avatar until you are back in. Leave brings you back in, but only near the hatch (`balance.avatar.returnReach`; dimmed while you are away). A halo on the ground marks the hatch spot while anyone is out (`game/features/hatch.js`), and Leave lights up while you stand in it. Command: `{ type: 'avatar', x, z, jump }` (world-space wish).

## Controls and UI (Moss, 2026-12-16)
No instructions on screen, and icon buttons everywhere (`game/icons.js`, line icons in the world's style); words only where an icon can't say it (aria-labels carry the names). Layout on iPad landscape:
- **Top left:** Leave (in every station and outside), kept far from the action buttons; dimmed outside until your avatar is back by the hatch. Then the top bar: Glow bar + rack dots, the route track (beetle marker to Mushroom Hollow), Pause and the menu button. Below it one row of status pills (the Beast's pack, the pantry, waves, trinkets; the lobby's Learn / practice / tutorial), all 44 px tall, and the alert chips (icon + count: rush, at the window, sipping Glow, craving, feral, nobody steering). Mini view top right, no label.
- **The menu** (`game/menu.js`, Moss 2026-12-19: "clutter and inconsistent"): what isn't needed every moment sits under the top bar's menu button: the Growth bar and the Level pill (each opens its card), Sound, Invite and the watch link (online), and the dev panel's wrench (?dev). Growth comes out into the HUD row by itself while an evolution can be picked or the molt runs, Level while you have points to spend. A dot on the menu button shows when someone is watching. A pick inside, a tap elsewhere or Esc puts it away.
- **Left thumb:** the move stick (floats under the thumb), or the drinks with their counts (Counter serves, Brew brews a batch, the badge is the Glow cost), or at Launch the Fire button with the four loads on an arc around it.
- **Right thumb:** the look stick, which floats too: a touch anywhere on the right half of an outside view starts it there, and a quick tap there still taps the view (lock a spirit, lob a drink). Its ring also rests at a home spot that can be dragged. The right corner holds the main action: Enter on the deck (the icon of the station you stand at; hidden off the pads), Jump for the Beast, the brewing game's button (stir, hold to pour) with its three tries above it. The Waiter's buttons arc round the corner: Mace in it, Jump, Roll, Bow around it, Lock above, Bomb out past Roll; the second Bow sits on the left for a left-handed archer.
- **Launch:** looking is aiming. The reticle sits where the middle of the view meets the ground, so the look stick swivels the launcher (turn) and sets the range (tilt; tilted past the horizon = full range). It snaps to a spirit that wants a drink within 3.2 of it. A dotted arc in the loaded drink's colour runs from the nozzle. Fire (hold to keep throwing), Space, or a tap on the view throws.
- **Automate:** one stone-slab toggle per bot, showing the station it works.
- **Map:** the chart fills the view. Drag it along the route; a tap on visited ground sets the next marker, a tap on a marker takes it away. When the chart has been dragged, a centre button in the right corner brings it back to the beetle. **Steer:** the next marker stands in the forest as a gold beacon; while it is out of view, a gold pointer on the screen's edge turns toward it.
- **Game controller** (`game/gamepad.js`): any standard-layout pad (Xbox, PlayStation, Switch Pro, MFi on iPad). Its sticks stand in for the touch sticks while no thumb is on them (the touch rings fade until the next touch), and its buttons press the game's own keys, per place (`padBindings`): A is the main action (Enter on the deck), B leaves, the d-pad picks drinks, LB/RB pick the avatar on the Exit pad, Start opens the evolution card; the Waiter and the Bird get their own buttons. On the spirit maker, title, end and evolution cards the d-pad moves a gold focus ring and A presses (the first press only shows the ring; Start plays). The guide's Controls article shows the table from `PAD_GUIDE`.
- **Title / end:** the name and a big play button; online, a flame for each of the cafe's eight places lights up for the spirits in it. A keyboard button (only on devices with a mouse) shows the keys. The end card is icons and numbers.

## Potion Cooks logo and the landing's Play button (Moss, 2026-12-16)
- `art/logo.js` `makeLogo({ layout })`: a 3D wireframe emblem (a spirit popping out of a potion flask, its white mind eye showing, a wooden spoon crossed behind; the drink drifts through Ember, Dew and Moss) and the title in chunky low-poly capitals (octagon curves, black fills, amber POTION, mint COOKS). Layouts: `row` (landing), `stack` (portrait), `emblem`, `title`. Letters pop in one by one, then bob; the logo sways so its depth shows.
- Landing (`diorama.html?landing`, potioncooks.com/): the logo is drawn in its own scene into a see-through target the size of the main one and laid over the frame by the post shader, so it keeps the pixel look but skips the tilt-shift blur and vignette. Row layout in landscape, stacked when the screen is taller than wide. A Play icon button under it links to `/play/`. The plain diorama shows neither.
- Viewer: Brand › Logo, one variant per layout, Sway toggle and Replay intro.
- Diorama (and so the landing) uses the game's latest models (Moss, 2026-12-16): the line and the lurkers are patron types (`makePatron`, lurkers feral, an Old Hollow at the back; Patrons knob switches back to plain spirits), the Cozy beetle has its crew (pilot and gunner spirits, Servor at the counter), a Beast with its cargo pack and a Waiter stand by the line, the player spirits use spirit-maker styles (hair cuts, moves), and ripe forage plants grow in patches.

## Spirit maker and hair cuts (2026-12-16)
- `art/hair.js`: hair cuts for ink spirits (`HAIR_STYLES`: none, ponytail, pigtails, buns, topknot, mohawk, spikes, bob, long, puff, braid, quiff, swoop, curl). Each cut is a few chains of tapered capsules added to the flame frame after `genPrims` (`addHair`), so they join the body's distance field and the boiling-ink outline wraps body and hair as one silhouette from any angle. Strands bend toward gravity (`hairDroop`: 0 floats up like flame, 1 hangs), stream behind a run and lag jumps (the ink body's drag spring), and flicker at the tips. Other keys: `hairSize`, `hairLen`, `hairSide` (part side / moves the tail round), `hairSwing`, `hairColor` (-1 = the flame's colour; else the outline is tinted where it runs round hair). In `INK_DEFAULTS` with `hair: 'none'`, so patrons are unchanged.
- `content/spirit-style.js`: a player's look as plain data (`STYLE_FIELDS`, `STYLE_DEFAULT`) and its short style code (`encodeStyle` / `decodeStyle`, "PC1-…", one base-36 digit per field, colours five). Anything pasted is clamped (`cleanStyle`); JSON settings paste too. Only append fields to `STYLE_FIELDS` so old codes keep loading.
- `game/spirit-maker.js`: `openSpiritMaker({ parent, code, name, onClose })`, the customiser: a name box, tabs Hair, Flame, Colour, Moves, Save (the Spark tab was removed on Moss's ask; its style fields stay in the code); picture tiles drawn on your own spirit, a few sliders each, Surprise me, Undo, Hop/Flare/Bow/Strut. Save shows the code with Copy, a paste box (Wear it) and a wardrobe of kept looks. `game/spirit-store.js` keeps the look in localStorage (`potion-cooks.spirit`), shared by `spirit.html` and the game on the same site.
- `spirit.html` (artifact "Spirit maker", potioncooks.com/spirit) opens it full page. The game (/play and the prototype) opens on it: its **Play** button goes straight into the cafe with no title card (online, into the family's run if one is going). The end card has a spirit button too. The game sends your code with the `look` command (any time, also on the title card); `S.players[pid].look` holds it, so in a room everyone sees everyone's own spirit (deck, brew nook, beetle riders, Beast and Waiter heads). Rooms keep looks into the next run.
- Moves (`move` in the style, `InkBody.legs` in `art/ink.js`): legs, quad (four legs), spider, pogo, slither (a cobra: neck reared up from the ground, tail along it), wheel, tentacles; or no legs (float).
- Names: `name` command (`cleanName`: plain text, 12 characters), `S.players[pid].name`, kept on the device (`potion-cooks.name`) and across room runs. Other players' names float over their spirits (HTML tags over the main view, `nameSpots` in the deck and world views).
- Flame drag (Moss 2026-12-16: calmer): `drag` 1.1 (was 2), the stream-back is capped and better damped, and pinch-off blobs slip back at 40% of the spirit's speed with shorter lives.

## Foraging: ingredients, the cargo pack and the pantry (Moss, 2026-12-16)
First step of the Loop design (plan doc, Loop design tab). Data in `content/ingredients.js` (8 ingredients: habitat,
ripe window, regrow, trait, drink) and `balance.forage`; rules in `sim/forage.js`; art in `art/plants.js` and
`art/cargo-pack.js`.
- 47 plants grow along the route by habitat (sand edges and warm rocks, creek banks and wet hollows, against boulders,
  open clearings, the log bridge and border roots), placed from their own seed so the decor is unchanged.
- A night clock (`forage.night`, 420 s from dusk to the small hours) opens and closes each ingredient's ripe window.
  Moonpetals only open while their own moonbeam rests on them. A picked plant grows back after `regrow` seconds.
- Outside as the Beast, a Harvest button (wearing the ingredient's icon) shows next to a ripe plant; E does the same.
  The pack holds 4 and each full slot slows the Beast 6%. It empties onto the pantry (24) at the hatch or on Leave.
- Brewing a drink with its matching ingredient on the shelf (Emberberry, Dewdrop, Mossbulb) makes one extra drink;
  Brew's drink buttons wear that ingredient's badge. Brewor does the same. Simple drinks still brew without one.
- The Waiter forages too (Moss, 2026-12-16; `balance.forage.avatars`): same Harvest button (on top of its button arc,
  above the right Bow), same E key, same pack, slowdown and unloading. What it carries hangs in a sling under its
  tank, one little bundle per item (art/waiter.js `setPack`). Swapping avatars outside keeps the pack.
- More forage and a bigger map (Moss 2026-12-19): Firecress (creek, brews Ember), Fiddlehead (habitat `fern`: the
  fern beds in `route.ferns`, brews Moss), Dozy poppy (clearings, late night, brews Dew), Bramblenut (habitat
  `bramble`: deep maze cells, never a door, the heart or a lair). New ingredients go at the end of the list (packs and
  the pantry hold indices). The valley floor is wider (`route.floor` 28, was 24; `halfWidth` 35) and the Fernwood
  (z ~390 to 490: fern beds, a fifth maze, a hollow, a Beast-only climb and bluff) runs before the town (z 492, route
  535). The first valley's rocks keep their exact draws (`route.rocks.spread`); `rocks.more` adds the new ground's.
  The client hides terrain, grass, fern and plant strips past the fog (`farCull` in world-view.js).
- Not yet: harvest mini games, thieves, recipes and traits (the next PRs in the build order).

## The Waiter's energy: shrubs, hives, cracked stones and bombs (Moss, 2026-12-16)
Rules in `sim/caches.js` (placement + state) and `sim/waiter.js` (bombs); numbers in `balance.caches` and
`AVATARS.waiter.bomb`; art in `art/caches.js`; viewer Forest › Waiter energy.
- Applicator orbs are twice as big: the mace orb (`WAITER_DEFAULTS.orb` 0.17) and the white brew tips on the arrows.
  Mace reach grew a little with the head (1.05, slam 1.25).
- **Bomb** (button past Roll, B key, gamepad Y in the viewer): press to lift a big white brew bottle overhead, hold to
  throw farther (2 to 9 over 0.9 s), let go to lob it along an arc that shows while held (landing ring = splash).
  Locked on, it lands on that spirit. It bursts on the first thing it touches: 2 white hits on every spirit within
  1.6, and it is the only thing that breaks a cracked stone. Costs 0.3 of the tank. A roll drops it for free.
- 18 **glowing shrubs** beside the path: a mace whack (or a bomb) pays out 40% of the time, then it needs 25 s.
- 9 **nectar hives** hang 2.1 up from bent stalks: an arrow (or a bomb, or a mace on a jump) brings one down; a new
  one grows in 90 s.
- 8 **cracked stones**: plugs of rubble with glowing seams in the face of big boulders and border walls. The mace
  clanks off; a bomb breaks one open for good.
- Energy goes two ways: Glow for the cafe (shrub 3, hive 8, crack 18) and brew into the Waiter's tank (0.15, 0.35,
  0.5). Motes stream from the cache into the tank. Caches are hit spheres like spirits but never lockable.

## High places only the Beast can reach (Moss, 2026-12-16)
- `route.perches` lists stumps and crags with flat tops (sim/perches.js, art/perches.js). The ground is still the
  terrain; a top only counts as floor once you are up at it, so from below it is a wall like a rock. The beetle walks
  round them; avatars can stand on them.
- Low steps anyone can hop onto. Beast-only tops rise at least 2.5 over everything around them: higher than the
  Waiter's double jump (2.25). The Beast gets up by **scrambling**: in the air, facing a wall whose top is within
  `scramble.reach` (2) of its feet, it claws up and over the lip. That is 3.0 from a standing jump, 3.8 from a run.
- Four climbs on the first route: the old stump (one scramble), crag steps past the creek, a stair of stumps to a
  crag, and the bluff by the sand (needs a running leap). Beast-only walls carry claw scratches facing the path.
- Thornrose (rare) grows on the top of each Beast-only climb (`habitat: 'high'`). Plants up on a perch are picked
  from up there only (nearestPlant checks height).

## Tower swarms, the Bird and the Glow ledger (Moss, 2026-12-16; the Bird 2026-12-23)
Design in the plan doc's Loop design tab ("Tower defense", "Tower swarms", "Energy economy").
- **The Bird** (`avatars.overseer`: its id is older than its name; sim/bird.js, art/bird.js, game/bird-out.js,
  game/bird-ui.js): the third avatar at the Exit, an owl the spirit rides as the head of. One way of flying: the wish
  is a direction in the air ({ x, y, z }), forward on the stick being where the view looks. Twirl (a dash with a
  cooldown, sent as a press count like the Beast's pounce), Perch (on the cafe's perch post, art/perch-post.js; its
  place is `avatars.overseer.perch.at`, which must match the post's `sockets.perch`), and a contextual claw.
- **Its wings** (art/bird.js): one clock runs both. Each wing is four big panels; every joint out from the shoulder
  follows the one before it a little later, the downstroke is longer and pressed, the wing folds coming up, cruising
  mixes glides with short bouts of beats, and hovering swings the body up and treads slowly while the head stays level.
  The streamer is a verlet rope pulled by the tail. Everyone else's Bird is the `lite` model: fewer triangles, rebuilt
  20 times a second.
- **Potions** (`balance.sleepy`, sim/sleepy.js): bottles keep the Bird's speed; `dropAim` says where one would land (the
  bombsight ring draws it); wider from higher up; a bullseye hits and gives the bottle back; a streak widens the splash.
- **Towers** (`balance.towers`, sim/towers.js, art/towers.js): Kettle, Net, Beacon and Scout, one of each a player, no
  Glow. A tower's level is its player's rank in that stat (content/levels.js, `kind: 'tower'`); the first rank of the
  first one is free (`towerToken`). `S.towers` holds what is out, `S.seeds` what is mending. Undropped they fly round
  the Bird as winged seeds (`makeSeeds`). A net's captives carry `s.net`; a wave counts as cleared when everyone left
  is netted. Ferals chew a tower nearer than the cafe; a potion mends it.
- **The claw** (`balance.claw`, sim/claw.js): `clawTarget` picks what is under the Bird: its own tower, a spotted trap,
  or, with the Carry stat, a player on foot (`av.lift` on them, `av.carry` on the Bird).
- **Sky treasures** (`balance.sky`, sim/sky.js, art/sky.js, game/features/sky.js): seed-borne treasures drifting
  6.4 to 8.4 over the route, placed from the route seed. Only the Bird catches them, flying within `pick` of one:
  a dandelion puff (Glow), a maple seed (pebbles) or a bottle of brew (its potions filled up). All back each run.
- **Swarm waves** (`balance.waves`, sim/waves.js): they replace rush hour. 8 waves per map; the first after 90 s, then
  every 75 to 90 s. A 12 s warning names the side (ahead, left, right, behind) and a pillar of light stands where it
  gathers. Wave n spends `b0 x growth^(n-1)` on spirits by kind cost; later waves unlock tougher kinds and arrive
  hungrier. Cleared (every one content or gone): a bounty `6 + 3n` plus a savings bonus (5% of the Glow held, up to
  8). Not cleared within 95 s: it passes, no bounty. The HUD shows one dot per wave.
- **Glow ledger**: every Glow change goes through `addGlow(S, v, why)` and is tallied in `S.ledger` (tips, walk,
  bots, brew, shots, losses, bounty, savings). The tally goes out with each cleared wave and the
  game shows it as a small card of icons and numbers.
- Tuning: test/sim/waves.test.js plays one map with a scripted Bird (test/sim/seats.js `birdSeat`): nobody out loses by
  wave 3, a Kettle that never grows takes losses in the late waves, a Bird that trains its towers clears the first seven.
- Not yet: drinks other than white in kettles, per-map wave settings once there are more maps.

## The Map station: scouting fog and navigation markers (Moss, 2026-12-16)
- A new station, **Map** (`map`, any number of players), at a round plan table on the rug in the middle of the cabin.
  Its view is a chart of the route (`game/map-view.js`): height contours, rocks, the creek and log bridge, the sand,
  the high places (a pale outer ring = Beast-only), ingredient plants as diamonds in their colour, and the town.
  The route runs left to right, town at the right end, to fit a landscape iPad. No tilt-shift blur on the chart.
- **Fog of visitation** (`sim/map.js`): the chart is fog except where the cafe has been. The beetle uncovers 9 around
  itself as it walks; a **Beast** out of the hatch uncovers 16 around itself (its scouting circle shows on the chart).
  The Waiter does not scout. The town's sign shows through the fog. The fog is a grid of 3-unit cells kept in the
  state as one number per row (`S.map.seen`), so every player in a family cafe sees the same map.
- **Markers:** tap visited ground to set the next one (up to 6, numbered, a dotted line runs from the beetle through
  them in order); tap a marker to take it away; a tap in the fog sets nothing ("Still in the fog"). Commands `mark`
  `{ x, z }` and `unmark` `{ i }`.
- **One at a time for the steerer** (`game/nav-marker.js`): only the first marker shows outside, as a tall gold beacon
  with a ring on the ground. When the beetle walks into the ring (`balance.map.reach`, 6) it is reached, it goes,
  and the next one rises. The planner sees it in the mini view too. Gold pins on the cabin's plan table count the
  markers still out.
- Numbers in `balance.map`. Not yet: the Navigator bot following markers, markers saved between runs, zooming the chart.
