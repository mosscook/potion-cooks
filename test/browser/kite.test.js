// The Kite station in the prototype: enter at the reel, float up on the string with both sticks, look around from a
// camera that orbits the kite, see only the cafe's light and the kite's own, drift (stopped by the string), and come
// back in from anywhere with Leave.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const visible = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return !!el && !el.hidden && el.offsetParent !== null && !el.classList.contains('off'); }, sel);

test('Kite: up on the string, both sticks, its own camera and light, the string holds it, Leave from anywhere', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    // stand on the Kite pad: Enter shows the kite's icon, and takes us up
    await page.evaluate(() => { const g = __game, st = g.CONTENT.stations.find(s => s.id === 'kite'); g.me.ax = st.x; g.me.az = st.z; });
    await page.waitForSelector('#act:not([hidden]):not([disabled])', { timeout: 15000 });
    assert.match(await page.evaluate(() => document.getElementById('act').getAttribute('aria-label')), /Kite/);
    await page.click('#act');
    await page.waitForFunction(() => __game.me.mode === 'kite' && __game.me.av?.kind === 'kite', null, { timeout: 15000 });
    // it rises to its height; the camera orbits it, close by
    await page.waitForFunction(() => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z) > g.CONTENT.balance.kite.altitude * 0.7; }, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.kout.active, null, { timeout: 10000 });
    const cam = await page.evaluate(() => { const g = __game, c = g.outCam.position, a = g.me.av; return Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z); });
    assert.ok(cam > 3 && cam < 12, `camera close behind the kite (${cam.toFixed(2)})`);
    const on = sel => page.evaluate(s => !document.querySelector(s).classList.contains('off'), sel);
    assert.ok(await on('#stick'), 'move stick'); assert.ok(await on('#swivel'), 'look stick');
    assert.ok(!(await visible(page, '#bJump')), 'no jump on a string');
    assert.equal(await page.evaluate(() => __game.miniKind), 'map', 'the local minimap, as outside');
    // only two lights: the cafe's and the kite's own
    const pools = await page.evaluate(() => { const p = __game.kout.pools(); return p && { cafeR: p.cafeR, kiteR: p.kiteR }; });
    assert.deepEqual(pools, await page.evaluate(() => ({ cafeR: __game.CONTENT.balance.kite.light.cafe, kiteR: __game.CONTENT.balance.kite.light.kite })));
    // the look stick turns the view (the arrow keys stand in for it)
    const yaw0 = await page.evaluate(() => __game.kout.yaw);
    await page.keyboard.down('ArrowLeft'); await page.waitForFunction(y => Math.abs(__game.kout.yaw - y) > 0.3, yaw0, { timeout: 15000 }); await page.keyboard.up('ArrowLeft');
    // W drifts it the way the view faces, out to the end of its string and no further
    const before = await page.evaluate(() => ({ x: __game.me.av.x, z: __game.me.av.z, yaw: __game.kout.yaw }));
    await page.keyboard.down('KeyW');
    await page.waitForFunction(b => { const a = __game.me.av; return (a.x - b.x) * Math.sin(b.yaw) + (a.z - b.z) * Math.cos(b.yaw) > 3; }, before, { timeout: 15000 });
    await page.evaluate(() => { const g = __game, a = g.me.av, B = g.S.beetle, d = Math.atan2(a.x - B.x, a.z - B.z); g.kout.yaw = d; });   // face straight out from the cafe
    await page.waitForFunction(() => __game.me.av.taut > 0.98, null, { timeout: 30000 });
    await page.keyboard.up('KeyW');
    const d = await page.evaluate(() => { const g = __game, a = g.me.av, k = g.kiteAnchor(); return Math.hypot(a.x - k.x, a.z - k.z); });
    assert.ok(d <= (await page.evaluate(() => __game.CONTENT.balance.kite.string)) + 0.01, `held by the string (${d.toFixed(2)})`);
    // Leave works from out here: reeled straight back in
    assert.ok(!(await page.evaluate(() => document.getElementById('bLeave').disabled)), 'Leave is never dimmed on a kite');
    await page.click('#bLeave');
    await page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 15000 });
    await page.waitForFunction(() => !__game.kout.active, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
