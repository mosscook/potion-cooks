// The Map station in the prototype: the chart is fogged until a Beast scouts, a tap on visited ground sets a marker
// (a tap in the fog does not), dragging pans the chart and the centre button brings it back, and the Steer player
// sees the next marker as a beacon out in the forest, with a pointer at the screen's edge while it is out of view.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// screen px of world point (x, z) on the chart
const onChart = (page, x, z) => page.evaluate(([x, z]) => { const s = __game.mapView.toScreen(x, z); return { x: (s.x + 1) / 2 * innerWidth, y: (1 - s.y) / 2 * innerHeight }; }, [x, z]);

test('map: scout, plan and follow the markers', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => __game.enterStation('map'));
    await page.waitForFunction(() => __game.me.mode === 'map' && document.body.dataset.m === 'map', null, { timeout: 10000 });
    assert.equal(await page.isVisible('#bLeave'), true, 'Leave stays top left');
    // the ground ahead is fog: a tap there sets nothing
    const B = await page.evaluate(() => ({ x: __game.S.beetle.x, z: __game.S.beetle.z }));
    const fogTap = await onChart(page, 0, B.z + 45);
    await page.mouse.click(fogTap.x, fogTap.y);
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => __game.S.map.marks.length), 0, 'no marker in the fog');
    // a Beast runs ahead and uncovers it
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.send({ type: 'enter', station: 'exit', kind: 'beast' }); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av, null, { timeout: 10000 });
    await page.evaluate(z => { const g = __game, a = g.me.av; Object.assign(a, { x: 0, z, y: g.world.hgt(0, z), vx: 0, vz: 0 }); }, B.z + 45);
    await page.waitForFunction(z => __game.S.map.seen[Math.floor(z / __game.CONTENT.balance.map.cell)] > 0, B.z + 45, { timeout: 15000 });   // that row of the fog is lifted
    await page.evaluate(() => { __game.toHatch(); __game.send({ type: 'leave' }); __game.enterStation('map'); });   // back in only at the hatch
    await page.waitForFunction(() => __game.me.mode === 'map', null, { timeout: 10000 });
    await page.waitForTimeout(300);
    // now the same tap sets marker 1, and one nearer the beetle sets marker 2
    const tap1 = await onChart(page, 0, B.z + 45);
    await page.mouse.click(tap1.x, tap1.y);
    await page.waitForFunction(() => __game.S.map.marks.length === 1, null, { timeout: 15000 });
    const tap2 = await onChart(page, 4, B.z + 37);
    await page.mouse.click(tap2.x, tap2.y);
    await page.waitForFunction(() => __game.S.map.marks.length === 2, null, { timeout: 15000 });
    // a tap on marker 2 takes it away again
    const m2 = await page.evaluate(() => __game.S.map.marks[1]);
    const tap3 = await onChart(page, m2.x, m2.z);
    await page.mouse.click(tap3.x, tap3.y);
    await page.waitForFunction(() => __game.S.map.marks.length === 1, null, { timeout: 15000 });
    // drag the chart along the route: it pans, and the centre button brings it back to the beetle
    assert.equal(await page.isVisible('#bRecenter'), false);
    const z0 = await page.evaluate(() => __game.mapView.centerZ);
    await page.mouse.move(700, 500); await page.mouse.down(); await page.mouse.move(400, 500, { steps: 6 }); await page.mouse.up();
    await page.waitForFunction(z0 => __game.mapView.centerZ > z0 + 20, z0, { timeout: 5000 });
    assert.equal(await page.evaluate(() => __game.S.map.marks.length), 1, 'a drag sets no marker');
    await page.waitForSelector('#bRecenter:not([hidden])', { timeout: 5000 });
    await page.click('#bRecenter');
    await page.waitForFunction(z0 => Math.abs(__game.mapView.centerZ - z0) < 3, z0, { timeout: 8000 });
    await page.waitForSelector('#bRecenter', { state: 'hidden', timeout: 5000 });
    // at Steer: the beacon stands at the marker; turned away from it, a pointer on the edge shows the way
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.enterStation('steer'); });
    await page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 10000 });
    await page.waitForFunction(() => __game.nav.group.visible, null, { timeout: 10000 });
    const at = await page.evaluate(() => ({ g: __game.nav.group.position, m: __game.S.map.marks[0] }));
    assert.ok(Math.abs(at.g.x - at.m.x) < 0.01 && Math.abs(at.g.z - at.m.z) < 0.01, 'beacon on the marker');
    await page.evaluate(() => { __game.S.beetle.h = Math.PI; });   // facing back the way it came
    await page.waitForSelector('#navPin:not([hidden])', { timeout: 10000 });
    // the beetle reaching it clears it
    await page.evaluate(() => { const g = __game, m = g.S.map.marks[0]; Object.assign(g.S.beetle, { x: m.x, z: m.z - 1, h: 0 }); });
    await page.waitForFunction(() => __game.S.map.marks.length === 0, null, { timeout: 10000 });
    await page.waitForFunction(() => !__game.nav.group.visible && document.getElementById('navPin').hidden, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
