// Online play end to end: the real Worker and Room Durable Object under `wrangler dev`, and two game pages
// as two iPads on the same Wi-Fi. Run with `npm run test:online` (needs Playwright, like test:browser).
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

// q: '?room=CODE' for a room of the test's own, so spirits another test left behind (a socket the room hasn't seen
// close yet) can't be counted here
const ipad = async (q = '') => {
  const o = await openUrl(browser, `http://127.0.0.1:${PORT}/play/${q}`);
  await o.page.waitForFunction(() => window.__game?.online?.status === 'open' && !!window.__game.S.players[window.__game.pid], null, { timeout: 30000 });
  return o;
};
const g = (o, f, a) => o.page.evaluate(f, a);

test('two iPads on one Wi-Fi share a cafe', async () => {
  const A = await ipad(), B = await ipad();
  try {
    const [pa, pb] = [await g(A, () => __game.pid), await g(B, () => __game.pid)];
    assert.notEqual(pa, pb);
    await A.page.waitForFunction(() => Object.keys(__game.S.players).length === 2, null, { timeout: 5000 });
    // the room line lights one flame per spirit in the cafe
    await A.page.waitForFunction(() => document.getElementById('roomLine').dataset.n === '2' && document.querySelectorAll('#roomLine .ic.on').length === 2, null, { timeout: 5000 });

    // one player starts the run for both
    await g(A, () => __game.startGame());
    await B.page.waitForFunction(() => __game.S.phase === 'play' && document.getElementById('overlay').classList.contains('off'), null, { timeout: 5000 });

    // A walks on the deck: its own spirit moves at once, and the room agrees once A lets go
    const z0 = await g(A, () => { const z = __game.me.az; __game.send({ type: 'stick', x: 0, y: -1 }); return z; });
    // (5 s: the first frame after a run starts takes about a second on a slow CPU, on main too: a 6x CPU throttle
    // measured the first predicted step 1.16 to 1.27 s after startGame, and CI's runner timed out at 1 s)
    await A.page.waitForFunction(z0 => __game.me.az > z0 + 0.05, z0, { timeout: 5000 });
    await A.page.waitForTimeout(400);
    await g(A, () => __game.send({ type: 'stick', x: 0, y: 0 }));
    await A.page.waitForTimeout(800);
    const [mine, room] = await g(A, () => [__game.me.az, __game.roomCopyOfMe?.az]);
    assert.ok(mine > z0 + 1, `walked: ${z0} -> ${mine}`);
    assert.ok(Math.abs(mine - room) < 0.05, `prediction ${mine} vs room ${room}`);

    // B steers, A sees the beetle walk and can't take Steer
    await g(B, () => { __game.enterStation('steer'); __game.send({ type: 'stick', x: 0, y: -1 }); });
    await A.page.waitForFunction(pb => __game.S.players[pb]?.mode === 'steer' && __game.S.beetle.z > 4, pb, { timeout: 8000 });
    await g(A, () => __game.enterStation('steer'));
    await A.page.waitForTimeout(600);
    assert.equal(await g(A, () => __game.me.mode), 'deck');

    // B leaves: the station is left empty, and A can take it
    await B.close();
    await A.page.waitForFunction(pb => !__game.S.players[pb], pb, { timeout: 8000 });
    assert.equal(await g(A, () => Object.values(__game.S.cafe.bots).some(Boolean)), false);
    await g(A, () => __game.enterStation('steer'));
    await A.page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 3000 });
    assert.deepEqual([...A.errors, ...B.errors], []);
  } finally { await A.close(); await B.close().catch(() => {}); }
});

