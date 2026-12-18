// The Waiter's kit and bow aim in the game (Moss 2026-12-17): the brew picker under the minimap (White by default, a
// bottle per drink with the rack's count), the bulb squeezer toggle that takes the Mace button's place and squirts while
// held, and the bow that comes up aimed where the view looks and keeps its aim for the next shot.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const until = async (page, fn, label, arg = null) => {
  try { await page.waitForFunction(fn, arg, { timeout: 15000 }); }
  catch (e) { throw new Error(`${label}: ${e.message} ${JSON.stringify(await page.evaluate(() => ({ fp: __game.wout.fp, fpK: __game.wout.fpK, aim: [__game.wout.aimYaw, __game.wout.aimPitch], av: [__game.me.av.mode, __game.me.av.aimPitch, __game.me.av.lock] })))}`); }
};
async function outAsWaiter(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
  await page.evaluate(() => { const g = __game; g.S.cafe.rack = [0, 1, 1, 2]; g.send({ type: 'enter', station: 'exit', kind: 'waiter' }); });
  await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
  await page.waitForSelector('#bKit:not([hidden])', { timeout: 15000 });
}

test('waiter kit: pick a brew and the squeezer from the picker; holding the button keeps squirting', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAsWaiter(page);
    assert.equal(await page.getAttribute('#bKit', 'data-potion'), 'white', 'White by default');
    await page.click('#bKit');
    await page.waitForSelector('#kitTray:not([hidden])');
    assert.equal(await page.textContent('.wk-opt[data-i="1"] b'), '2', 'the rack has two Dew');
    // the tray sits clear of the minimap and of the Waiter's own buttons
    const clear = await page.evaluate(() => {
      const t = document.getElementById('kitTray').getBoundingClientRect(), hit = r => r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
      return ![...document.querySelectorAll('.wp-btn, #inset')].filter(e => e.offsetParent !== null).some(e => hit(e.getBoundingClientRect())) && t.left >= 0;
    });
    assert.ok(clear, 'the tray overlaps nothing');
    await page.click('.wk-opt[data-i="1"]');
    await page.waitForFunction(() => __game.me.av.potion === 1 && document.getElementById('bKit').dataset.potion === '1', null, { timeout: 10000 });
    assert.equal(await page.isVisible('#kitTray'), false, 'picking closes the tray');
    await page.keyboard.press('KeyG');
    await page.waitForFunction(() => __game.me.av.gear === 'squeezer', null, { timeout: 10000 });
    assert.equal(await page.getAttribute('.wp-btn.mace', 'aria-label'), 'Squeezer', 'the Mace button is the squeezer now');
    const c = await page.evaluate(() => { const r = document.querySelector('.wp-btn.mace').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const ids = new Set();
    await page.mouse.move(c.x, c.y); await page.mouse.down();
    // up to ~6 s: on the slow CI runner the sim runs below real time, so 2 s saw only 2 squirts there
    for (let i = 0; i < 120 && ids.size < 3; i++) { for (const id of await page.evaluate(() => __game.me.av.drops.map(d => d.id))) ids.add(id); await page.waitForTimeout(50); }
    await page.mouse.up();
    assert.ok(ids.size >= 3, `held, it keeps squirting (${ids.size} squirts seen)`);
    await page.keyboard.press('Digit4');
    await page.waitForFunction(() => __game.me.av.potion === null, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waiter bow: tipping the view up aims the bow up, and the next shot keeps the last aim', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAsWaiter(page);
    // park every spirit far off so nothing gets locked
    await page.evaluate(() => { for (const s of __game.S.spirits) { s.x += 500; } });
    const cdp = await page.context().newCDPSession(page), touch = (type, tp) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: tp });
    const c = await page.evaluate(() => { const r = document.querySelector('.wp-btn.bow.right').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    // the camera tipped low, looking up
    await page.evaluate(() => { __game.wout.chase.pitch = 0.1; });
    await touch('touchStart', [{ ...c, id: 3 }]);
    await until(page, () => __game.wout.fp, 'first person');
    const p0 = await page.evaluate(() => __game.wout.aimPitch);
    assert.ok(p0 > 0.35, `the bow comes up aimed high (${p0.toFixed(2)})`);
    // a 100 px drag up climbs over half a radian (it took 0.45 before)
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: c.x, y: c.y - i * 10, id: 3 }]); await page.waitForTimeout(20); }
    await until(page, p => __game.wout.aimPitch > p + 0.5, 'the drag climbs', p0);
    await until(page, () => Math.abs(__game.me.av.aimPitch - __game.wout.aimPitch) < 0.01, 'the sim has the aim');
    await touch('touchEnd', []);
    await until(page, () => !__game.wout.fp, 'lowered');
    // the aim it had when it was lowered (a slow runner can still be taking in the last drag moves before the release)
    const aim = await page.evaluate(() => { const k = __game.wout.bowAim.st.keep; return { yaw: k.yaw, pitch: k.pitch }; });
    assert.ok(aim.pitch > 0.85, `still aimed high when lowered (${aim.pitch.toFixed(2)})`);
    // raised again before the view moves: the same aim
    await touch('touchStart', [{ ...c, id: 4 }]);
    await until(page, () => __game.wout.fp, 'raised again');
    const again = await page.evaluate(() => ({ yaw: __game.wout.aimYaw, pitch: __game.wout.aimPitch }));
    await touch('touchEnd', []);
    assert.ok(Math.abs(again.pitch - aim.pitch) < 0.02 && Math.abs(Math.atan2(Math.sin(again.yaw - aim.yaw), Math.cos(again.yaw - aim.yaw))) < 0.02, `kept its aim (${aim.pitch.toFixed(2)} -> ${again.pitch.toFixed(2)})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
