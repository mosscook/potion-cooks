// The game is updated while the family plays: Cloudflare restarts the room, and the run goes on (worker/room.js 'run',
// room-core.js resume). Here `wrangler dev` is stopped and started again on the same storage, under two open pages.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openUrl } from '../browser/harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 9290 + Math.floor(Math.random() * 100), KEEP = mkdtempSync(join(tmpdir(), 'potion-room-'));
let dev, browser;

async function up() {
  dev = spawn(join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', KEEP], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('wrangler dev did not start:\n' + log)), 60000);
    const on = d => { log += d; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    dev.stdout.on('data', on); dev.stderr.on('data', on);
    dev.on('exit', c => fail(new Error(`wrangler dev exited (${c}):\n${log}`)));
  });
}
async function down() { if (dev && dev.exitCode === null && dev.signalCode === null) { const gone = once(dev, 'exit'); dev.kill(); await gone; } }
before(async () => { await up(); browser = await openBrowser(); });
after(async () => { await browser?.close(); await down(); rmSync(KEEP, { recursive: true, force: true }); });

const ipad = async () => {
  const o = await openUrl(browser, `http://127.0.0.1:${PORT}/play/?room=RESTART`);
  await o.page.waitForFunction(() => window.__game?.online?.status === 'open' && !!window.__game.S.players[window.__game.pid], null, { timeout: 30000 });
  return o;
};
const g = (o, f, a) => o.page.evaluate(f, a);

test('the room restarts mid-run: both iPads find their way back into the same run', async () => {
  const A = await ipad(), B = await ipad();
  try {
    const [pa, pb] = [await g(A, () => __game.pid), await g(B, () => __game.pid)];
    await g(A, () => __game.startGame());
    await B.page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 15000 });
    await g(A, () => { __game.enterStation('steer'); __game.send({ type: 'stick', x: 0, y: -1 }); });
    await A.page.waitForFunction(() => __game.S.beetle.z > 20 && __game.S.tick > 200, null, { timeout: 60000 });
    const was = await g(A, () => ({ z: __game.S.beetle.z, tick: __game.S.tick }));

    await down();
    await A.page.waitForFunction(() => __game.online.status !== 'open', null, { timeout: 15000 });
    await up();
    for (const o of [A, B]) await o.page.waitForFunction(() => __game.online.status === 'open' && !!__game.S.players[__game.pid], null, { timeout: 30000 });

    const now = await g(A, () => ({ z: __game.S.beetle.z, tick: __game.S.tick, phase: __game.S.phase }));
    assert.equal(now.phase, 'play'); assert.ok(now.z > was.z - 15, `the cafe is where it was, give or take a few seconds: ${was.z} -> ${now.z}`);
    assert.ok(now.tick > was.tick - 200 && now.tick > 150, `tick ${was.tick} -> ${now.tick}`);
    assert.equal(await g(A, () => __game.pid), pa); assert.equal(await g(B, () => __game.pid), pb);
    // A was steering, and is asked whether to go back to it (game/back-card.js)
    await A.page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 5000 });
    await A.page.screenshot({ path: process.env.SHOT || join(KEEP, 'back.png') });
    // the run really goes on
    await B.page.waitForFunction(t => __game.S.tick > t + 30, now.tick, { timeout: 15000 });
  } finally { await A.close(); await B.close(); }
});
