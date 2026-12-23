// The boss kit in the game (sim/boss-kit.js, game/features/boss-kit.js): the dev panel calls Old Wickhorn, it walks
// up and is drawn with its focus points, a Bird hovering by a candle snuffs it, and a rolled boss comes from a seed.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('boss kit: Old Wickhorn is called, drawn, and a hovering Bird snuffs a candle; Roll a new boss brings a rolled one', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo&dev', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { Object.assign(__game.S.beetle, { x: 0, z: 60 }); __game.S.cafe.glow = 140; });
    await page.click('#bMenu'); await page.click('#bDev'); await page.click('[data-dev="wickhorn"]'); await page.click('#bDevClose');
    await page.waitForFunction(() => __game.S.bosskit.list.length === 1, null, { timeout: 15000 });
    await page.evaluate(() => { const b = __game.S.bosskit.list[0]; b.x = 6; b.z = 74; });
    await page.waitForFunction(() => __game.S.bosskit.list[0].st === 'fight', null, { timeout: 20000 });
    await page.waitForFunction(() => { const r = __game.outside.scene.getObjectByName('kit-boss'); return !!r && r.visible; }, null, { timeout: 15000 });
    // out as the Bird, parked over the first candle until it is snuffed
    await page.evaluate(() => { __game.send({ type: 'avatarKind', kind: 'overseer' }); __game.enterStation('exit'); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.S.players[__game.me.id].av, null, { timeout: 10000 });
    await page.evaluate(async () => { window.__focusAt = (await import('/sim/index.js')).focusAt; });
    await page.waitForFunction(() => {
      const g = __game, b = g.S.bosskit.list[0], p = g.S.players[g.me.id], f = __focusAt(g.world, b, 0, {});
      p.av.x = f.x; p.av.z = f.z; p.av.vx = 0; p.av.vz = 0;
      return b.f[0].p >= 1 || b.ph > 0;
    }, null, { timeout: 20000, polling: 100 });
    // a rolled boss: open every focus point of Wickhorn to send it off, then roll one
    await page.evaluate(() => { const b = __game.S.bosskit.list[0]; b.st = 'leave'; b.t = 99; });
    await page.waitForFunction(() => __game.S.bosskit.list.length === 0, null, { timeout: 10000 });
    await page.evaluate(() => __game.send({ type: 'leave' }));
    await page.click('#bMenu'); await page.click('#bDev'); await page.click('[data-dev="rollboss"]'); await page.click('#bDevClose');
    await page.waitForFunction(() => __game.S.bosskit.list.some(b => b.gen), null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
