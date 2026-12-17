// Burrower tracks in the game (Moss, 2026-12-17): the prints show only close to an avatar on foot, and standing on
// the mound at the end digs up the stash.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('tracks: unseen from afar, lit up close by, and the stash digs up into the pack', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await leaveGlade(page);
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'beast' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'beast', null, { timeout: 10000 });
    // put the Beast (and the cafe near it) at a point of trail k, `off` across from it
    const put = (k, i, off = 0) => page.evaluate(async ([k, i, off]) => {
      const { tracksOf } = await import('./sim/tracks.js');
      const g = __game, t = tracksOf(g.world)[k], p = i < 0 ? [t.x, t.z] : t.pts[i], B = g.S.beetle;
      B.x = p[0] * 0.5; B.z = p[1] - 8; B.y = g.world.hgt(B.x, B.z);
      const x = p[0] + off, z = p[1];
      Object.assign(g.me.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0 });
    }, [k, i, off]);
    // 12 across from the middle of a trail, away from every print: whatever was lit fades and nothing shows
    await put(0, 10, 12);
    const far = await page.evaluate(async () => { const { printsOf } = await import('./sim/tracks.js'); const av = __game.me.av; return Math.min(...printsOf(__game.world).map(p => Math.hypot(p.x - av.x, p.z - av.z))); });
    if (far > 6) await page.waitForFunction(() => !__game.outside.scene.getObjectByName('trackPrints').visible, null, { timeout: 20000 });
    // on the trail: the prints round the Beast light up
    await put(0, 10);
    await page.waitForFunction(() => { const m = __game.outside.scene.getObjectByName('trackPrints'); return m.visible && m.count >= 6; }, null, { timeout: 15000 });
    // on the mound: dug up, into the pack
    await put(0, -1);
    await page.waitForFunction(() => __game.S.tracks.cold[0] > 0, null, { timeout: 20000 });
    assert.ok(await page.evaluate(() => (__game.me.pack || []).length > 0), 'ingredients in the pack');
    await page.waitForSelector('#toasts div:has-text("Dug up")', { timeout: 5000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