test('?solo plays alone without the server', async () => {
  const o = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?solo`);
  try {
    await o.page.waitForFunction(() => !!window.__game, null, { timeout: 20000 });
    assert.equal(await g(o, () => __game.online), null);
    await g(o, () => __game.startGame());
    assert.equal(await g(o, () => __game.S.phase), 'play');
    assert.deepEqual(o.errors, []);
  } finally { await o.close(); }
});

// Bug seen 2026-12-16: after a reconnect a spirit appeared twice, the old one stuck at a station with its name.
// A page's token (sessionStorage) tells the room it is the same page: here a second tab carries A's token, as a
// reloaded tab or a reconnect the room didn't notice would, and takes A's spirit over where it stands. A, which
// really is a different tab, hears 'replaced', makes a token of its own and comes back as a spirit of its own.
test('a page that comes back takes its own spirit over, and no copy is left', async () => {
  const A = await ipad('?room=BACK1'); let B = null;
  try {
    await g(A, () => __game.startGame());
    await g(A, () => __game.enterStation('steer'));
    await A.page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 5000 });
    const [pa, token] = await g(A, () => [__game.pid, __game.online.token]);
    assert.match(token, /^[0-9a-f]{32}$/);
    B = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?room=BACK1`, { init: `sessionStorage.setItem('potion-cooks.room-me', ${JSON.stringify(token)})` });
    await B.page.waitForFunction(pa => __game.online?.status === 'open' && __game.pid === pa && __game.S.players[pa]?.mode === 'steer', pa, { timeout: 30000 });
    await A.page.waitForFunction(pa => __game.online.status === 'open' && __game.pid && __game.pid !== pa && !!__game.S.players[__game.pid], pa, { timeout: 15000 });
    assert.notEqual(await g(A, () => __game.online.token), token);
    await B.page.waitForFunction(() => Object.keys(__game.S.players).length === 2, null, { timeout: 15000 });
    await B.page.waitForTimeout(1000);
    assert.equal(await g(B, () => Object.keys(__game.S.players).length), 2, 'two tabs, two spirits');
    // B can steer from where A left the spirit
    const z = await g(B, () => { __game.send({ type: 'stick', x: 0, y: -1 }); return __game.S.beetle.z; });
    await B.page.waitForFunction(z => __game.S.beetle.z > z + 1, z, { timeout: 8000 });
    assert.deepEqual([...A.errors, ...B.errors], []);
  } finally { await A.close(); await B?.close(); }
});

// A device that drops mid-run (closed tab, flat battery, lost Wi-Fi) comes back to the same run: the room kept its
// spot, and the card asks whether to go back to it or stay on the ship.
test('back after a drop: the card offers the old spot or the ship', async () => {
  const A = await ipad('?room=BACK2'), B = await ipad('?room=BACK2'); let C = null;
  try {
    await g(A, () => __game.startGame());
    await g(A, () => __game.enterStation('steer'));
    await A.page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 8000 });
    const [pa, token] = await g(A, () => [__game.pid, __game.online.token]);
    await A.close();
    await B.page.waitForFunction(pa => !__game.S.players[pa], pa, { timeout: 8000 });
    // the same device opens the game again in a new tab: only its saved token is left (localStorage)
    C = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?room=BACK2`, { init: `if (!sessionStorage.getItem('potion-cooks.room-me')) localStorage.setItem('potion-cooks.room-me', ${JSON.stringify(token)})` });
    await C.page.waitForFunction(pa => __game.online?.status === 'open' && __game.pid === pa && !!__game.maker?.el, pa, { timeout: 30000 });
    assert.equal(await g(C, () => document.getElementById('backCard').hidden), true, 'waits behind the spirit maker');
    await C.page.click('[data-a="close"]');   // the spirit maker's Play
    await C.page.waitForFunction(() => !document.getElementById('backCard').hidden, null, { timeout: 5000 });
    assert.equal(await g(C, () => __game.me.mode), 'deck', 'waiting on the ship');
    assert.ok(await g(C, () => !!document.querySelector('#bBackSpot [data-i="steer"], #bBackSpot svg')));
    if (process.env.SHOTS) await C.page.screenshot({ path: process.env.SHOTS + '/back-card.png' });
    await C.page.click('#bBackSpot');
    await C.page.waitForFunction(() => __game.me.mode === 'steer' && document.getElementById('backCard').hidden, null, { timeout: 8000 });
    await B.page.waitForFunction(pa => __game.S.players[pa]?.mode === 'steer', pa, { timeout: 8000 });
    assert.equal(await g(B, () => Object.keys(__game.S.players).length), 2, 'no copy');
    assert.deepEqual([...A.errors, ...B.errors, ...C.errors], []);
  } finally { await A.close().catch(() => {}); await B.close(); await C?.close(); }
});
