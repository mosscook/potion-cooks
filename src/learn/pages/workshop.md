---
summary: The pages for looking at models, tuning the look, making sounds and spirits, outside the game itself.
status: reference
code: src/viewer.html, src/diorama.html, src/sfx.html, src/spirit.html, artifacts.json
updated: 2026-12-17
---
## Pages beside the game

The repository has a few pages besides the game. They are on the site and are also published as Claude artifacts.

| Page | Address | What it's for |
| --- | --- | --- |
| **Asset viewer** | [/viewer](/viewer) | Every model in the game, one at a time: the beetles, spirits, patrons, avatars, bots, plants, towers, the logo. Variants, line-ups, live sliders and **Copy settings** |
| **Diorama** | [/diorama](/diorama) | A little slab of forest with the cafe, a line of patrons and players, for testing the look. Style presets and every post-effect knob |
| **Sound generator** | [/sfx.html](/sfx.html) | Roll, tweak and assign the game's sound effects |
| **Spirit maker** | [/spirit](/spirit) | Design your spirit without starting the game |

The old landing page, the diorama in landing mode (no panels, a slow orbit, the logo), is still at [/diorama?landing](/diorama?landing). [potioncooks.com](/) itself is now the game's [practice lobby](practice-lobby).

## Copy settings

The viewer and diorama have a **Copy settings** button that puts a look's settings on the clipboard as JSON. Paste it back into a conversation to ask for that look in the game: the game's choices of preset live in `src/content/looks.js`.

## Handy addresses

- `?perf` on the game: frames per second and draw calls.
- `?solo` on the game: play alone.
- `#spirit/mochi`, `#beetle/chibi`, `#patron/hollow` on the viewer: open that model.

## Artifacts

`npm run build` writes each page to `dist/<name>/` with only the files it needs, ready to publish as an artifact. `artifacts.json` lists them.
