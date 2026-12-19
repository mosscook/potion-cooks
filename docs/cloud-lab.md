# Cloud lab and the cloud layer

Moss, 2026-12-19: the dreamworld idea "rests upon a very cool cloud material", so `src/clouds.html` tests eight ways
to draw fluffy, wispy clouds for characters, landscape and effects, and `src/art/clouds.js` is the one it recommends,
ready to use. Nothing in the game uses it yet; the dream diorama (`src/dream.html`) has it on its Clouds switch.

## Files

| File | What |
| --- | --- |
| `src/art/cloud-kit.js` | shared by every technique: the tiling 3D noise texture, the `SKY` uniforms (moon, colours, look sliders, pushers, fog), the moonlit shading, the instanced ball vertex stage, ball shapes (`puffBall`, `cloudBank`, `cloudSea`, `wisp`) |
| `src/art/clouds.js` | **the recommended technique**: `CloudLayer` (frayed balls drawn into a small picture, blurred over the scene by depth), puff cards, pushers |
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

## The page

`?m=spheres|fray|rim|shell|puff|layer|fluff|volume`, `?scene=set|sea`, `?load=1..16`, `?lines=480|720|full`,
`?compare`, `?notes`, `?bare`, `?still`, `?t=3` (freeze time), `?p=uWisp:1,scale:0.5` (a technique's settings).
Benchmark times every technique at loads x1, x4 and x16 on the device and offers the numbers to copy.

Numbers in the notes come from headless Chromium (no graphics chip, so no frame rates): draw calls and triangles
from `__clouds.stats`, overdraw from `__clouds.measureFill()` (the overdraw view, where every cloud fragment adds
8/255 red with nothing hidden). Frame rates on an iPad have not been measured yet.

Tests: `test/browser/clouds.test.js`; the page is also in `pages.test.js` and `artifacts.json` (`clouds`).
