# Potion Cooks

Tiny forest night spirits run a walking beetle cafe. A 3D browser game for iPad, drawn as glowing low-poly
wireframe on black with a tilt-shift miniature look.

- **Play locally**: `npm install`, then `npm run serve` and open http://127.0.0.1:8080/ (prototype),
  `/viewer.html` (asset viewer) or `/diorama.html` (style diorama). Add `?perf` to see fps and draw calls.
- **Test**: `npm test` (game rules, fast) and `npm run test:browser` (pages in headless Chromium; needs Playwright).
- **Publish the artifacts**: `npm run build`, then publish each `dist/<name>/` folder.
- **Cloudflare**: `wrangler.jsonc` serves `src/` from the `potion-cooks` Worker on potioncooks.com. Workers Builds deploys `main` on every push and builds a preview for each pull request. `worker/index.js` routes the site:
  - `/` is the diorama in landing mode: no panels, the Moss 01 look, slow orbit. Locally: `diorama.html?landing`.
  - `/play/` is the game (`src/index.html`); `/play` redirects there.
  - Every other path is a plain file from `src/`, e.g. `/diorama` (with its style panels) and `/viewer`.

How it fits together, and how multiplayer will plug in: [docs/architecture.md](docs/architecture.md).
Model and look notes: [src/README.md](src/README.md).
