// Boobytraps in the game page: a trap shows up (and toasts) only once someone who isn't its target spots it, it
// and a Beast caught in a Tangleroot hears about it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function outNear(page, kind, trap, off) {
  await page.evaluate(k => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: k }); g.enterStation('exit'); }, kind);
  await page.waitForFunction(k => __game.me.mode === 'exit' && __game.me.av?.kind === k, kind, { timeout: 10000 });
  return page.evaluate(([trap, off]) => {
    const g = __game, L = g.world.traps, k = L.findIndex(t => t.kind === trap), t = L[k], a = g.me.av, B = g.S.beetle;
    B.x = t.x + (t.x > 0 ? -9 : 9); B.z = t.z - 6; B.y = g.world.hgt(B.x, B.z);
    Object.assign(a, { x: t.x, z: t.z - off, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(a.x, a.z);
    return k;
  }, [trap, off]);
}
const toastSeen = (page, text) => page.waitForFunction(t => document.getElementById('toasts').innerText.includes(t), text, { timeout: 15000 });

test('a Waiter spots a Tangleroot and the family hears', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    const k = await outNear(page, 'waiter', 'tangleroot', 3);
    await toastSeen(page, 'Tangleroot spotted');
    assert.equal(await page.evaluate(i => __game.S.traps[i].s, k), 1);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a Beast runs into a Tangleroot it never saw: caught, held, and told', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    const k = await outNear(page, 'beast', 'tangleroot', 0);
    await toastSeen(page, 'Tangleroot!');
    assert.equal(await page.evaluate(() => __game.me.av.trap?.k), k);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
