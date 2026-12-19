// Bosses in the game (sim/bosses.js, game/features/bosses.js): a dev page calls Thornback, it is drawn coiling round
// the cafe, a launched drink of a segment's colour serves that segment, and the Lantern Matriarch is drawn too.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { CONTENT } from '../../src/content/index.js';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('bosses: the dev button calls Thornback, it coils and a launched drink serves a segment; the Matriarch flies in', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo&dev', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { Object.assign(__game.S.beetle, { x: -6, z: 60 }); __game.S.cafe.glow = 140; });
    await page.click('#bMenu'); await page.click('#bDev'); await page.click('[data-dev="thornback"]');   // the dev panel (game/dev.js)
    await page.click('#bDevClose');
    await page.waitForFunction(() => __game.S.bosses.list.some(b => b.kind === 'thornback'), null, { timeout: 15000 });
    // bring it close: it coils round the cafe and is drawn there
    await page.evaluate(() => { const b = __game.S.bosses.list[0]; b.x = __game.S.beetle.x + 1; b.z = __game.S.beetle.z + 6; });
    await page.waitForFunction(() => __game.S.bosses.list[0].st === 'coil', null, { timeout: 15000 });
    await page.waitForFunction(() => { const r = __game.outside.scene.getObjectByName('patron:thornback'); return !!r && r.parent.visible; }, null, { timeout: 15000 });
    // the launcher: load the first segment's drink and throw it at the segment
    await page.evaluate(() => __game.enterStation('launch'));
    await page.waitForFunction(() => __game.me.mode === 'launch', null, { timeout: 10000 });
    await page.waitForFunction(() => {
      const g = __game, b = g.S.bosses.list[0], s = b.segs.find(o => !o.ok); if (!s) return true;
      if (!g.S.cafe.rack.includes(s.want)) g.S.cafe.rack.push(s.want);
      g.send({ type: 'drink', i: s.want }); g.send({ type: 'fire', x: s.x, z: s.z });
      return b.segs.some(o => o.ok);
    }, null, { timeout: 15000, polling: 600 });
    // the Matriarch
    await page.evaluate(() => { const b = __game.S.bosses.list[0]; b.segs.forEach(s => { s.ok = true; }); b.head.ok = true; });
    await page.waitForFunction(() => __game.S.bosses.said.thornback === 'won', null, { timeout: 10000 });
    await page.click('#bMenu'); await page.click('#bDev'); await page.click('[data-dev="matriarch"]');
    await page.click('#bDevClose');
    await page.waitForFunction(() => __game.S.bosses.list.some(b => b.kind === 'matriarch'), null, { timeout: 15000 });
    await page.waitForFunction(() => !!__game.outside.scene.getObjectByName('patron:matriarch'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.spirits.filter(s => s.rider).length), CONTENT.balance.bosses.matriarch.riders);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
