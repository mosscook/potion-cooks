// The shared pause online, end to end: the real Worker and Room Durable Object under `wrangler dev`, two game pages
// as two iPads on the same Wi-Fi. One pauses, both freeze behind the veil, the other carries on.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openUrl } from '../browser/harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8790 + Math.floor(Math.random() * 100);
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

const ipad = async () => {
  const o = await openUrl(browser, `http://127.0.0.1:${PORT}/play/`);
  await o.page.waitForFunction(() => window.__game?.online?.status === 'open' && !!window.__game.S.players[window.__game.pid], null, { timeout: 30000 });
  return o;
};
const g = (o, f, a) => o.page.evaluate(f, a);

test('one iPad pauses the cafe for both, the other carries on', async () => {
  const A = await ipad(), B = await ipad();
  try {
    await A.page.waitForFunction(() => Object.keys(__game.S.players).length === 2, null, { timeout: 5000 });
    await g(A, () => __game.startGame());
    // past the spirit maker. Two game pages beside wrangler on a CI runner draw slowly since the paper models (PR 81): the
    // maker can take over 15 s to close there, so wait longer and poll on a timer, not on animation frames
    for (const o of [A, B]) await o.page.waitForFunction(() => { document.querySelector('#sm [data-a="close"]')?.click(); return !__game.maker && !document.getElementById('sm'); }, null, { timeout: 45000, polling: 250 });
    await B.page.waitForFunction(() => __game.S.phase === 'play' && !document.getElementById('bPause').hidden, null, { timeout: 15000, polling: 250 });
    await A.page.click('#bPause');
    await B.page.waitForFunction(() => __game.S.pause.on && !document.getElementById('pauseVeil').hidden && document.getElementById('bPause').classList.contains('paused'), null, { timeout: 15000, polling: 250 });
    const t = await g(B, () => __game.S.tick);
    await B.page.waitForTimeout(700);
    assert.equal(await g(B, () => __game.S.tick), t, 'the room stands still');
    // B's spirit doesn't walk off on its own while paused
    const z0 = await g(B, () => { const z = __game.me.az; __game.send({ type: 'stick', x: 0, y: -1 }); return z; });
    await B.page.waitForTimeout(500);
    assert.equal(await g(B, () => __game.me.az), z0);
    await g(B, () => __game.send({ type: 'stick', x: 0, y: 0 }));
    await B.page.click('#bPause');
    await A.page.waitForFunction(t => !__game.S.pause.on && document.getElementById('pauseVeil').hidden && __game.S.tick > t, t, { timeout: 15000, polling: 250 });
    assert.deepEqual([...A.errors, ...B.errors], []);
  } finally { await A.close(); await B.close(); }
});
