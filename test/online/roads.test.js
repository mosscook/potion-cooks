// Travelling between towns online (Moss 2026-12-20: "a second route map ... a new town at the end and the ability to
// travel back and forth"). The room plays one road at a time; every page builds its forest for one road, so when the
// room moves to another road each page reloads onto it (game/travel.js), and a page joining late loads the room's road.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openUrl } from '../browser/harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 9100 + Math.floor(Math.random() * 100);
let dev, browser;
before(async () => {
  dev = spawn(join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('wrangler dev did not start:\n' + log)), 60000);
    const on = d => { log += d; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    dev.stdout.on('data', on); dev.stderr.on('data', on);
    dev.on('exit', c => fail(new Error(`wrangler dev exited (${c}):\n${log}`)));
  });
  browser = await openBrowser();
});
after(async () => { await browser?.close(); dev?.kill(); });
const ROOM = 'RD' + Math.floor(Math.random() * 90000 + 10000);   // (a room code is 4 to 8 letters or digits: game/net.js)
const url = `http://127.0.0.1:${PORT}/play/?room=${ROOM}`;
// wait (through page reloads) until fn() is true on the page
async function until(o, fn, arg, ms = 30000) {
  const end = Date.now() + ms;
  for (;;) {
    try { if (await o.page.evaluate(fn, arg)) return; } catch { /* the page is reloading */ }
    if (Date.now() > end) throw new Error('timed out: ' + fn.toString());
    await new Promise(r => setTimeout(r, 250));
  }
}
const on = (o, key, phase) => until(o, ([k, ph]) => window.__game?.worldKey === k && window.__game.online?.status === 'open' && __game.S.phase === ph && !!__game.S.players[__game.pid], [key, phase]);
const players = o => o.page.evaluate(() => Object.values(__game.S.players).filter(p => !p.watcher).length);

test('the family travels down the Mistfen to Dewmere and back, every page reloading onto the road', { timeout: 180000 }, async () => {
  const A = await openUrl(browser, url);
  try {
    await until(A, () => window.__game?.online?.status === 'open' && !!__game.S.players[__game.pid]);
    await A.page.evaluate(() => __game.goto({ road: 'mistfen' }));
    await on(A, 'mistfen', 'play');
    assert.equal(await A.page.evaluate(() => __game.S.route), 'mistfen');
    assert.ok(await A.page.evaluate(() => !!__game.S.wisps?.length), "the Mistfen's world");

    // a page joining now loads the room's road
    const B = await openUrl(browser, url);
    try {
      await on(B, 'mistfen', 'play');
      await until(A, () => Object.values(__game.S.players).filter(p => !p.watcher).length === 2);
      assert.equal(await players(B), 2);

      // into Dewmere: a town visit on the Mistfen's world, so nobody reloads
      await A.page.evaluate(() => __game.goto({ place: 'dewmere' }));
      await on(A, 'mistfen', 'town'); await on(B, 'mistfen', 'town');
      assert.equal(await B.page.evaluate(() => __game.world.content.balance.town.id), 'dewmere');
      assert.equal(await B.page.evaluate(() => __game.S.travel.dest), 'mistfen:back');

      // everyone aboard: off down the road back, both pages reload onto it
      for (const o of [A, B]) await o.page.evaluate(() => __game.send({ type: 'board', on: true }));
      await on(A, 'mistfen:back', 'play'); await on(B, 'mistfen:back', 'play');
      assert.equal(await A.page.evaluate(() => __game.world.route.to), 'hollow');
      await until(A, () => Object.values(__game.S.players).filter(p => !p.watcher).length === 2);
    } finally { await B.close(); }
  } finally { await A.close(); }
});
