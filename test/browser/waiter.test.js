// The Waiter avatar in the asset viewer: touch buttons drive the mace, roll and jumps, either Bow button goes to
// first-person archery (drag to aim, let go to shoot), Lock holds a practice spirit, and it stays cheap to draw.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function open() {
  const o = await openPage(browser, 'src', 'viewer.html#waiter');
  await o.page.waitForFunction(() => window.__viewer && window.__viewer.play && window.__viewer.play.waiter, null, { timeout: 20000 });
  // park the practice spirits: one just ahead, the rest far away, all standing still
  await o.page.evaluate(() => { const p = __viewer.play, k = 0.75; p.spirits.list.forEach((q, i) => { q.e.body.pos.set(i ? 40 / k : 0, 0, i ? 40 / k : 1.3 / k); q.sp = 0; q.timer = 1e9; }); });
  return o;
}
const center = async (page, sel, nth = 0) => page.evaluate(([s, n]) => { const r = document.querySelectorAll(s)[n].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, [sel, nth]);
async function touchSession(page) {
  const cdp = await page.context().newCDPSession(page);
  return (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
}

test('waiter: Mace swings and energizes a spirit, Lock holds it, Roll and double Jump work', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page);
    const tap = async (sel, n = 0, hold = 60) => { const c = await center(page, sel, n); await touch('touchStart', [{ ...c, id: 9 }]); await page.waitForTimeout(hold); await touch('touchEnd', []); };
    await page.waitForFunction(() => __viewer.play.cur.soft === 'spirit0', null, { timeout: 5000 });
    await tap('.wp-btn.lock');
    await page.waitForFunction(() => __viewer.play.cur.lock === 'spirit0', null, { timeout: 3000 });
    // quick taps: the second and third queue the rest of the combo (the combo itself is covered by the sim tests)
    for (let i = 0; i < 3; i++) await tap('.wp-btn.mace', 0, 30);
    await page.waitForFunction(() => __viewer.play.hits >= 1, null, { timeout: 5000 });
    await tap('.wp-btn.lock');
    await page.waitForFunction(() => __viewer.play.cur.lock === null, null, { timeout: 3000 });
    await tap('.wp-btn.roll');
    await page.waitForFunction(() => __viewer.play.cur.roll > 0 || __viewer.play.cur.rollCd > 0, null, { timeout: 3000 });
    await page.waitForTimeout(500);
    // double jump (keys, for timing): hold the first jump to near its top, then press again
    await page.evaluate(() => { const p = __viewer.play, f = p.frame; window.__maxAir = 0; p.frame = (...a) => { f(...a); __maxAir = Math.max(__maxAir, p.cur.airJumps); }; });
    await page.keyboard.down(' ');
    await page.waitForFunction(() => !__viewer.play.cur.ground && __viewer.play.cur.vy < 3, null, { timeout: 3000 });
    await page.keyboard.up(' '); await page.keyboard.down(' ');
    await page.waitForFunction(() => window.__maxAir === 1, null, { timeout: 3000 });
    await page.keyboard.up(' ');
    await page.waitForFunction(() => __viewer.play.cur.ground, null, { timeout: 4000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waiter: holding the right Bow button goes first person, dragging aims, letting go shoots', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page);
    const c = await center(page, '.wp-btn.bow', 0);
    await touch('touchStart', [{ ...c, id: 3 }]);
    await page.waitForFunction(() => __viewer.play.cur.mode === 'bow' && __viewer.play.fp, null, { timeout: 4000 });
    const yaw0 = await page.evaluate(() => __viewer.play.aimYaw);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: c.x + i * 12, y: c.y, id: 3 }]); await page.waitForTimeout(20); }
    assert.ok(yaw0 - await page.evaluate(() => __viewer.play.aimYaw) > 0.2, 'dragging right turns the aim right');
    await page.waitForFunction(() => __viewer.play.cur.bow.phase === 'draw' && __viewer.play.cur.bow.draw >= 1, null, { timeout: 4000 });
    assert.ok(await page.evaluate(() => getComputedStyle(document.querySelector('.wp-reticle')).display !== 'none'), 'reticle shows');
    await touch('touchEnd', []);
    await page.waitForFunction(() => __viewer.play.cur.arrows.length > 0, null, { timeout: 3000 });
    await page.waitForFunction(() => __viewer.play.cur.mode === 'mace' && !__viewer.play.fp, null, { timeout: 5000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waiter: with the left Bow button held, the right-hand stick moves (left-handed archery)', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page);
    const c = await center(page, '.wp-btn.bow', 1);
    assert.ok(c.x < 400, 'second Bow button is on the left');
    await touch('touchStart', [{ ...c, id: 1 }]);
    await page.waitForFunction(() => __viewer.play.cur.mode === 'bow', null, { timeout: 4000 });
    await touch('touchStart', [{ ...c, id: 1 }, { x: 900, y: 420, id: 2 }]);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ ...c, id: 1 }, { x: 900, y: 420 - i * 10, id: 2 }]); await page.waitForTimeout(20); }
    await page.waitForFunction(() => Math.hypot(__viewer.play.cur.x, __viewer.play.cur.z) > 0.3, null, { timeout: 5000 });
    await touch('touchEnd', []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waiter: keys work and the frame stays cheap to draw', async () => {
  const { page, errors, close } = await open();
  try {
    await page.keyboard.down('w'); await page.waitForFunction(() => __viewer.play.cur.gait === 'run', null, { timeout: 4000 }); await page.keyboard.up('w');
    await page.keyboard.down('Shift'); await page.waitForTimeout(80); await page.keyboard.up('Shift');
    await page.waitForFunction(() => __viewer.play.cur.rollCd > 0, null, { timeout: 3000 });
    await page.keyboard.down('f'); await page.waitForFunction(() => __viewer.play.cur.bow.draw >= 1, null, { timeout: 4000 }); await page.keyboard.up('f');
    await page.waitForFunction(() => __viewer.play.cur.arrows.length > 0, null, { timeout: 3000 });
    const draws = await page.evaluate(() => { let n = 0; for (const g of [__viewer.play.waiter.root, __viewer.play.waiter.fairy]) g.traverse(o => { if (o.visible && (o.isLine || o.isMesh || o.isPoints || o.isSprite)) n++; }); return n; });
    assert.ok(draws <= 18, `${draws} draw calls`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
