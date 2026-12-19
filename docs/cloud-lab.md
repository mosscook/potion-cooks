# Cloud lab and the cloud layer

The dreamworld idea rests on a very good cloud material, so `src/clouds.html` tests ten ways
to draw fluffy, wispy clouds for characters, landscape and effects, and `src/art/clouds.js` holds the two it
recommends, ready to use: lean shells (the plush, furry look) and the soft cloud layer (the cheaper one). Nothing in the game uses it yet; the dream diorama (`src/dream.html`) has it on its Clouds switch. The lab's third scene, Cloud floor, tries the ground layer as one low-poly sheet (`src/art/cloud-floor.js`) under a deep sky (`src/art/dream-sky.js`).

## Files

| File | What |
| --- | --- |
| `src/art/cloud-kit.js` | shared by every technique: the tiling 3D noise texture, the `SKY` uniforms (moon, colours, look sliders, pushers, fog), the moonlit shading, the instanced ball vertex stage, ball shapes (`puffBall`, `cloudBank`, `cloudSea`, `wisp`) |
| `src/art/clouds.js` | **the recommended techniques**: `ShellClouds` (lean shell fluff: a solid ball first, five cut-out skins, skins dropped far away) and `CloudLayer` (frayed balls drawn into a small picture, blurred over the scene by depth), puff cards, pushers |
| `src/art/cloud-floor.js` | `CloudFloor`: the ground as one faceted sheet shaped in the vertex shader (mounds, rolling swells, gaps, swirls, stirs), the puff list for its open parts, the faceted look (`GLSL_FACET`, `facetMaterial`) and far cloud towers (`cloudTower`, `cloudRing`) |
| `src/art/dream-sky.js` | `dreamSky()`: a full-screen sky drawn behind everything (gradient, nebulae, star river, moon, ringed giant) and one draw of stars |
| `src/cloudlab/methods.js` | the other techniques, for comparison only: plain balls, faceted, frayed, soft rim, shell fluff, puff cards, ray-marched volume |
| `src/cloudlab/scene.js` | the test scenes: a cloud-folk patron on a bank with wisps and potion smoke; a cloud sea with a stand-in airship; the cloud floor (`FLOOR` holds its settings) |
| `src/cloudlab/notes.js` | the write-up shown by the page's Notes button (recommendation, numbers, limits, sources) |
| `src/clouds.html` | the page: tabs, side by side, settings, overdraw view, benchmark, `window.__clouds` for tests |

A cloud is a list of balls, `[x, y, z, r, tint?, squash?, slot?]` or `{ x, y, z, r, tint?, squash?, slot? }`, in the cloud's own
space. One cloud object is one instanced draw call (two with puff cards) however many balls it has.

## Using the cloud layer

```js
import { CloudLayer, puffBall } from './art/clouds.js';
const clouds = new CloudLayer();              // one for the scene; options: scale, blur, halo, grow, bias, direct ...
scene.add(clouds.quad);                       // lays the blurred layer over the solid things
const c = clouds.cloud(puffBall(1), { tint: 0xffd3e6, puffs: true });   // an Object3D
scene.add(c);                                 // c.setBlobs(list) reshapes it
// each frame, before the scene's own render (pass the picture's size if it is drawn into a render target):
clouds.update(seconds); clouds.render(renderer, scene, camera, width, height);
clouds.push(0, x, y, z, radius, 1);           // clouds part round this point (0..5; strength 0 = off)
```

Clouds live on three.js layer 2, so the main camera does not draw them; `render()` draws only them into the layer.
The quad is a see-through object with `renderOrder -1` that writes depth, so three.js draws it after the solid
things and before other see-through ones. `new CloudLayer({ direct: true })` skips the layer and draws the same
frayed balls straight into the scene (dotted outlines, cheapest). Colours and light are the `SKY` uniforms; the
diorama copies its sky mood into them each frame (`drawCloudLayer` in `src/dream/clouds.js`).

## Using lean shells

```js
import { ShellClouds, puffBall } from './art/clouds.js';
const fuzz = new ShellClouds();               // options: skins 5, fluff 0.3, tuft 0.38, taper 0.8, coarse, skinPx 2
scene.add(fuzz.cloud(puffBall(1), { tint: 0xffd3e6 }));   // an Object3D with setBlobs(list); two draw calls
// each frame: the picture's height in pixels lets far clouds drop the skins that would sit within skinPx of each other
fuzz.update(seconds, pictureHeight);
```

No layer and no quad: the clouds are ordinary solid objects in the scene. The solid ball must be drawn before the
skins (the skins have `renderOrder 1`), because that is what hides buried skins for free. In the diorama this is the
Clouds switch's **Fuzzy** (`?clouds=fuzzy`).

## The cloud floor

```js
import { CloudFloor } from './art/cloud-floor.js';
import { dreamSky } from './art/dream-sky.js';
const floor = new CloudFloor();               // options: radius 170, cell 1.4, even 46, y, amp, bump, swell, gap, gapSize, sink, crumble, edge, dim, irid, moon, shadow, leak, underY
scene.add(floor.mesh, floor.under, dreamSky());
const places = floor.sites(46, 46), list = [];             // where puffs may come up
const puffs = fuzz.cloud(places.map(() => [0, -50, 0, 0]), { flat: true });   // any technique: it is just a ball list
scene.add(puffs);
// each frame, after SKY.uTime is set:
floor.stir(0, x, z, 4.4, 1);                  // stir 0..9: the floor opens within the radius, by the strength
floor.swirl(0, x, z, 15, 3.6);                // swirl 0..2: twists the gaps into spiral arms
floor.cast(0, x, y, z, 2);                    // shadow caster 0..5: a ball overhead
puffs.setBlobs(floor.puffs(places, list));    // the puffs that are up now
```

