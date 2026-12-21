// Shared setup for the browser tests: a static server, headless Chromium, and three.js served
// from node_modules in place of the jsdelivr CDN (so tests run offline and pin the same version).
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { serve } from '../../scripts/serve.mjs';
import { BOTS } from '../../src/content/bots.js';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const THREE_DIR = join(ROOT, 'node_modules/three');

export async function openBrowser() {
  const { chromium } = require('playwright'); // repo devDependency, or the copy on NODE_PATH
  const opts = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
  try { return await chromium.launch(opts); } catch { return chromium.launch({ ...opts, executablePath: '/opt/pw-browsers/chromium' }); }
}

// open `page` (a path under root) and collect console errors; returns { page, errors, close }
export async function openPage(browser, root, path, opts) {
  const srv = await serve(join(ROOT, root));
  const o = await openUrl(browser, `http://127.0.0.1:${srv.port}/${path}`, opts);
  return { ...o, close: async () => { await o.close(); await srv.close(); } };
}
// walk the cafe out of the Lantern Glade round the start (sim/glade.js): no spirit comes in there and the crowd and
// wave clocks wait, so tests of those set the cafe down just past the gate first (a local game only)
export async function leaveGlade(page) {
  await page.evaluate(() => { const g = __game, G = g.world.route.glade; if (!G) return; const B = g.S.beetle; B.z = G.z + G.r + 4; B.y = g.world.hgt(B.x, B.z); });
  await page.waitForFunction(() => !__game.S.glade?.in, null, { timeout: 10000 });
}
// open any URL (e.g. a `wrangler dev` server) with the same setup; returns { page, errors, close }
// stage: the family save the game page starts from when it has none (the full-grown beetle, so the tests can use
// every station; null: none, a new family's larva); evo: that save's evolutions (BOT_EVOS: every bot, which are upgrades)
export const BOT_EVOS = BOTS.map(b => b.evo).filter(Boolean);
export async function openUrl(browser, url, { width = 1180, height = 820, init, stage = 'beetle', evo = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, async route => {
    const rel = route.request().url().replace(/^.*?three@[^/]+\//, '');
    try { route.fulfill({ status: 200, contentType: 'text/javascript', body: await readFile(join(THREE_DIR, rel)) }); }
    catch { route.fulfill({ status: 404, body: '' }); }
  });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage(), errors = [];
  if (stage) await page.addInitScript(([st, ev]) => { if (!localStorage.getItem('potion-cooks.save')) localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 3, stage: st, evo: ev })); }, [stage, evo]);
  if (init) await page.addInitScript(init); // runs before the page's own scripts
  // PRETEND_SAFARI=1 runs the pages with the zoom guard's cancelling on (src/zoom-guard.js keys on GestureEvent, which only
  // Safari has): it does not make Chromium behave like Safari, but it shows every touch test still passing when the guard
  // cancels touches and clicks the taps by hand
  if (process.env.PRETEND_SAFARI) await page.addInitScript(() => { window.GestureEvent = class extends UIEvent {}; });
  // CPU_THROTTLE=4 npm run test:browser runs the pages as if on a 4x slower CPU (to reproduce slow CI runners)
  if (+process.env.CPU_THROTTLE > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU_THROTTLE }); }
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  // 60 s, not playwright's 30: on CI's software-rendered GPU a page that loads beside another page already running
  // the game can take over 30 s to finish loading (the online watch test opens its fourth page that way)
  await page.goto(url, { timeout: 60000 });
  return { page, errors, close: () => ctx.close() };
}
