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
  await P.page.waitForFunction(() => __game.me.az > 6.6, null, { timeout: 5000 });   // Steer pad at z 7.6 (roomier cabin)
  await P.page.keyboard.up('KeyW');
  await P.page.keyboard.press('KeyE');
  await P.page.waitForFunction(() => __game.me.mode === 'steer', null, { timeout: 2000 });
  await P.page.keyboard.down('KeyW');
  const walked = await P.page.waitForFunction(() => __game.S.beetle.z > 10, null, { timeout: 15000 }).then(() => true, () => false);
  await P.page.keyboard.up('KeyW');
  assert.ok(walked, 'beetle walked');
  // desktop: the mouse looks around freely (yaw and pitch) without steering the beetle
  await P.page.mouse.move(500, 300);
  const h0 = await game(() => __game.S.beetle.h), v0 = await game(() => __game.steerView);
  await P.page.mouse.move(700, 380, { steps: 8 });
  const v1 = await game(() => __game.steerView);
  assert.ok(v1.yaw < v0.yaw - 0.3, `mouse right turns the view right (${v0.yaw} -> ${v1.yaw})`);
  assert.ok(v1.pitch > v0.pitch + 0.1, 'mouse down tips the view down');
  assert.ok(Math.abs(await game(() => __game.S.beetle.h) - h0) < 0.05, 'looking does not steer');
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
  for (let k = 0; k < 40; k++) {
    const a = await game(() => __game.launchTapPoint()); await P.page.waitForTimeout(150); const b = await game(() => __game.launchTapPoint());
    if (b.onScreen && Math.hypot(a.x - b.x, a.y - b.y) < 2) { pt = b; break; }
  }
  assert.ok(pt, 'launch camera settled with the ground ahead on screen');
  const before = await game(() => __game.S.cafe.rack.length);
  await P.page.mouse.click(pt.x, pt.y);
  // slow CI renderers can take a few frames to run the next tick, so wait for it rather than a fixed time
  await P.page.waitForFunction(b => __game.S.projectiles.length > 0 || __game.S.cafe.rack.length < b, before, { timeout: 5000 })
    .catch(async () => assert.fail('no drink flew: ' + JSON.stringify(await game(() => ({ phase: __game.S.phase, mode: __game.me.mode, ammo: __game.me.ammo,
      fireCD: __game.me.fireCD, rack: __game.S.cafe.rack, glow: __game.S.cafe.glow, time: __game.S.time, tap: pt })))));
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('automate'); });
  await P.page.waitForTimeout(200);
  await P.page.click('[data-bot="1"]');
  await P.page.waitForTimeout(200);
  assert.equal(await game(() => __game.S.cafe.bots.serv), true);
  assert.deepEqual(P.errors, []);
});

test('Exit: run outside as the Beast, then come back in', async () => {
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('exit'); });
  await P.page.waitForFunction(() => __game.me.mode === 'exit' && !!__game.me.av, null, { timeout: 3000 });
  assert.equal(await P.page.isVisible('#bJump'), true, 'Jump button shows');
  await P.page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'beast') n++; }); return n === 1; }, null, { timeout: 3000 });   // the Beast is drawn outside
  const x0 = await game(() => __game.me.av.x);
  await P.page.keyboard.down('KeyW');
  await P.page.waitForFunction(x => Math.hypot(__game.me.av.x - x, 0) > 0.5 || __game.me.av.speed > 2, x0, { timeout: 5000 });
  await P.page.keyboard.up('KeyW');
  await P.page.keyboard.down('Space'); await P.page.waitForTimeout(150); await P.page.keyboard.up('Space');
  assert.equal(await game(() => __game.renderer.domElement && !!__game.world), true);
  await game(() => __game.send({ type: 'leave' }));
  await P.page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 2000 });
  assert.deepEqual(P.errors, []);
});

for (const view of ['deck', 'steer', 'launch', 'counter', 'brew', 'automate', 'exit']) {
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
