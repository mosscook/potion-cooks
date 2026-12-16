// High places in the prototype: the stumps and crags are drawn, and the Beast leaps at the old stump's wall from the
// keyboard and scrambles up onto the top, where a Thornrose grows.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('perches: the Beast scrambles up the old stump and the Thornrose is within reach', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => {
      const g = __game, o = g.world.perches[0];
      Object.assign(g.S.beetle, { x: o.x - 14, z: o.z - 6, y: g.world.hgt(o.x - 14, o.z - 6) });
      g.send({ type: 'avatarKind', kind: 'beast' }); g.enterStation('exit');
    });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av, null, { timeout: 10000 });
    // stand at the foot of the wall with the stump straight ahead of the camera, so W runs at it
    const place = () => page.evaluate(() => {
      const g = __game, o = g.world.perches[0], a = g.me.av, c = g.outCam, v = new c.position.constructor();
      c.getWorldDirection(v); const l = Math.hypot(v.x, v.z), ux = v.x / l, uz = v.z / l, d = o.r + 0.42;
      Object.assign(a, { x: o.x - ux * d, z: o.z - uz * d, vx: 0, vz: 0, vy: 0, speed: 0, heading: Math.atan2(ux, uz), ground: true }); a.y = g.world.hgt(a.x, a.z);
    });
    await place(); await page.waitForTimeout(600); await place();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(120);
    await page.keyboard.down('Space');
    await page.waitForFunction(() => { const a = __game.me.av, o = __game.world.perches[0]; return a.climb || Math.abs(a.y - o.top) < 0.01; }, null, { timeout: 15000 });
    await page.keyboard.up('KeyW'); await page.keyboard.up('Space');
    await page.waitForFunction(() => { const a = __game.me.av, o = __game.world.perches[0]; return !a.climb && a.ground && Math.abs(a.y - o.top) < 0.01; }, null, { timeout: 15000 });
    // up here the Thornrose is in reach: walk the Beast next to it and the harvest button wears the rose
    await page.evaluate(() => {
      const g = __game, ING = g.CONTENT.ingredients, p = g.world.plants.find(q => ING[q.g].id === 'thornrose' && Math.abs(q.y - g.world.perches[0].top) < 0.01), a = g.me.av;
      Object.assign(a, { x: p.x + 0.4, z: p.z, vx: 0, vz: 0, speed: 0 });
    });
    await page.waitForSelector('#bHarvest:not([hidden])', { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
