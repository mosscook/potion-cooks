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
  await o.page.evaluate(() => { const p = __viewer.play, k = 0.75; p.__t0 = performance.now(); p.__f0 = p.frames; p.spirits.list.forEach((q, i) => { q.e.body.pos.set(i ? 40 / k : 0, 0, i ? 40 / k : 0.8 / k); q.sp = 0; q.timer = 1e9; }); });
  return o;
}
// wait on the sim, not the clock: slow CI runners step the page a few times slower. On a timeout, say what the page
// was doing (frame rate, sim state, any NaN in the scene) so a failure on CI can be read from its log.
async function until(page, fn, label, timeout = 15000, arg = null) {
  try { await page.waitForFunction(fn, arg, { timeout }); }
  catch (e) { throw new Error(`${label}: ${e.message}\n${JSON.stringify(await diag(page))}`); }
}
const diag = page => page.evaluate(() => {
  const p = __viewer.play, c = p.cur, bad = o => Object.keys(o).filter(k => typeof o[k] === 'number' && !Number.isFinite(o[k]));
  const nan = [];
  const roots = { waiter: p.waiter.root, fairy: p.waiter.fairy, spirits: p.spirits.root, shots: p.shots.root };
  for (const [name, r] of Object.entries(roots)) r.traverse(o => { const a = o.geometry?.attributes?.position; if (!a) return; for (let i = 0; i < a.count * a.itemSize; i++) if (!Number.isFinite(a.array[i])) { nan.push(name + ':' + o.type + ':' + i); break; } });
  const now = performance.now(), fps = p.__t0 ? (p.frames - p.__f0) / ((now - p.__t0) / 1000) : null; p.__t0 = now; p.__f0 = p.frames;
  return { frames: p.frames, steps: p.steps, fps, mode: c.mode, bow: c.bow, lock: c.lock, soft: c.soft, roll: c.roll, rollCd: c.rollCd, gait: c.gait, ground: c.ground,
    pos: [c.x, c.y, c.z], badCur: bad(c), badView: bad(p.view), targets: p.lastTargets.map(t => [t.id, +t.x.toFixed(2), +t.z.toFixed(2)]), nan,
    pad: { bow: p.pad.bow, bowSide: p.pad.bowSide, look: p.pad.look, move: p.pad.move } };
});
const holdKey = async (page, key, fn, label, timeout) => { await page.keyboard.down(key); try { await until(page, fn, label, timeout); } finally { await page.keyboard.up(key); } };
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
    await until(page, () => __viewer.play.cur.soft === 'spirit0', 'soft target');
    await tap('.wp-btn.lock');
    await until(page, () => __viewer.play.cur.lock === 'spirit0', 'Lock tap locks on');
    // quick taps: the second and third queue the rest of the combo (the combo itself is covered by the sim tests)
    for (let i = 0; i < 3; i++) await tap('.wp-btn.mace', 0, 30);
    await until(page, () => __viewer.play.hits >= 1, 'Mace hits');
    await tap('.wp-btn.lock');
    await until(page, () => __viewer.play.cur.lock === null, 'second Lock tap lets go');
    await tap('.wp-btn.roll');
    await until(page, () => __viewer.play.cur.roll > 0 || __viewer.play.cur.rollCd > 0, 'Roll tap rolls');
    await page.waitForTimeout(500);
    // double jump (keys, for timing): hold the first jump to near its top, then press again
    await page.evaluate(() => { const p = __viewer.play, f = p.frame; window.__maxAir = 0; p.frame = (...a) => { f(...a); __maxAir = Math.max(__maxAir, p.cur.airJumps); }; });
    await page.keyboard.down(' ');
    await until(page, () => !__viewer.play.cur.ground && __viewer.play.cur.vy < 3, 'first jump nears its top');
    // let the page see the release for a frame before pressing again (a slow runner can fold both into one frame)
    await page.keyboard.up(' ');
    const f0 = await page.evaluate(() => __viewer.play.frames);
    await until(page, f => __viewer.play.frames > f + 1 || __viewer.play.cur.ground, 'a frame sees the release', 15000, f0);
    await page.keyboard.down(' ');
    await until(page, () => window.__maxAir === 1, 'second jump in the air');
    await page.keyboard.up(' ');
    await until(page, () => __viewer.play.cur.ground, 'lands');
    assert.deepEqual(errors, [], JSON.stringify(await diag(page)));
  } finally { await close(); }
});

