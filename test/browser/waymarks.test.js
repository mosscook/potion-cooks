// The UFO's waymarks in the game (sim/waymarks.js): its column of buttons (as the travel glider), a star and a trail laid from above,
// the trail button lit while it lays one, and the Map station taking a star away with a tap.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const rect = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const onChart = (page, x, z) => page.evaluate(([x, z]) => { const s = __game.mapView.toScreen(x, z); return { x: (s.x + 1) / 2 * innerWidth, y: (1 - s.y) / 2 * innerHeight }; }, [x, z]);

for (const [w, h] of [[1180, 820], [820, 1180]]) test(`waymarks: the UFO's glider marks a star and a trail, the Map takes the star away (${w} x ${h})`, async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: w, height: h });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await leaveGlade(page);
    await page.evaluate(() => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
    assert.ok(await page.evaluate(() => document.querySelector('#wayBtns').hidden), 'no waymark buttons on the UFO (it builds)');
    await page.click('#bMorph');   // the travel glider marks the forest
    await page.waitForSelector('#wayBtns:not([hidden])', { timeout: 15000 });
    // the column sits clear of the tower buttons, the minimap and Leave
    const col = await rect(page, '#wayBtns');
    for (const s of ['#bMorph', '#bJump', '#inset', '#bLeave']) assert.ok(!overlap(col, await rect(page, s)), `waymark buttons clear of ${s}`);
    // a star off to the side of the path, under the Overseer
    const B = await page.evaluate(() => { const b = __game.S.beetle; return { x: b.x, z: b.z }; });
    await page.evaluate(([x, z]) => Object.assign(__game.me.av, { x, z, vx: 0, vz: 0 }), [B.x - 9, B.z + 20]);
    await page.click('#bWayStar');
    await page.waitForFunction(() => __game.S.waymarks.spots.length === 1 && __game.S.waymarks.spots[0].k === 'star', null, { timeout: 15000 });
    // a trail: the button lights while it lays one
    await page.evaluate(([x, z]) => Object.assign(__game.me.av, { x, z, vx: 0, vz: 0 }), [B.x + 10, B.z + 8]);
    await page.click('#bTrail');
    await page.waitForFunction(() => document.querySelector('#bTrail').classList.contains('on'), null, { timeout: 15000 });
    for (let i = 1; i <= 8; i++) { await page.evaluate(([x, z]) => Object.assign(__game.me.av, { x, z }), [B.x + 10, B.z + 8 + i * 3.5]); await page.waitForTimeout(120); }
    await page.click('#bTrail');
    await page.waitForFunction(() => !document.querySelector('#bTrail').classList.contains('on') && __game.S.waymarks.trails[0]?.pts.length >= 6, null, { timeout: 15000 });
    // back in, to the Map station: a tap on the star takes it away
    await page.evaluate(() => { const g = __game, b = g.S.beetle; Object.assign(g.me.av, { x: b.x, z: b.z }); g.send({ type: 'leave' }); });
    await page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 10000 });
    await page.evaluate(() => __game.enterStation('map'));
    await page.waitForFunction(() => __game.me.mode === 'map' && document.body.dataset.m === 'map', null, { timeout: 10000 });
    assert.ok(!(await page.isVisible('#wayBtns')), 'no waymark buttons at the Map');
    const st = await page.evaluate(() => __game.S.waymarks.spots[0]), at = await onChart(page, st.x, st.z);
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction(() => __game.S.waymarks.spots.length === 0, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.map.marks.length), 0, 'and set no navigation marker');
    assert.equal(await page.evaluate(() => __game.S.waymarks.trails.length), 1, 'the trail stays');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
