// Entry point of the potion-cooks Worker (wrangler.jsonc `main`): the site's routes, plus the Room
// Durable Object that runs online games. Kept apart so routes.js and room-core.js run in Node tests,
// which can't load `cloudflare:workers`.
export { default } from './routes.js';
export { Room } from './room.js';
