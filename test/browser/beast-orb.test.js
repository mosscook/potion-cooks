// The Beast's rolling orb and foraging on the move in the prototype (Moss, 2026-12-17, 2026-12-18): the Orb button
// curls the Beast up inside a white brew orb that rolls the way the Beast faces, not where the view looks (Moss,
// 2026-12-20; the view never turns by itself on the way) and its ring refills over the reload; Harvest answers a touch-down (a tap made while
// the other thumb holds the move stick still counts), and a tap made running up to a plant waits for it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function outAs(page, kind) {
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.click('#sm [data-a="close"]');   // the spirit maker's Play
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
  await page.evaluate(k => __game.send({ type: 'enter', station: 'exit', kind: k }), kind);
  await page.waitForFunction(k => __game.me.mode === 'exit' && __game.me.av?.kind === k, kind, { timeout: 10000 });
}

test('beast orb: the Orb button curls the Beast up in a white orb rolling the way it faces, then reloads (R does the same)', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'beast');
    await page.waitForSelector('#bOrb:not([hidden])', { timeout: 10000 });
    await page.waitForFunction(() => !!__game.bout.chase, null, { timeout: 10000 });
    // the view looks well off to one side of the way the Beast faces
    const h = await page.evaluate(() => { __game.bout.chase.follow = false; __game.bout.chase.yaw = __game.me.av.heading + 1.3; return __game.me.av.heading; });
    await page.click('#bOrb');
    await page.waitForFunction(() => __game.S.orb?.list.length === 1, null, { timeout: 15000 });
    const o = await page.evaluate(h => { const o = __game.S.orb.list[0], f = __game.bout.chase.wish({ x: 0, y: 1 }); return { dot: o.dx * Math.sin(h) + o.dz * Math.cos(h), view: o.dx * f.x + o.dz * f.z }; }, h);
    assert.ok(o.dot > 0.98, `rolls the way the Beast faces (${o.dot.toFixed(2)})`);
    assert.ok(o.view < 0.5, `not where the view looks (${o.view.toFixed(2)})`);
    await page.waitForSelector('#bOrb.wait', { timeout: 5000 });
    // the Beast is inside it: curled up in its shell, and the view holds its direction
    const yaw0 = await page.evaluate(() => __game.bout.chase.yaw);
    await page.waitForFunction(() => !__game.me.av.ride || !!__game.outside.avatarArt(__game.pid)?.root.userData.shell.parent, null, { timeout: 10000 });
    const yaws = [];
    while (await page.evaluate(() => !!__game.me.av.ride)) { yaws.push(await page.evaluate(() => __game.bout.chase.yaw)); await page.waitForTimeout(50); }
    for (const y of yaws) assert.ok(Math.abs(y - yaw0) < 1e-6, 'the view never turns by itself');
    // it bursts, and the Beast is out of it
    await page.waitForFunction(() => __game.S.orb.list.length === 0, null, { timeout: 20000 });
    await page.waitForFunction(() => !__game.outside.avatarArt(__game.pid)?.root.userData.shell.parent, null, { timeout: 10000 });
    // a second press while reloading does nothing
    await page.keyboard.press('KeyR'); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => __game.S.orb.list.length), 0, 'still reloading');
    // reloaded (hurried along): the ring is full again and R rolls one
    await page.evaluate(() => { __game.me.orbCD = 0.05; });
    await page.waitForSelector('#bOrb:not(.wait)', { timeout: 15000 });
    await page.keyboard.press('KeyR');
    await page.waitForFunction(() => __game.S.orb?.list.length === 1, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('beast orb: the Waiter has no Orb button', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'waiter');
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible('#bOrb'), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('forage on the move: Harvest answers a touch-down while the move stick is held', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'beast');
    // park the cafe beside a ripe Mossbulb (as test/browser/forage.test.js); the Beast trots toward it with W held
    const k = await page.evaluate(() => { const g = __game, ING = g.CONTENT.ingredients, k = g.world.plants.findIndex(p => ING[p.g].id === 'mossbulb' && p.z > 80), p = g.world.plants[k];
      Object.assign(g.S.beetle, { x: p.x + 6, z: p.z - 4, y: g.world.hgt(p.x + 6, p.z - 4) }); return k; });
    await page.waitForFunction(() => !!__game.bout.chase, null, { timeout: 10000 });
    await page.evaluate(k => { const g = __game, p = g.world.plants[k], a = g.me.av, f = g.bout.chase.wish({ x: 0, y: 1 });
      Object.assign(a, { x: p.x - f.x * 3.4, z: p.z - f.z * 3.4, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(a.x, a.z); g.bout.chase.follow = false; }, k);
    await page.keyboard.down('KeyW');
    await page.waitForSelector('#bHarvest:not([hidden])', { timeout: 15000 });
    // a touch-down on Harvest (no click follows on Safari when another finger is down)
    await page.dispatchEvent('#bHarvest', 'pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: false, bubbles: true });
    await page.waitForFunction(() => (__game.me.pack || []).length === 1, null, { timeout: 15000 });
    await page.keyboard.up('KeyW');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
