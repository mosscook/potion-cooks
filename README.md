# Potion Cooks

Tiny forest night spirits run a walking beetle cafe. A 3D browser game for iPad, drawn as glowing low-poly
wireframe on black with a tilt-shift miniature look.

- **Play locally**: `npm install`, then `npm run serve` and open http://127.0.0.1:8080/ (prototype),
  `/viewer.html` (asset viewer) or `/diorama.html` (style diorama). Add `?perf` to see fps and draw calls.
- **Test**: `npm test` (game rules, fast) and `npm run test:browser` (pages in headless Chromium; needs Playwright).
- **Publish the artifacts**: `npm run build`, then publish each `dist/<name>/` folder.
- **Cloudflare**: `wrangler.jsonc` serves `src/` as a static site from the `potion-cooks` Worker. Workers Builds deploys `main` on every push and builds a preview for each pull request.

How it fits together, and how multiplayer will plug in: [docs/architecture.md](docs/architecture.md).
Model and look notes: [src/README.md](src/README.md).
