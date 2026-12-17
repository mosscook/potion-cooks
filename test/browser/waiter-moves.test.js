// The Waiter climbs the vines up a Beast-only stump and swims the creek, in the game itself (sim/climb.js, sim/swim.js):
// the vines are drawn, the camera and the art follow, and the weapon buttons dim while its hands are full.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('waiter moves: up the vines onto the old stump, then a paddle across the creek', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => {
      const g = __game, o = g.world.perches[0];
      Object.assign(g.S.beetle, { x: o.x - 10, z: o.z - 8, y: g.world.hgt(o.x - 10, o.z - 8) });
      g.send({ type: 'enter', station: 'exit', kind: 'waiter' });
    });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
    // at the foot of the vines, pushing into them (held, as the move stick would send it)
    const push = () => page.evaluate(() => {
      const g = __game, o = g.world.perches[0], a = g.me.av, v = o.vine, d = o.r + 0.6;
      if (!a.cling && !a.climb) { Object.assign(a, { x: o.x + Math.sin(v.a) * d, z: o.z + Math.cos(v.a) * d, vx: 0, vz: 0, vy: 0, speed: 0, heading: v.a + Math.PI, ground: true }); a.y = g.world.hgt(a.x, a.z); }
      g.send({ type: 'avatar', x: -Math.sin(v.a), z: -Math.cos(v.a) });
    });
    await push();
    await page.waitForFunction(() => __game.me.av.cling, null, { timeout: 15000 }).catch(async () => { await push(); await page.waitForFunction(() => __game.me.av.cling, null, { timeout: 15000 }); });
    await page.waitForFunction(() => document.querySelector('.wp-btn.mace')?.classList.contains('dim') ?? true, null, { timeout: 5000 });
    await page.waitForFunction(() => { const a = __game.me.av, o = __game.world.perches[0]; return !a.climb && !a.cling && a.ground && Math.abs(a.y - o.top) < 0.01; }, null, { timeout: 20000 });
    // into the creek: it floats at the surface and paddles
    await page.evaluate(() => {
      const g = __game, z = g.world.route.creek.z - 7;
      Object.assign(g.S.beetle, { x: -2, z: z + 4, y: g.world.hgt(-2, z + 4) });
      Object.assign(g.me.av, { x: 5, z, y: g.world.hgt(5, z), vx: 0, vz: 0, vy: 0, heading: 0, ground: true });
      g.send({ type: 'avatar', x: 0, z: 1 });
    });
    await page.waitForFunction(() => __game.me.av.swim === 'paddle', null, { timeout: 20000 });
    const y = await page.evaluate(() => __game.me.av.y - (__game.world.WATER_Y - __game.CONTENT.balance.swim.deep));
    assert.ok(Math.abs(y) < 0.01, 'floating at the surface');
    await page.evaluate(() => __game.send({ type: 'avatar', x: 0, z: 0 }));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
