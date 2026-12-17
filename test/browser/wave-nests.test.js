// Swarm nests and frenzies in the game page (sim/waves.js, sim/frenzy.js): the nests are drawn along the route, the
// next one stirs with its pods, the Map chart shows a scouted nest, and a frenzy pack trails speed streaks.
// SHOTS=dir saves screenshots there.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());
const SHOTS = process.env.SHOTS;

test('nests: drawn on the route, the next one shows its pods, the Map shows it once scouted', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => __game.enterStation('steer'));
    await leaveGlade(page);
    // park the cafe a little short of the second nest, facing it, with the first one hatched
    await page.evaluate(async () => {
      const { nestsOf } = await import('/sim/index.js'), g = __game, o = nestsOf(g.world)[1], B = g.S.beetle; g.S.waves.spent[0] = 9;
      B.x = o.x - 5; B.z = o.z - 13; B.h = Math.atan2(o.x - B.x, o.z - B.z); B.y = g.world.hgt(B.x, B.z); B.speed = 0;
      g.S.waves.t = 30;
    });
    await page.waitForFunction(() => __game.S.waves.next === 1 && __game.S.waves.preview, null, { timeout: 10000 });
    await page.waitForFunction(() => { const r = __game.outside.scene.getObjectByName('nests'); return r?.visible && r.children.some(c => c.visible && c.position.z > 0); }, null, { timeout: 10000 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/nest-steer.png` });
    // the Map: the nest's ground scouted, its ring on the chart
    await page.evaluate(async () => { const { nestsOf, reveal } = await import('/sim/index.js'), g = __game, o = nestsOf(g.world)[1]; reveal(g.S, g.world, o.x, o.z, 14); });
    await page.evaluate(() => __game.enterStation('map'));
    await page.waitForTimeout(800);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/nest-map.png` });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('frenzy: a pack runs in with speed streaks, and a toast says so', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => __game.enterStation('steer'));
    await leaveGlade(page);
    await page.evaluate(() => { const g = __game, B = g.S.beetle; B.z = 120; B.x = -6; B.h = 0; B.y = g.world.hgt(B.x, B.z); g.S.waves.t = 999; g.S.frenzy.t = 0.05; });
    await page.waitForFunction(() => [...document.querySelectorAll('#toasts div')].some(d => d.textContent.includes('Frenzy')), null, { timeout: 15000 });
    await page.waitForFunction(() => __game.outside.scene.getObjectByName('frenzyStreaks')?.visible, null, { timeout: 15000 });
    if (SHOTS) {   // turn the cafe to face the pack, as it runs in
      await page.evaluate(() => { const g = __game, B = g.S.beetle, p = g.S.spirits.filter(s => s.frenzy), x = p.reduce((a, s) => a + s.x, 0) / p.length, z = p.reduce((a, s) => a + s.z, 0) / p.length; B.h = Math.atan2(x - B.x, z - B.z); });
      await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/frenzy.png` });
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
