# The paper look

The game draws in the Papercut style picked in the [style lab](style-lab.md): everything is a cut of coloured paper
with flat inks and one shadow tone, no wire lines round solid parts, a night-blue haze in the distance, edges that
boil a little, and a rolling world. The old black wireframe look is one switch away while the overhaul is under way.

| | |
|---|---|
| Paper (the default) | `potioncooks.com/play` |
| Old wire look, to compare | add `?look=ink` |
| Force paper on a page that opts out | add `?look=paper` |
| A page that opts out as a whole | `<html data-look="ink">` (the landing diorama, which has its own look presets) |

## How it works

The look is switched in the shared drawing helpers, so a model's builder does not change:

| Helper | Wire look | Paper look |
|---|---|---|
| `wire(geo, line, fill)` in `art/assets.js` | dark fill mesh + edge lines | one flat-shaded mesh in the part's colour. The line object is still made, empty and on a layer no camera draws, and shares its colour with the paper, so code that recolours `userData.lines` still recolours the part |
| `makeBatch()` in `art/batch.js` | fills + edge lines + glass | fills in the part's colour, no edge lines. `B.line` and `B.edges` stay drawn lines |
| `makeBottle()` | glowing glass, liquid inside, edge lines | solid bottle in the drink's colour, trims stay lines |
| Ink spirits (`art/ink.js`) | traced outline, optional dark fill | always filled with the flame's own colour, the outline is its lighter edge |
| Floor, grass (`world-view.js`, `makeGrass`) | grid lines, line blades | moss, sand and wet sheets, solid tapered blades |
| Final pass (`postMat`) | grain, heavy vignette | edge boil (1.4 px, 6 times a second), paper fibre, soft vignette |

A part's paper colour is its fill when the fill is a real colour, else its line colour (the wire look kept fills near
black and put the hue in the lines), else the dark paper `PAPER.dark`. That is `paperHex(line, fill)` in
`art/paper.js`.

Shading needs no normals: the fragment shader takes the surface slope from screen-space derivatives, so each facet is
one flat tone, lit or in the single shade colour. No lights, shadow maps or textures.

## Numbers that live in data

`content/looks.js`, under `outside.paper`:

- `height`: the 3D picture is drawn at most this many pixels tall (480; the wire look uses 560).
- `fog`: haze distances per view. They reach farther than the wire look's, because flat paper is cheap to draw far away.
- `bend`: the rolling world per view, how fast far ground sinks away. It is 0 in every view where you tap the ground
  (Launch, Counter, the Overseer), so a tap lands where it points. World-to-screen projections (`Vector3.project`)
  apply the same bend, so markers, lock-on rings and name tags stay on their targets.

Colours of the look itself (haze, shade tone, sun direction) are `PAPER` in `art/paper.js`.

## Writing a model for both looks

- Use `wire()` or a batch for solid parts and give them a real colour, as a fill or as the line colour.
- A fill that only hid what was behind it (near black) becomes dark navy paper. If the part should read as a colour,
  give it one.
- Raw `MeshBasicMaterial` and `LineSegments` are not switched. For a surface use `paperMat({ color })` when
  `PAPER.on`. It has `.color` and `.opacity` like a basic material.
- A custom vertex shader should end with `mv.y -= uBend * mv.z * mv.z;` before projecting (declare
  `uniform float uBend;`), or it will not roll with the world.

## Paper models

The models follow the style lab's approach: solid, faceted, painted a shade darker at the foot than at the top, no
textures, no lights.

| File | What it gives you |
| --- | --- |
| `src/art/clay.js` | `Clay` (moved here from the style lab, which re-exports it): pile balls, lathes, tubes, slabs and flat leaves into ONE vertex-coloured geometry |
| `src/art/claymesh.js` | `clay(c => { ... })` builds a model that keeps its shape and returns its mesh; `ClayBuf` is for models that are re-cut as they move (spirit flames, the Beast, patron suits); `PAL` is the paper palette |
| `src/art/batch.js` | `B.clay(c => { ... }, t)` adds a clay part to a batch, so all the plants on the route are one draw |
| `src/art/halos.js` | Tissue halos: `halo()` returns a small object, and every halo of a scene is drawn in one instanced draw (two with the over-everything layer) |
| `src/art/strips.js` | Every line object with a plain line material is drawn as flat paper strips with a real width (`line.userData.stripW`), never thinner than about a pixel. Line rigs need no changes |
| `src/art/clay-spirit.js` | The spirits: `InkBody.solid()` gives the flame as 3D capsules, drawn as one faceted mesh with stick legs and a halo |

What is built this way:

- **Spirits** (players, patrons, townsfolk, shadow spirits): a solid flame with a plain black spot for an eye on the
  front of the body. There is no white orb any more. Shadow spirits keep a dim ember eye, because a black spot does
  not show on their dark bodies.
- **Patron suits and bosses**: shells, wings, bark and the lantern hive are surfaces; legs are sticks.
- **The Beast**: one clay body re-cut from its bones each frame, compact and chibi: a round trunk that hangs below
  the back line and swallows the upper legs, short sturdy legs in dark socks, a pale collar with two ears tipped in
  the spirit's colour, and a brush tail ending in a tuft of white brew (the tuft is what swells into the tail
  swing's ball). Its **cargo pack** is a clay saddle (blanket, girth strap, flank baskets, bedroll) that sits on
  `anim.saddle`, a point on the back the Beast updates each frame, so it rides the spine.
- **Forage plants and their fruit, rocks, mushrooms, the log bridge, town lanterns**: clay.
- **The cafe beetle** (Moss 2026-12-18: "chunky stone and wood and plant"): hewn stone wing covers roofed in four rows
  of scalloped stone slats a side, a belt of wooden planks round the rim, a stone collar bound with wooden straps, a
  stone head holding a glass-domed pilot's pod, a leaf awning over a stone-arched window, a fieldstone chimney and a
  garden on top (moss, grass, mushrooms, a sapling, a stone bloom on a stalk). The launcher is a hewn millstone in a
  wooden ring and its nozzle a chunky stone blossom trumpet (`blossomTrumpet()` in cafe-beetle.js). The young stage
  (art/larva.js) is the same beetle smaller, rounder and plain (`ornate: 0`, `turret: 0`). Bots: stone golems with
  strip limbs.
- **Everything else**: parts made with `wire()` or a batch are painted from below, and their line work is strips.

Rules for new models: branch on `PAPER.on` and keep the wire look working (the landing diorama uses it). A glowing
part gets a `halo()`. Give a model its own material (`clay(fn, { own: true })`) only if code recolours or fades it;
the shared one must never be faded.

## Not converted yet

These still use their wire-look shapes, drawn as painted parts and paper strips instead of new clay models: the
Waiter and its gear, the Overseer balloon, the Kite, towers, sky treasures, hollows, bramble
hedges, perches, caches, the glade, the town's stalls, the cabin interior and the cocoon. The logo
and the Waiter's floating mind eye keep their white orb. The landing diorama keeps the wire look.
