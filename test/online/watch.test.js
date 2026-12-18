// Watching end to end: the real Worker and Room under `wrangler dev`, one family iPad playing and a grandparent
// watching, both on this Wi-Fi (?watch) and through the watch link the player's page shares.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openUrl } from '../browser/harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8890 + Math.floor(Math.random() * 100);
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
const g = (o, f, a) => o.page.evaluate(f, a);
const ROOM = 'WATCH' + Math.floor(Math.random() * 900 + 100);

test('a watcher flies a kite, or follows a player inside and out, and changes nothing', async () => {
  const A = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?room=${ROOM}`);
  await A.page.waitForFunction(() => __game.online?.status === 'open' && !!__game.S.players[__game.pid], null, { timeout: 30000 });
  // the player's page gets the watch link
  await A.page.waitForFunction(() => !!__game.share?.link && !document.getElementById('bWatch').hidden, null, { timeout: 5000 });
  await g(A, () => { if (__game.maker?.close) __game.maker.close(true); __game.startGame(); });
  await A.page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 8000 });

  const W = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?room=${ROOM}&watch`);
  try {
    await W.page.waitForFunction(() => __game.watching && __game.online?.status === 'open' && __game.S.phase === 'play', null, { timeout: 30000 });
    // by default the watcher flies a kite of its own: a 'w' player at the Kite station, with the kite's sticks
    // the page asks for its kite from its frame loop (every 2 s): on the slow CI runner that took longer than 8 s twice, so it gets 20
    await W.page.waitForFunction(() => __game.pid === 'w1' && __game.me.mode === 'kite' && document.body.classList.contains('kiting'), null, { timeout: 20000 });
    assert.equal(await g(W, () => !!__game.maker), false, 'no spirit maker for a watcher');
    assert.equal(await g(W, () => getComputedStyle(document.getElementById('stick')).display), 'block');
    assert.equal(await g(W, () => getComputedStyle(document.getElementById('wNext')).display), 'none');
    assert.equal(await g(W, () => getComputedStyle(document.getElementById('bLeave')).display), 'none');
    await A.page.waitForFunction(() => __game.S.players.w1?.mode === 'kite' && __game.S.players.w1.watcher, null, { timeout: 5000 });
    // it drifts with the stick (the room agrees), and the family's count of spirits leaves it out
    const x0 = await g(A, () => __game.S.players.w1.av.x);
    await g(W, () => __game.send({ type: 'avatar', x: 1, z: 0 }));
    await A.page.waitForFunction(x0 => Math.abs(__game.S.players.w1.av.x - x0) > 1, x0, { timeout: 5000 });
    await g(W, () => __game.send({ type: 'avatar', x: 0, z: 0 }));
    assert.equal(await g(A, () => Object.values(__game.S.players).filter(p => !p.watcher).length), 1);
    // the player sees someone watching
    await A.page.waitForFunction(() => __game.share.count === 1 && document.getElementById('bWatch').classList.contains('watched'), null, { timeout: 5000 });

    // land the kite: back to the follow cameras, with no player left behind
    await W.page.click('#wKite');
    await W.page.waitForFunction(() => __game.pid === null && !document.body.classList.contains('kiting'), null, { timeout: 5000 });
    await A.page.waitForFunction(() => !__game.S.players.w1, null, { timeout: 5000 });
    assert.equal(await g(W, () => getComputedStyle(document.getElementById('watchBar')).display), 'flex');
    assert.equal(await g(W, () => getComputedStyle(document.getElementById('stick')).display), 'none');

    // follow the player: they're on the deck, so the view goes inside; at Steer it goes out
    await g(W, () => __game.watch.cycle(1));
    const pa = await g(A, () => __game.pid);
    assert.equal(await g(W, () => __game.watch.who), pa);
    await W.page.waitForFunction(() => __game.watch.side === 'in', null, { timeout: 3000 });
    await g(A, () => __game.enterStation('steer'));
    await W.page.waitForFunction(() => __game.watch.side === 'out', null, { timeout: 5000 });
    // the toggle and the camera buttons
    await W.page.click('#wSide'); assert.equal(await g(W, () => __game.watch.side), 'in');
    await W.page.click('#wMode'); assert.equal(await g(W, () => __game.watch.mode), 'above');
    await W.page.click('#wMode'); assert.equal(await g(W, () => __game.watch.mode), 'orbit');
    await W.page.click('#wNext'); assert.equal(await g(W, () => __game.watch.who), null, 'back round to the cafe');

    // keys a watcher presses do nothing to the game
    await W.page.keyboard.press('KeyQ'); await W.page.keyboard.press('KeyE');
    await A.page.waitForTimeout(500);
    assert.equal(await g(A, () => __game.me.mode), 'steer');
    assert.deepEqual([...A.errors, ...W.errors], []);
  } finally { await W.close(); }

  // the watch link works from anywhere (another network): same cafe, watcher only
  const link = await g(A, () => { const l = __game.share.link; return `/play/?watch=${l.id}.${l.key}`; });
  const L = await openUrl(browser, `http://127.0.0.1:${PORT}${link}`);
  try {
    await L.page.waitForFunction(() => __game.watching && __game.online?.status === 'open' && __game.pid === 'w1', null, { timeout: 30000 });
    assert.equal(await g(L, () => Object.values(__game.S.players).find(p => !p.watcher).mode), 'steer');
  } finally { await L.close(); }
  // a link with the wrong key is refused
  const bad = link.replace(/\.[^.]+$/, '.wrongkey123456');
  const B = await openUrl(browser, `http://127.0.0.1:${PORT}${bad}`);
  try { await B.page.waitForFunction(() => __game.online?.status === 'badLink', null, { timeout: 30000 }); } finally { await B.close(); }
  await A.close();
});
