// Play the prototype headless through every station, checking that the page reacts and logs no errors,
// then check the render side of the iPad perf budget in each view.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { PERF_BUDGET } from '../perf-budget.js';

let browser, P;
before(async () => {
  browser = await openBrowser();
  P = await openPage(browser, 'src', 'index.html', PERF_BUDGET.render.viewport);
  await P.page.waitForFunction(() => window.__game, null, { timeout: 20000 });
});
after(async () => { await P?.close(); await browser?.close(); });
const game = (fn, arg) => P.page.evaluate(fn, arg);

test('title screen, then start a run', async () => {
  assert.equal(await game(() => __game.S.phase), 'title');
  await P.page.click('#bStart');
  await P.page.waitForTimeout(200);
  assert.equal(await game(() => __game.S.phase), 'play');
  assert.equal(await P.page.isVisible('#overlay'), false);
});

test('walk to the Steer pad with the keyboard and enter it', async () => {
  await P.page.keyboard.down('KeyW');
  await P.page.waitForFunction(() => __game.me.az > 5.6, null, { timeout: 5000 });
  await P.page.keyboard.up('KeyW');
  await P.page.keyboard.press('KeyE');
  await P.page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 2000 });
  await P.page.keyboard.down('KeyW');
  const walked = await P.page.waitForFunction(() => __game.S.beetle.z > 10, null, { timeout: 15000 }).then(() => true, () => false);
  await P.page.keyboard.up('KeyW');
  assert.ok(walked, 'beetle walked');
});

test('brew all three drinks with their mini games', async () => {
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('brew'); __game.S.cafe.glow = __game.S.cafe.max; });
  await P.page.waitForTimeout(100);
  for (const i of [0, 1, 2]) {
    await game(i => __game.drinkAction(i), i);
    await P.page.waitForFunction(() => !!__game.S.cafe.brew, null, { timeout: 2000 });
    assert.equal(await P.page.isVisible('#panel'), true);
    // finish quickly through the sim hooks: stir taps, quick pours, or let the bulbs wilt
    for (let k = 0; k < 40 && await game(() => !!__game.S.cafe.brew); k++) {
      await game(i => { if (i === 0) __game.brewTap(); if (i === 1) { __game.brewHold(true); } }, i);
      await P.page.waitForTimeout(i === 1 ? 250 : i === 2 ? 300 : 120);
      if (i === 1) await game(() => __game.brewHold(false));
    }
    assert.equal(await game(() => __game.S.cafe.brew), null, `drink ${i} finished`);
  }
});

test('counter, launch and automate all respond', async () => {
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('counter'); });
  await P.page.waitForFunction(() => __game.S.cafe.open, null, { timeout: 3000 });
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('launch'); });
  // load a drink we have, wait for the launch camera to settle, then tap the ground ahead
  // keep the run alive however long the slower CI renderer takes, and make sure there is a drink to throw
  await game(() => { __game.S.cafe.glow = __game.S.cafe.max; const i = __game.S.cafe.rack[0] ?? (__game.S.cafe.rack.push(0), 0); __game.drinkAction(i); });
  await P.page.waitForFunction(() => __game.me.mode === 'launch', null, { timeout: 3000 });
  // tap the ground 12 units ahead in the launch heading, once the camera has stopped moving (slow CI renderers
  // can take seconds to blend the camera over from the counter's window view)
  let pt = null;
  for (let k = 0; k < 60; k++) {
    const a = await game(() => __game.launchTapPoint()); await P.page.waitForTimeout(150); const b = await game(() => __game.launchTapPoint());
    // compare across rendered frames: on a slow software renderer two reads 150 ms apart can fall between the same two frames
    if (b.onScreen && b.frame >= a.frame + 2 && Math.hypot(a.x - b.x, a.y - b.y) < 2) { pt = b; break; }
  }
  assert.ok(pt, 'launch camera settled with the ground ahead on screen');
  const before = await game(() => __game.S.cafe.rack.length);
  // tap the ground ahead: the tap goes straight to the 3D view (a toast or panel over the spot can't swallow it),
  // at the settled ground point, and is repeated at the current ground point until a drink is in the air;
  // slow CI renderers can also take a few frames to run the next tick, so this waits rather than sleeping
  await P.page.waitForFunction(b => {
    if (__game.S.projectiles.length > 0 || __game.S.cafe.rack.length < b) return true;
    const c = document.getElementById('c'), q = __game.launchTapPoint(); window.__taps = (window.__taps || 0) + 1;
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: q.x, clientY: q.y }));
    return false;
  }, before, { timeout: 8000, polling: 300 })
    .catch(async () => assert.fail('no drink flew: ' + JSON.stringify(await game(pt => ({ phase: __game.S.phase, mode: __game.me.mode, ammo: __game.me.ammo,
      fireCD: __game.me.fireCD, rack: __game.S.cafe.rack, glow: __game.S.cafe.glow, time: __game.S.time, settled: pt, taps: window.__taps,
      lastTap: __game.lastTap, now: __game.launchTapPoint(), probe: __game.probeTap(pt.x, pt.y) }), pt))));
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('automate'); });
  // the bot buttons only appear once a tick has moved us to Automate, and the toggle only lands on the next tick,
  // so wait for each rather than sleeping (a slow CI renderer can go several hundred ms between frames)
  await P.page.waitForFunction(() => __game.me.mode === 'automate', null, { timeout: 5000 });
  await P.page.click('[data-bot="1"]');
  await P.page.waitForFunction(() => __game.S.cafe.bots.serv === true, null, { timeout: 5000 })
    .catch(async () => assert.fail('Servor did not switch on: ' + JSON.stringify(await game(() => ({ mode: __game.me.mode, bots: __game.S.cafe.bots, time: __game.S.time })))));
  assert.deepEqual(P.errors, []);
});

for (const view of ['deck', 'steer', 'launch', 'counter', 'brew', 'automate']) {
  test(`perf budget in the ${view} view`, async () => {
    await game(v => { __game.send({ type: 'leave' }); if (v !== 'deck') __game.enterStation(v); if (v === 'brew') __game.drinkAction(1); }, view);
    await P.page.waitForTimeout(700);
    const p = await game(() => ({ calls: __game.perf.calls, triangles: __game.perf.triangles, lines: __game.perf.lines }));
    const B = PERF_BUDGET.render;
    console.log(`  ${view}: ${p.calls} draw calls, ${p.triangles} triangles, ${p.lines} lines`);
    assert.ok(p.calls <= B.drawCalls, `${p.calls} draw calls > ${B.drawCalls}`);
    assert.ok(p.triangles <= B.triangles, `${p.triangles} triangles > ${B.triangles}`);
    assert.ok(p.lines <= B.lines, `${p.lines} lines > ${B.lines}`);
  });
}
test('the 3D view renders at most the budgeted height', async () => {
  const h = await game(() => __game.renderHeight);
  assert.ok(h > 0 && h <= PERF_BUDGET.render.renderHeight, `${h}`);
  assert.deepEqual(P.errors, []);
});
