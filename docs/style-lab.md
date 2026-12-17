# Style lab

`src/styles.html` is a page for choosing a graphic direction. It shows one small sample of the game (the adult
beetle cafe, the player spirit, the Beast, a Servor golem, the four potions, four patrons, five forage plants and a
patch of forest floor) in three looks, with every rendering effect on a switch and live draw-call numbers. The game
does not use any of it yet.

| File | What it holds |
| --- | --- |
| `src/art/clay.js` (re-exported by `src/stylelab/clay.js`) | `Clay`: bakes balls, lathes, tubes and slabs into one vertex-coloured geometry per model (one draw call, no textures) |
| `src/stylelab/models.js` | The sample models and `buildScene(form)`: the pieces to draw, plus where shadows, halos and light pools go |
| `src/stylelab/looks.js` | `STYLES` (Toybox, Papercut, Night glass): each one's form, colours, surface shader and effect list; `makeLook` builds its materials |
| `src/stylelab/notes.js` | The write-up behind the Notes button |

How a look stays cheap:

- A model's colour, glow, gloss and sway are vertex attributes, so a whole character or all the scenery is one mesh.
- There are no lights or shadow maps. Shading comes from a fixed moon direction, and up to eight "light pools"
  (position, radius, colour) are passed to the surface shader as uniforms.
- Outlines are the same geometry drawn again with back faces, pushed out along a welded normal (`aHull`).
- Shadows, halos and fireflies are one draw call each.
- The scene is drawn into a small render target; one final pass does tilt-shift, paper or grain and scales it up.

URL options: `?style=toybox|papercut|glass`, `?focus=cafe|spirit|beast|bot|potions|patrons|forage`, `?compare`
(all three side by side), `?fold` (effects list closed), `?bare` (no interface, for screenshots).

To add a style, add an entry to `STYLES` with a fragment shader; to add a model, write a builder in `models.js` and
place it in `buildScene`. Tests: `test/browser/styles.test.js`.

## What came of it

Papercut (without outlines or hatching, a gentler boil, halos and the rolling world on) was picked for the game.
See [The paper look](paper-look.md) for how the game draws it.
