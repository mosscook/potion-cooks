// The Waiter's potion toss aims like the bow (Moss 2026-12-16): the held Bomb button is an aim stick. Sliding the thumb
// right throws to the camera's right, farther the farther it slides; letting go lobs it there. In the asset viewer.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function until(page, fn, label, timeout = 15000, arg = null) {
  try { await page.waitForFunction(fn, arg, { timeout }); }
  catch (e) { throw new Error(`${label}: ${e.message}\n${JSON.stringify(await page.evaluate(() => { const c = __viewer.play.cur; return { bomb: c.bomb, heading: c.heading, camYaw: __viewer.play.cam.yaw, aim: __viewer.play.bombAim, steps: __viewer.play.steps }; }))}`); }
}

test('waiter: dragging the held Bomb button aims the toss; letting go lobs it there', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#waiter');
  try {
    await page.waitForFunction(() => window.__viewer && window.__viewer.play && window.__viewer.play.waiter, null, { timeout: 20000 });
    // park the practice spirits far away so nothing is locked or hit
    await page.evaluate(() => { __viewer.play.spirits.list.forEach(q => { q.e.body.pos.set(60, 0, 60); q.sp = 0; q.timer = 1e9; }); });
    const cdp = await page.context().newCDPSession(page), touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const c = await page.evaluate(() => { const r = document.querySelector('.wp-btn.bomb').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await touch('touchStart', [{ ...c, id: 7 }]);
    await until(page, () => __viewer.play.cur.bomb.phase === 'hold', 'the bomb goes up overhead');
    const camYaw = await page.evaluate(() => __viewer.play.cam.yaw);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: c.x - i * 15, y: c.y, id: 7 }]); await page.waitForTimeout(20); }
    // slid 120 px left = screen left = a full-distance throw to the camera's left
    await until(page, () => __viewer.play.cur.bomb.aimed && __viewer.play.cur.bomb.dist > 0.95, 'the drag aims it');
    const st = await page.evaluate(() => { const c = __viewer.play.cur; return { yaw: c.bomb.yaw, heading: c.heading, x: c.x, z: c.z }; });
    const want = camYaw + Math.PI / 2, off = Math.abs(Math.atan2(Math.sin(st.yaw - want), Math.cos(st.yaw - want)));
    assert.ok(off < 0.1, `aimed to the camera's left (yaw ${st.yaw.toFixed(2)}, want ${want.toFixed(2)})`);
    await until(page, w => Math.abs(Math.atan2(Math.sin(__viewer.play.cur.heading - w), Math.cos(__viewer.play.cur.heading - w))) < 0.15, 'the Waiter turns to face the throw', 15000, st.yaw);
    await page.evaluate(() => { const ev = __viewer.play.events, push = ev.push; window.__lob = null; ev.push = (...a) => { for (const e of a) if (e.type === 'lob') __lob = e; return push.apply(ev, a); }; });
    await touch('touchEnd', []);
    await until(page, () => !!window.__lob, 'letting go lobs it');
    const lob = await page.evaluate(() => window.__lob), d = Math.hypot(lob.x - st.x, lob.z - st.z);
    const cfg = await page.evaluate(() => __viewer.play.cfg.bomb);
    assert.ok(Math.abs(d - cfg.maxDist) < 0.6, `thrown the full distance (${d.toFixed(2)} of ${cfg.maxDist})`);
    const dir = Math.atan2(lob.x - st.x, lob.z - st.z);
    assert.ok(Math.abs(Math.atan2(Math.sin(dir - want), Math.cos(dir - want))) < 0.15, 'thrown the aimed way');
    await until(page, () => __viewer.play.booms >= 1, 'it lands and bursts');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
