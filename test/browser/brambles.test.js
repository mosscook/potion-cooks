// Bramble mazes in the prototype: the thicket is drawn near the beetle, stepping inside wakes its shadow spirits,
// the camera rises over the maze, and a shadow that catches you sends you back into the cafe.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('brambles: shadows rise when you step in, and a catch sends you back to the cafe', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    // far from every thicket at the start: none drawn
    assert.ok(await page.evaluate(() => __game.outside.scene.getObjectByName('brambles').children.every((c, i) => !c.visible || Math.abs(__game.world.brambles[i].z - __game.S.beetle.z) < 95)));
    await page.evaluate(() => {
      const g = __game, b = g.world.brambles[0];
      Object.assign(g.S.beetle, { x: 4, z: b.z - 2, y: g.world.hgt(4, b.z - 2) });
      g.send({ type: 'avatarKind', kind: 'waiter' }); g.enterStation('exit');
    });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av, null, { timeout: 10000 });
    await page.waitForFunction(() => __game.outside.scene.getObjectByName('brambles').children[0].visible, null, { timeout: 10000 });
    // just inside the first door: the thicket wakes
    const inside = () => page.evaluate(() => { const g = __game, b = g.world.brambles[0], c = b.centres[b.doors[0].cell], a = g.me.av; Object.assign(a, { x: c[0], z: c[1], vx: 0, vz: 0 }); a.y = g.world.hgt(a.x, a.z); });
    await inside();
    await page.waitForFunction(() => __game.S.brambles[0].on && __game.S.brambles[0].shadows.some(s => s.st !== 'hidden'), null, { timeout: 15000 });
    // a shadow right beside you: caught, sapped and back on the deck
    await page.waitForFunction(() => {
      const g = __game, a = g.me.av; if (!a) return true;
      const s = g.S.brambles[0].shadows[0]; Object.assign(s, { x: a.x + 0.2, z: a.z, st: 'patrol' });
      return false;
    }, null, { timeout: 15000, polling: 100 });
    await page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
