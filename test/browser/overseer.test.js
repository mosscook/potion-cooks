// The Overseer in the prototype: pick it at the Exit, float up, look down from above, drop a sprinkler with its
// button, pour brew in and salvage it; and a swarm wave shows its warning beacon, its dot and, once cleared, the ledger.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const visible = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return !!el && !el.hidden && el.offsetParent !== null; }, sel);
const rect = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

test('Overseer: floats over the cafe, drops a sprinkler, pours brew in, salvages it', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
    // it rises to its altitude, and the camera looks down on the ground under it
    await page.waitForFunction(() => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z) > g.CONTENT.avatars.overseer.altitude * 0.8; }, null, { timeout: 15000 });
    const cam = await page.evaluate(() => { const g = __game, c = g.outCam, v = new c.position.constructor(); c.getWorldDirection(v); return { down: -v.y, high: c.position.y - g.world.hgt(c.position.x, c.position.z) }; });
    assert.ok(cam.down > 0.55 && cam.high > 8, `looking down from above (${JSON.stringify(cam)})`);
    // and the ground under it is not lost in the fog (the on-foot fog starts 4 from the camera: from up here it was black)
    const fog = await page.evaluate(() => { const g = __game, c = g.outCam, f = g.oout.focus();
      return { near: g.mainFog[0], ground: c.position.distanceTo(new c.position.constructor(f.x, g.world.hgt(f.x, f.z), f.z)) }; });
    assert.ok(fog.near > fog.ground, `the ground under the Overseer is clear of fog (${JSON.stringify(fog)})`);
    assert.ok(!(await visible(page, '#bJump')), 'no jump for a floating spirit');
    // glide it out to open ground with the keyboard, then drop a sprinkler there with its button
    await page.evaluate(() => { const g = __game, B = g.S.beetle, a = g.me.av; Object.assign(a, { x: B.x + 8, z: B.z + 2, vx: 0, vz: 0 }); });
    await page.waitForSelector('#bSprinkler:not([hidden]):not([disabled])', { timeout: 15000 });
    assert.ok(!overlap(await rect(page, '#bSprinkler'), await rect(page, '#bSnare')), 'drop buttons apart');
    assert.ok(!overlap(await rect(page, '#bSprinkler'), await rect(page, '#bLeave')), 'and far from Leave');
    await page.click('#bSprinkler');
    await page.waitForFunction(() => __game.S.towers.length === 1, null, { timeout: 15000 });
    // over the tower the buttons turn into pour and salvage
    await page.waitForSelector('#bPour:not([hidden])', { timeout: 15000 });
    assert.ok(!(await visible(page, '#bSprinkler')));
    await page.evaluate(() => { __game.S.towers[0].tank = 1; });   // online-safe enough for a local run: make the pour a refill
    await page.click('#bPour');
    await page.waitForFunction(() => __game.S.towers[0]?.tank > 1, null, { timeout: 15000 });
    const glow = await page.evaluate(() => __game.S.cafe.glow);
    await page.click('#bSalvage');
    await page.waitForFunction(() => __game.S.towers.length === 0, null, { timeout: 15000 });
    assert.ok(await page.evaluate(g0 => __game.S.cafe.glow > g0, glow), 'salvage gave Glow back');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waves: the warning beacon and dot, the wave, and the ledger after it is cleared', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.waitForSelector('#waveBox:not([hidden])', { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('#waveDots span').length), await page.evaluate(() => __game.CONTENT.balance.waves.count));
    // skip the calm: the warning comes, then the wave (out of the Lantern Glade round the start, where the night waits)
    await leaveGlade(page);
    await page.evaluate(() => { __game.S.waves.t = __game.CONTENT.balance.waves.warn + 0.5; });
    await page.waitForFunction(() => !!__game.S.waves.warn, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.outside.scene.children.some(o => o.isGroup && o.visible && o.children.length === 8 && o.userData.ring), null, { timeout: 15000 });
    // the beacon is up: skip the rest of the warning too (12 s of game time is over 30 s on a slow CI runner)
    await page.evaluate(() => { const X = __game.S.waves; if (X.warn) X.t = Math.min(X.t, 0.5); });
    await page.waitForFunction(() => !!__game.S.waves.active, null, { timeout: 30000 });
    // everyone in it is content: it clears, pays, and the ledger card shows
    await page.waitForFunction(() => { const A = __game.S.waves.active; return A && A.made >= A.queue.length; }, null, { timeout: 30000 });
    await page.evaluate(() => { for (const s of __game.S.spirits) if (s.wave) { s.state = 'content'; s.fade = 0.99; } });
    await page.waitForSelector('#ledger:not([hidden])', { timeout: 15000 });
    await page.waitForSelector('#waveDots span.done', { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
