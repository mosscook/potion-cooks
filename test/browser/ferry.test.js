// The buddy ferry in the game (Moss, 2026-12-17): the ?dev button gives it without the town upgrades; the Waiter's
// buddy flies off with what is in the sling, drops it in the pantry and comes back.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('buddy ferry: the dev button turns it on, the buddy flies the sling to the pantry and back', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?dev', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await leaveGlade(page);
    await page.click('#bMenu'); await page.click('#bDev'); await page.click('[data-dev="ferry"]');   // the dev panel (game/dev.js)
    await page.click('#bDevClose');
    await page.waitForFunction(() => __game.S.ferry.dev === 1, null, { timeout: 15000 });
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'waiter' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
    // 14 out from the hatch, one picking in the sling
    const start = await page.evaluate(async () => {
      const { beetleToWorld, pantryCount } = await import('./sim/index.js');
      const g = __game, h = beetleToWorld(g.S.beetle, ...g.world.content.balance.avatar.out), x = h.x + (h.x > 0 ? -6 : 6), z = h.z + 12;
      Object.assign(g.me.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, speed: 0 });
      g.me.pack = [0];
      return pantryCount(g.S);
    });
    await page.waitForFunction(() => __game.S.ferry.by[__game.me.id], null, { timeout: 15000 });
    // the buddy itself is drawn flying off, well away from the Waiter
    await page.waitForFunction(() => { const a = __game.outside.avatarArt(__game.me.id), av = __game.me.av; return a && Math.hypot(a.fairyPos.x - av.x, a.fairyPos.z - av.z) > 3; }, null, { timeout: 15000 });
    await page.waitForFunction(n => __game.S.cafe.pantry.reduce((a, b) => a + b, 0) > n, start, { timeout: 20000 });
    await page.waitForSelector('#toasts div:has-text("Buddy: pantry +1")', { timeout: 5000 });
    await page.waitForFunction(() => !__game.S.ferry.by[__game.me.id], null, { timeout: 20000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
