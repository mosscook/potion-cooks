# Cloud lab and the cloud layer

The dreamworld idea rests on a very good cloud material, so `src/clouds.html` tests nine ways
to draw fluffy, wispy clouds for characters, landscape and effects, and `src/art/clouds.js` holds the two it
recommends, ready to use: lean shells (the plush, furry look) and the soft cloud layer (the cheaper one). Nothing in the game uses it yet; the dream diorama (`src/dream.html`) has it on its Clouds switch.

## Files

| File | What |
| --- | --- |
| `src/art/cloud-kit.js` | shared by every technique: the tiling 3D noise texture, the `SKY` uniforms (moon, colours, look sliders, pushers, fog), the moonlit shading, the instanced ball vertex stage, ball shapes (`puffBall`, `cloudBank`, `cloudSea`, `wisp`) |
| `src/art/clouds.js` | **the recommended techniques**: `ShellClouds` (lean shell fluff: a solid ball first, five cut-out skins, skins dropped far away) and `CloudLayer` (frayed balls drawn into a small picture, blurred over the scene by depth), puff cards, pushers |
| `src/cloudlab/methods.js` | the other techniques, for comparison only: plain balls, frayed, soft rim, shell fluff, puff cards, ray-marched volume |
| `src/cloudlab/scene.js` | the test scenes: a cloud-folk patron on a bank with wisps and potion smoke; a cloud sea with a stand-in airship |
| `src/cloudlab/notes.js` | the write-up shown by the page's Notes button (recommendation, numbers, limits, sources) |
| `src/clouds.html` | the page: tabs, side by side, settings, overdraw view, benchmark, `window.__clouds` for tests |

A cloud is a list of balls, `[x, y, z, r, tint?, squash?]` or `{ x, y, z, r, tint?, squash? }`, in the cloud's own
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

## The page

`?m=spheres|fray|rim|shell|lean|puff|layer|fluff|volume`, `?scene=set|sea`, `?load=1..16`, `?lines=480|720|full`,
`?compare`, `?notes`, `?bare`, `?still`, `?t=3` (freeze time), `?p=uWisp:1,scale:0.5` (a technique's settings).
Benchmark times every technique at loads x1, x4 and x16 on the device and offers the numbers to copy.

Numbers in the notes come from headless Chromium (no graphics chip, so no frame rates): draw calls and triangles
from `__clouds.stats`, overdraw from `__clouds.measureFill()` (the overdraw view, where every cloud fragment adds
a little red with nothing hidden). `measureFill('tested')` counts the fragments that get past solid balls drawn
first, which is what lean shells really pay, and `measureFill(true)` those that reach shading. The page's benchmark on
a 120 Hz iOS device (cloud sea, 1048 x 720, loads x1 / x4 / x16): soft layer 120 / 120 / 120 frames a second, lean
shells 120 / 120 / 60, full shells 120 / 52 / 18. A real scene is about x1. An older, 60 Hz iPad has not been tried.

Tests: `test/browser/clouds.test.js`; the page is also in `pages.test.js` and `artifacts.json` (`clouds`).
