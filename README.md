# Potion Cooks

Tiny forest night spirits run a walking beetle cafe. A 3D browser game for iPad, drawn as glowing low-poly
wireframe on black with a tilt-shift miniature look.

- **Play locally**: `npm install`, then `npm run serve` and open http://127.0.0.1:8080/ (prototype),
  `/viewer.html` (asset viewer) or `/diorama.html` (style diorama). Add `?perf` to see fps and draw calls.
  Add `?dev` for tester toggles in the HUD (today: force the Automate station open, even on a larva).
- **Play online locally**: `npm run dev` (wrangler dev, the real Worker and room server) and open
  http://127.0.0.1:8787/play/ in two windows: they join the same cafe.
- **Test**: `npm test` (game rules and the room server, fast), `npm run test:browser` (pages in headless Chromium;
  needs Playwright) and `npm run test:online` (two game pages sharing a cafe through `wrangler dev`).
  `npm run perf` runs just the sim and render perf budgets. One browser test file: `node --test test/browser/map.test.js`.
  CI runs the browser files in two halves side by side, and cancels a pull request's older run when you push again.
- **Publish the artifacts**: `npm run build`, then publish each `dist/<name>/` folder.
- **Site icons**: `npm run icons` renders the favicon, home-screen and web app icons as pixel art traced from the
  logo emblem (`scripts/make-icons.mjs`, needs Playwright) into `src/`; `src/site.webmanifest` lists them. Re-run it when the emblem changes.
- **Cloudflare**: `wrangler.jsonc` serves `src/` from the `potion-cooks` Worker on potioncooks.com. Workers Builds deploys `main` on every push and builds a preview for each pull request. Each preview has its own Room Durable Object namespace, so `.github/workflows/previews.yml` deletes a preview when its pull request closes (and sweeps daily with `scripts/prune-previews.mjs`); it needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. `worker/routes.js` routes the site:
  - `/` is the game's practice lobby (the game page marked `data-lobby`: a daytime practice run in the glade, online for
    the home Wi-Fi; a run starts from the start pad). Locally: `index.html?lobby`. The old landing diorama is `diorama.html?landing`.
  - `/play/` is the game (`src/index.html`); `/play` redirects there. It plays online: every iPad on the same Wi-Fi
    that opens it joins the same cafe, up to 5 players. `?solo` plays alone, `?room=CODE` joins a named room.
  - `/room/here/ws` and `/room/CODE/ws` are the game's WebSocket into a room (the `Room` Durable Object).
  - `/learn/` is the guidebook (`src/learn/`): Markdown articles in `src/learn/pages/`, one page that renders them, and
    `/learn/<article>` addresses served by the Worker. How to edit it: its "Editing this guide" article.
  - Every other path is a plain file from `src/`, e.g. `/diorama` (with its style panels) and `/viewer`.

How it fits together, including online play: [docs/architecture.md](docs/architecture.md).
Adding a feature without stepping on other work: [docs/adding-a-feature.md](docs/adding-a-feature.md).
Model and look notes: [src/README.md](src/README.md).
The player and builder guide: [potioncooks.com/learn](https://potioncooks.com/learn/) (source in `src/learn/`).