test('waiter: holding Bomb lifts a white brew bomb overhead; letting go lobs it onto the locked spirit and it bursts', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page), c = await center(page, '.wp-btn.bomb'), l = await center(page, '.wp-btn.lock');
    await until(page, () => __viewer.play.cur.soft === 'spirit0', 'soft target');
    // locked on, the bomb lands on the spirit however long it was held
    await page.evaluate(() => { const q = __viewer.play.spirits.list[0]; q.e.body.pos.set(0, 0, 3 / 0.75); });
    await touch('touchStart', [{ ...l, id: 4 }]); await page.waitForTimeout(60); await touch('touchEnd', []);
    await until(page, () => __viewer.play.cur.lock === 'spirit0', 'locked on');
    const hits0 = await page.evaluate(() => __viewer.play.hits);
    await touch('touchStart', [{ ...c, id: 5 }]);
    await until(page, () => __viewer.play.cur.bomb.phase === 'hold', 'the bomb goes up overhead');
    await touch('touchEnd', []);
    await until(page, () => __viewer.play.booms >= 1, 'it lands and bursts');
    await until(page, h => __viewer.play.hits > h, 'the burst energizes the spirit', 15000, hits0);
    assert.ok(await page.evaluate(() => __viewer.play.cur.brew < 1), 'it took brew from the tank');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('waiter: holding the right Bow button goes first person, dragging aims, letting go shoots', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page);
    const c = await center(page, '.wp-btn.bow', 0);
    await touch('touchStart', [{ ...c, id: 3 }]);
    await until(page, () => __viewer.play.cur.mode === 'bow' && __viewer.play.fp, 'right Bow goes first person');
    const yaw0 = await page.evaluate(() => __viewer.play.aimYaw);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: c.x + i * 12, y: c.y, id: 3 }]); await page.waitForTimeout(20); }
    assert.ok(yaw0 - await page.evaluate(() => __viewer.play.aimYaw) > 0.2, 'dragging right turns the aim right');
    await until(page, () => __viewer.play.cur.bow.phase === 'draw' && __viewer.play.cur.bow.draw >= 1, 'full draw');
    assert.ok(await page.evaluate(() => getComputedStyle(document.querySelector('.wp-reticle')).display !== 'none'), 'reticle shows');
    // count loosed arrows from here on: an arrow at the spirit just ahead can hit and vanish between two polls on a
    // slow runner, so waiting to see one in flight is a race (it failed that way on CI)
    await page.evaluate(() => { const ev = __viewer.play.events, push = ev.push; window.__loosed = 0; ev.push = (...a) => { __loosed += a.filter(e => e.type === 'loose').length; return push.apply(ev, a); }; });
    await touch('touchEnd', []);
    await until(page, () => window.__loosed > 0 || __viewer.play.cur.arrows.length > 0, 'release shoots');
    await until(page, () => __viewer.play.cur.mode === 'mace' && !__viewer.play.fp, 'back to the mace');
    assert.deepEqual(errors, [], JSON.stringify(await diag(page)));
  } finally { await close(); }
});

test('waiter: with the left Bow button held, the right-hand stick moves (left-handed archery)', async () => {
  const { page, errors, close } = await open();
  try {
    const touch = await touchSession(page);
    const c = await center(page, '.wp-btn.bow', 1);
    assert.ok(c.x < 400, 'second Bow button is on the left');
    await touch('touchStart', [{ ...c, id: 1 }]);
    await until(page, () => __viewer.play.cur.mode === 'bow', 'left Bow goes to archery');
    await touch('touchStart', [{ ...c, id: 1 }, { x: 900, y: 420, id: 2 }]);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ ...c, id: 1 }, { x: 900, y: 420 - i * 10, id: 2 }]); await page.waitForTimeout(20); }
    await until(page, () => Math.hypot(__viewer.play.cur.x, __viewer.play.cur.z) > 0.3, 'right stick moves');
    await touch('touchEnd', []);
    assert.deepEqual(errors, [], JSON.stringify(await diag(page)));
  } finally { await close(); }
});

test('waiter: keys work and the frame stays cheap to draw', async () => {
  const { page, errors, close } = await open();
  try {
    await holdKey(page, 'w', () => __viewer.play.cur.gait === 'run', 'W runs');
    await page.keyboard.down('Shift'); await page.waitForTimeout(80); await page.keyboard.up('Shift');
    await until(page, () => __viewer.play.cur.roll > 0 || __viewer.play.cur.rollCd > 0, 'a quick Shift tap rolls');
    await holdKey(page, 'f', () => __viewer.play.cur.bow.draw >= 1, 'F draws the bow');
    await until(page, () => __viewer.play.cur.arrows.length > 0, 'letting go of F shoots');
    const draws = await page.evaluate(() => { let n = 0; for (const g of [__viewer.play.waiter.root, __viewer.play.waiter.fairy]) g.traverse(o => { if (o.visible && (o.isLine || o.isMesh || o.isPoints || o.isSprite)) n++; }); return n; });
    assert.ok(draws <= 18, `${draws} draw calls`);
    console.log('waiter page on this machine:', JSON.stringify(await diag(page)));
    assert.deepEqual(errors, [], JSON.stringify(await diag(page)));
  } finally { await close(); }
});

// Moss 2026-12-19: "keep leg style when using waiter avatar but still add the arms": the Waiter walks on its spirit's
// own legs (four legs, a cobra tail, a wheel...) or floats with it, arms and all; two legs are the frame's running legs
test("the Waiter walks on its spirit's own legs, and keeps its arms", async () => {
  const { page, errors, close } = await open();
  try {
    const drawn = () => page.evaluate(() => { const w = __viewer.play.waiter; let n = 0, bad = 0;
      w.root.traverse(o => { if (o.type !== 'LineSegments' || !o.visible) return; const a = o.geometry.attributes.position; n += o.geometry.drawRange.count === Infinity ? a.count : o.geometry.drawRange.count;
        for (let i = 0; i < a.count * 3; i++) if (!Number.isFinite(a.array[i])) bad++; });
      return { style: w.legStyle, n, bad }; });
    const after = async patch => { await page.evaluate(p => __viewer.play.waiter.set({ spirit: p }), patch); await page.waitForTimeout(400); return drawn(); };
    const two = await after({ legs: true, move: 'legs' });
    assert.equal(two.style, null);
    for (const move of ['quad', 'spider', 'slither', 'wheel', 'tentacles']) {
      const d = await after({ legs: true, move, legLen: 0.4 });
      assert.equal(d.style, move); assert.equal(d.bad, 0, move); assert.notEqual(d.n, two.n, `${move} draws its own legs`);
    }
    const float = await after({ legs: false });
    assert.equal(float.style, 'float'); assert.ok(float.n < two.n, 'floating: no legs, but the arms are still there'); assert.ok(float.n > 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