The sheet is a jittered grid of loose triangles (about 21k: even 1.4 cells out to 46, then each ring 9% deeper,
out to 170). Its vertex shader works out everything from the noise texture: mound height (`heightAt`), where it is
open (`gapAt`, `stirAt`), and a per-facet shadow by looking twice along the moon's bearing. Each corner carries its
triangle's middle (`aCentre`), so a whole facet agrees on being open and is thrown out before any pixel work, and the
edge stays angular. The flat colour of a facet comes from screen-space derivatives of the world position.

`floor.gapAt(x, z)`, `stirAt` and `open` are the same field on the CPU (`noiseSample` reads the noise texture's own
data, filtered and tiled like the shader does), which is how `puffs()` knows where to raise puffs with no read-back.
The slow gap pattern is asked afresh for a sixth of the places each call; stirs for all of them. `gapRaw(x, z)` is
how far past a hole's edge the pattern is (below 0 the sheet is whole), which grades the change from sheet to puffs.

From sheet to puffs by degrees: within about 0.17 of `gapRaw` before an edge the sheet eases down and breaks into
lumps (`lumpsAt`, the `edge` option) and the light from below reaches in; a facet past the edge sinks twice as deep
and only then shrinks to its middle, under the puffs. `puffs()` raises big flat buns (squash 0.6, 1.45 times the
place's size) through the edge and smaller round ones (0.85 times) deep in the open, which turn and bob more.

Nothing may step, or the puffs twitch. Three rules keep them smooth:

- A puff list changes length all the time, so each ball carries its place as a seventh entry (`slot`). `blobMesh`
  and `puffMesh` take a ball's seed and cards from its slot, not from where it sits in the list this frame.
- `puffs()` eases a puff up and down over about 0.3 s and adds to its turning each call (`ph += dt * rate`). It
  never works a phase out as clock times a speed that changes. The first call, or a jump in the clock, snaps.
  Call it once a frame per list of places.
- Stirs and pushers slide. A trail is the points where the hull was 0.55, 1.1 ... seconds ago, each with a fixed
  strength and size (the lab works them out from the ship's path; a game would keep the hull's last few seconds
  and read them back). A point that appears at full strength, or changes size in one step, shakes everything round
  it. The cloud sea's wake had that fault and now follows the same rule.

Light: `SKY.uUnder` (strength, the height where it is full, the height where it is gone, how fast its colour
wanders) and `uUnderA/B/C` are the light from below. `cloudFog()` adds it to every technique by height, so puffs of
any kind are warmed from underneath; it is off (0) by default, so nothing else changes. The faceted look
(`facetShade`) is dim from above (`uDim`), puts pearly moonlight (`uIrid`, `uMoonK`) only on facets that face the
moon, and lights bellies from below. Scenes that share `SKY` must each set the moon, haze and under-light they
want every frame (`mood()` in `cloudlab/scene.js`).

Colours written as hex at module load are converted from sRGB if `THREE.ColorManagement` is still on at that
moment (the pages switch it off later), so the colours added here use `setRGB`, which is taken as written.

A travelling game map would lay the sheet as tiles fixed in the world (this one is fixed round the origin, so it
cannot follow a camera without its facets swimming). Not done here.

## The page

`?m=spheres|facet|fray|rim|shell|lean|puff|layer|fluff|volume`, `?scene=set|sea|floor`, `?load=1..16`, `?lines=480|720|full`,
`?compare`, `?notes`, `?bare`, `?still`, `?t=3` (freeze time), `?p=uWisp:1,scale:0.5` (a technique's settings; in the floor scene also `uGap`, `uAmp`, `uSwell`, `uDim`, `uIrid`, `under`, `puffs:0`, `far:0`).
Benchmark times every technique at loads x1, x4 and x16 on the device and offers the numbers to copy.

Numbers in the notes come from headless Chromium (no graphics chip, so no frame rates): draw calls and triangles
from `__clouds.stats`, overdraw from `__clouds.measureFill()` (the overdraw view, where every cloud fragment adds
a little red with nothing hidden). `measureFill('tested')` counts the fragments that get past solid balls drawn
first, which is what lean shells really pay, and `measureFill(true)` those that reach shading. The page's benchmark on
a 120 Hz iOS device (cloud sea, 1048 x 720, loads x1 / x4 / x16): soft layer 120 / 120 / 120 frames a second, lean
shells 120 / 120 / 60, full shells 120 / 52 / 18. A real scene is about x1. An older, 60 Hz iPad has not been tried. The cloud floor on the same device (its load grows the area about 7 times at x16, not 16): faceted 120 / 120 / 119, plain balls 120 / 120 / 116, soft layer 119 / 120 / 94, lean shells 120 / 120 / 85, full shells 119 / 63 / 34, puff cards 120 / 104 / 51.

Tests: `test/browser/clouds.test.js`; the page is also in `pages.test.js` and `artifacts.json` (`clouds`).
