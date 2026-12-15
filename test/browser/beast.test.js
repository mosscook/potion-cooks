// The Beast avatar in the asset viewer: it boots into play mode, the touch sticks and keys drive it, every
// gait shows up in the demo run, and it stays cheap to draw.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function open() {
  const o = await openPage(browser, 'src', 'viewer.html#beast');
  await o.page.waitForFunction(() => window.__viewer && window.__viewer.play, null, { timeout: 20000 });
  return o;
}
const state = page => page.evaluate(() => { const p = __viewer.play; return { ...p.cur, move: p.pad.move, steps: p.steps }; });

test('beast: demo runs reach every gait', async () => {
  const { page, errors, close } = await open();
  try {
    for (const g of ['stalk', 'walk', 'trot', 'lope', 'gallop']) {
      await page.evaluate(g => { __viewer.play.demo = g; }, g);
      await page.waitForFunction(g => __viewer.play.cur.gait === g, g, { timeout: 8000 });
    }
    // the gait label turns to gallop a little before full speed; it keeps building after that
    await page.waitForFunction(() => __viewer.play.cur.speed > 0.9 * __viewer.play.topSpeed, null, { timeout: 8000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('beast: the left touch stick runs it and the right one turns the camera', async () => {
  const { page, errors, close } = await open();
  try {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x: 200, y: 600, id: 1 }]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: 200, y: 600 - i * 10, id: 1 }]); await page.waitForTimeout(20); }
    // wait on the sim, not the clock: a slow runner draws fewer frames
    await page.waitForFunction(() => { const c = __viewer.play.cur; const top = __viewer.play.topSpeed; return c.speed > 0.8 * top && Math.hypot(c.x, c.z) > 0.3 * top; }, null, { timeout: 10000 });
    assert.ok((await state(page)).move.y > 0.9, 'stick pushed forward');
    const yaw0 = await page.evaluate(() => __viewer.play.cam.yaw);
    await touch('touchStart', [{ x: 200, y: 520, id: 1 }, { x: 880, y: 600, id: 2 }]);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: 200, y: 520, id: 1 }, { x: 880 + i * 10, y: 600, id: 2 }]); await page.waitForTimeout(20); }
    await page.waitForTimeout(400);
    assert.ok(Math.abs(await page.evaluate(() => __viewer.play.cam.yaw) - yaw0) > 0.3, 'camera turned');
    await touch('touchEnd', []);
    await page.waitForFunction(() => __viewer.play.cur.speed < 0.5, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('beast: Space jumps, and the frame stays cheap to draw', async () => {
  const { page, errors, close } = await open();
  try {
    await page.keyboard.down(' ');
    await page.waitForFunction(() => __viewer.play.cur.y > 0.3, null, { timeout: 3000 });
    await page.keyboard.up(' ');
    await page.waitForFunction(() => __viewer.play.cur.ground, null, { timeout: 3000 });
    // spine + legs + shadow lines and the ink spirit's few parts
    const draws = await page.evaluate(() => { let n = 0; __viewer.play.beast.root.traverse(o => { if (o.visible && (o.isLine || o.isMesh || o.isPoints || o.isSprite)) n++; }); return n; });
    assert.ok(draws <= 10, `${draws} draw calls`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
