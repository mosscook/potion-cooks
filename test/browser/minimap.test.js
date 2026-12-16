// Out as an avatar, the mini view is a local map of the forest round you (not the cabin), turned the way you look,
// with a pin on its edge pointing back to the cafe while the beetle is off the map; and the on-foot fog is lighter.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const pinShown = page => page.evaluate(() => !document.getElementById('cafePin').hidden);

for (const kind of ['beast', 'waiter', 'overseer']) test(`minimap and cafe pin as the ${kind}`, async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => __game.miniKind), 'outside', 'on the deck the mini view looks outside');
    await page.evaluate(k => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: k }); g.enterStation('exit'); }, kind);
    await page.waitForFunction(k => __game.me.mode === 'exit' && __game.me.av?.kind === k, kind, { timeout: 10000 });
    await page.waitForFunction(() => __game.miniKind === 'map', null, { timeout: 10000 });
    if (kind !== 'overseer') assert.ok(await page.evaluate(() => __game.mainFog[0] >= 8), 'on foot the fog starts farther off than it did (4)');
    // next to the hatch the beetle is on the map: no pin
    await page.waitForFunction(() => document.getElementById('cafePin').hidden, null, { timeout: 15000 });
    // far off: the pin shows, on the map's rim, pointing the way the cafe lies from where you look
    await page.evaluate(() => { const g = __game, B = g.S.beetle, a = g.me.av; Object.assign(a, { x: B.x + 20, z: B.z + 40, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(a.x, a.z) + (a.kind === 'overseer' ? g.CONTENT.avatars.overseer.altitude : 0); });
    await page.waitForFunction(() => !document.getElementById('cafePin').hidden, null, { timeout: 15000 });
    const r = await page.evaluate(() => {
      const g = __game, c = g.outCam, B = g.S.beetle, a = g.me.av, f = new c.position.constructor(); c.getWorldDirection(f);
      const dx = B.x - a.x, dz = B.z - a.z, n = Math.hypot(dx, dz), fn = Math.hypot(f.x, f.z);
      const ahead = (dx * f.x + dz * f.z) / n / fn, right = (dx * -f.z + dz * f.x) / n / fn;   // the camera's right is (-fz, fx)
      const pin = document.getElementById('cafePin'), a2 = parseFloat(pin.style.getPropertyValue('--a'));
      const pr = pin.getBoundingClientRect(), ir = document.getElementById('inset').getBoundingClientRect();
      const cx = (pr.left + pr.right) / 2, cy = (pr.top + pr.bottom) / 2;
      const rim = Math.min(Math.abs(cx - ir.left), Math.abs(cx - ir.right), Math.abs(cy - ir.top), Math.abs(cy - ir.bottom));
      return { ahead, right, pinUp: Math.cos(a2), pinRight: Math.sin(a2), rim };
    });
    assert.ok(r.rim > 10 && r.rim < 24, `the pin sits just inside the map's rim (${JSON.stringify(r)})`);
    assert.ok(Math.sign(r.ahead) === Math.sign(r.pinUp) || Math.abs(r.ahead) < 0.2, `ahead/behind matches (${JSON.stringify(r)})`);
    assert.ok(Math.sign(r.right) === Math.sign(r.pinRight) || Math.abs(r.right) < 0.2, `left/right matches (${JSON.stringify(r)})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
