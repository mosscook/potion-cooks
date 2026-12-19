# Dream diorama (style test)

`src/dream.html` is a style test for a dreamworld Potion Cooks (Moss, 2026-12-19): dream elf potion wizards
soothe cloud folk, the avatars of sleeping dreamers, from a magical airship cafe. Chibi plastic low-poly toys,
surreal, cute, moonlit. It is deliberately not built on the game's current paper look; it shares only the Clay
model kit (`src/art/clay.js`). The game does not use any of it yet.

## What is in it

| File | What |
| --- | --- |
| `src/dream.html` | the page: camera (drag, pinch, wheel, focus chips that follow a toy), switches, the last pass, `window.__dream` for tests |
| `src/dream/look.js` | the toy shader (wrapped moonlight, sky/cloud-bounce fill, crisp vinyl highlight, lilac rim, 8 lantern light pools), the cloud shader, glow halos, the sky, sky moods (`SKIES`), tilt-shift + vignette |
| `src/dream/models.js` | the sky island, teacup airship cafe (striped blimp, moth-wing fins, counter under an awning, bottle chimney), dream elf, cloud folk patron with a dream bubble showing the potion it needs, potion table, Kettlebot; the cloud ground and its displacement; the airship's sailing loop |
| `src/dream/clouds.js` | every cloud as a list of puffs, drawn by a swappable method |

## Clouds: where a better cloud plugs in

Everything cloudy (the patron's body, tree canopies, the cloud ground, far banks, steam, the bot's thruster puffs)
is a list of puffs `{ x, y, z, r, squash?, tint? }` passed to `makeCloud(puffs, opts)`. How they are drawn is a
method in `METHODS` in `clouds.js`: `(puffs, opts) => Object3D`, with optional `obj.update(t)` each frame and
`obj.userData.refresh()` to re-read moved puffs. Add a method there and it appears on the page's Clouds switch
(`?clouds=<id>` too); every cloud is rebuilt with it. The default is `fuzzy`, the cloud lab's lean shells
(`ShellClouds` in `src/art/clouds.js`): each ball drawn again a little bigger with tufts cut out of each skin, five
skins on the toys and trees, four on the cloud ground, two on the far backdrop. The others: `spheres` (the first
placeholder: one instanced draw call per cloud, balls that breathe along their normals, wrapped light, bounce-tinted
bellies, silver lining), `faceted`, and `soft` and `fluffy` (frayed balls blurred over the scene; fluffy adds puff
cards to the heaps). Those two draw into a cloud layer first; `drawCloudLayer()` in the page's frame loop serves all
three lab methods, and `cloudLayer.quad` is in the scene. See `docs/cloud-lab.md`.

## Cloud ground and the airship

The island sits in a ground layer of about 500 puffs. Each frame the airship's hull (three circles along its
length) shoves puffs out of its way and heaps them up a little; a damped spring brings each back to where it
rests, so the ship leaves a wake that ripples as it fills in. The airship sails a loop behind the island through
its dock (Sailing / Moored, `?sail=0`); moored, its saucer still sits in the cloud.

## Numbers

About 46 draw calls and 340k triangles with the fuzzy clouds (34 and 170k with plain spheres); most of them are the
cloud ground. The scene is drawn into a picture
about 900 lines tall (`?lines=` to try others) with 4x MSAA, then finished full size.

URL options: `?sky=moonlit|dusk|deep`, `?clouds=spheres|faceted|soft|fluffy|fuzzy`, `?facets`, `?sail=0`, `?focus=airship|elf|patron|potions|bot|sea`, `?bare`.

Tests: `test/browser/dream.test.js`; the page is also in `pages.test.js` and `artifacts.json` (`dream`).
