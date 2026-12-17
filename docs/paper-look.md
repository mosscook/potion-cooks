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

## Not converted yet

The Beast has a paper hide over its back and ribs (its legs and tail stay sticks). Other line rigs still draw as lines
on the paper world: the Waiter, bot limbs, the cargo pack, ferns,
twigs, perches and most station props in the cabin. The landing diorama keeps the wire look. The detailed style lab
models (`src/stylelab/models.js`) are not in the game yet.
