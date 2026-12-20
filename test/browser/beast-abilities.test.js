// The Beast's Tail and Camo buttons in the prototype (Moss, 2026-12-16): hold Tail and the Beast roots and swings
// its tail ball with the move keys / look stick; Camo makes it vanish (a faint shimmer) and its ring recharges.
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

test('beast: hold Tail to root and swing the ball with the keys, let go to run; Camo vanishes and recharges', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'beast');
    await page.waitForSelector('#bTail:not([hidden])', { timeout: 10000 });
    await page.waitForSelector('#bCamo:not([hidden])', { timeout: 10000 });
    // hold Tail: rooted, the ball grows
    const r = await page.locator('#bTail').boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
    await page.waitForFunction(() => __game.me.av.tail?.on && __game.me.av.tail.g > 0.9, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.bout.tailHeld()), true);
    // a move key swings the ball round (it doesn't run)
    const a0 = await page.evaluate(() => __game.me.av.tail.a), x0 = await page.evaluate(() => __game.me.av.x);
    await page.keyboard.down('KeyD');
    await page.waitForFunction(a0 => { const d = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), t = __game.me.av.tail, i = __game.me.avIn;
      return i?.tx !== undefined && Math.hypot(i.tx, i.tz) > 0.5 && d(t.a, Math.atan2(i.tx, i.tz)) < 0.25 && d(t.a, a0) > 0.3; }, a0, { timeout: 15000 });   // round to where the keys point (the camera's right)
    assert.ok(Math.abs(await page.evaluate(() => __game.me.av.x) - x0) < 0.3, 'rooted: it swings, it does not run');
    // the ball is drawn on the tail tip
    assert.equal(await page.evaluate(() => { const r = __game.outside.avatarArt(__game.pid ?? __game.me.id).root; return r.children.includes(r.userData.ball) && r.userData.ball.visible; }), true, 'the ball shows');
    await page.mouse.up();
    await page.waitForFunction(() => !__game.me.av.tail?.on, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.me.av.speed > 1, null, { timeout: 15000 });   // still holding D: off it runs
    await page.keyboard.up('KeyD');
    // Camo: vanishes, the frame fades, then the ring recharges
    await page.click('#bCamo');
    await page.waitForFunction(() => __game.me.av.camo > 0, null, { timeout: 15000 });
    await page.waitForSelector('#bCamo.on', { timeout: 5000 });
    await page.waitForFunction(() => { let lo = 1; __game.outside.avatarArt(__game.pid ?? __game.me.id).root.traverse(o => { if (o.material?.isLineBasicMaterial || o.material?.isShaderMaterial) lo = Math.min(lo, o.material.opacity); }); return lo < 0.4; }, null, { timeout: 15000 });
    await page.waitForSelector('#bCamo.wait', { timeout: 60000 });   // (camouflage lasts 7 s of game time, and CI's slow runner plays the game slower than real time)
    await page.waitForFunction(() => { let hi = 0; __game.outside.avatarArt(__game.pid ?? __game.me.id).root.traverse(o => { if (o.material?.isLineBasicMaterial || o.material?.isShaderMaterial) hi = Math.max(hi, o.material.opacity); }); return hi > 0.9; }, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('beast: Pounce shows any time and lands on its ring, though the view turns as it lets go; camouflaged, it pulses and the burst ends the camouflage', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'beast');
    await page.waitForSelector('#bPounce:not([hidden])', { timeout: 10000 });
    assert.equal(await page.evaluate(() => __game.me.av.camo > 0), false, 'not camouflaged');
    assert.equal(await page.evaluate(() => document.getElementById('bPounce').classList.contains('camo')), false, 'no pulse out of camouflage');
    // out of camouflage: press and slide the thumb to aim, then turn the view hard just as it lets go
    {
      const r = await page.locator('#bPounce').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      await page.mouse.move(cx, cy); await page.mouse.down();
      await page.mouse.move(cx + 40, cy - 60, { steps: 4 });
      await page.waitForFunction(() => __game.me.av.pounce?.ph === 'crouch' && __game.me.av.pounce.t > 0.3, null, { timeout: 15000 });
      const ring = await page.evaluate(() => { const c = __game.me.av.pounce, P = __game.CONTENT.avatars.beast.pounce, d = P.minDist + (P.maxDist - P.minDist) * c.k; return { x: __game.me.av.x + Math.sin(c.yaw) * d, z: __game.me.av.z + Math.cos(c.yaw) * d }; });
      await page.evaluate(() => { __game.bout.chase.yaw += 1.4; });   // the view swings round as the thumb comes off
      await page.mouse.up();
      await page.waitForFunction(() => __game.me.av.pounce?.ph === 'leap', null, { timeout: 15000 });
      const spot = await page.evaluate(() => ({ x: __game.me.av.pounce.tx, z: __game.me.av.pounce.tz }));
      assert.ok(Math.hypot(spot.x - ring.x, spot.z - ring.z) < 0.15, `leaps for the ring (${spot.x}, ${spot.z}) vs (${ring.x.toFixed(2)}, ${ring.z.toFixed(2)})`);
      await page.waitForFunction(() => !__game.me.av.pounce, null, { timeout: 15000 });
    }
    await page.click('#bCamo');
    await page.waitForFunction(() => __game.me.av.camo > 0, null, { timeout: 15000 });
    await page.waitForSelector('#bPounce.camo', { timeout: 10000 });   // it pulses while camouflaged
    const r = await page.locator('#bPounce').boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
    await page.waitForFunction(() => __game.me.av.pounce?.ph === 'crouch', null, { timeout: 15000 });
    // the bottle in its mouth shows through the camouflage
    await page.waitForFunction(() => { const r = __game.outside.avatarArt(__game.pid ?? __game.me.id).root, m = r.userData.mouth; return !!m && r.children.includes(m); }, null, { timeout: 15000 });
    await page.mouse.up();
    await page.waitForFunction(() => __game.me.av.pounce?.ph === 'leap', null, { timeout: 15000 });
    await page.waitForFunction(() => !__game.me.av.pounce, null, { timeout: 15000 });
    await page.waitForFunction(() => !(__game.me.av.camo > 0), null, { timeout: 15000 });   // the burst gave it away
    await page.waitForSelector('#bPounce:not(.camo):not([hidden])', { timeout: 10000 });   // still there, no longer pulsing
    assert.equal(await page.evaluate(() => { const r = __game.outside.avatarArt(__game.pid ?? __game.me.id).root; return r.children.includes(r.userData.mouth); }), false, 'the bottle is gone');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('beast: the Waiter has no Tail or Camo buttons', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAs(page, 'waiter');
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible('#bTail'), false);
    assert.equal(await page.isVisible('#bCamo'), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
