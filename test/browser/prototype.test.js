// Play the prototype headless through every station, checking that the page reacts and logs no errors,
// then check the render side of the iPad perf budget in each view.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, BOT_EVOS } from './harness.mjs';
import { PERF_BUDGET } from '../perf-budget.js';

let browser, P;
before(async () => {
  browser = await openBrowser();
  P = await openPage(browser, 'src', 'index.html', { ...PERF_BUDGET.render.viewport, evo: BOT_EVOS });   // every bot (they are upgrades)
  await P.page.waitForFunction(() => window.__game, null, { timeout: 20000 });
});
after(async () => { await P?.close(); await browser?.close(); });
const game = (fn, arg) => P.page.evaluate(fn, arg);

test('the spirit maker first, then Play goes straight into the cafe', async () => {
  await P.page.waitForSelector('#sm [data-a="close"]', { timeout: 20000 });
  assert.equal(await game(() => __game.S.phase), 'title');
  assert.equal(await P.page.isVisible('#overlay'), false);   // no title card
  await P.page.fill('#sm [data-name]', 'Fern');
  await P.page.click('#sm [data-a="close"]');
  await P.page.waitForFunction(() => __game.S.phase === 'play' && __game.me.name === 'Fern', null, { timeout: 5000 });
  assert.equal(await P.page.isVisible('#overlay'), false);
  assert.equal(await P.page.$('#sm'), null);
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
    if (i !== 2) assert.equal(await P.page.isVisible('#bStir'), true, 'the brewing game button shows');   // Moss: bulbs are tapped in the view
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
    const a = await game(() => __game.launchTapPoint());
    // compare across rendered frames: wait for two more frames, however long a slow software renderer takes to draw
    // them (a fixed 150 ms could fall between the same two frames every time and run the loop out)
    await P.page.waitForFunction(f => __game.launchTapPoint().frame >= f + 2, a.frame, { timeout: 5000 });
    const b = await game(() => __game.launchTapPoint());
    if (b.onScreen && Math.hypot(a.x - b.x, a.y - b.y) < 2) { pt = b; break; }
  }
  assert.ok(pt, 'launch camera settled with the ground ahead on screen');
  const before = await game(() => __game.S.cafe.rack.length);
  // tap the ground ahead: the tap goes straight to the 3D view (a toast or panel over the spot can't swallow it),
  // at the settled ground point, and is repeated at the current ground point until a drink is in the air;
  // slow CI renderers can also take a few frames to run the next tick, so this waits rather than sleeping
  await P.page.waitForFunction(b => {
    if (__game.S.projectiles.length > 0 || __game.S.cafe.rack.length < b) return true;
    const c = document.getElementById('c'), q = __game.launchTapPoint(); window.__taps = (window.__taps || 0) + 1;
    // a quick tap (down then up): on the right half it first starts the floating look stick, and still lobs
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: q.x, clientY: q.y }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', clientX: q.x, clientY: q.y }));
    return false;
  }, before, { timeout: 8000, polling: 300 })
    .catch(async () => assert.fail('no drink flew: ' + JSON.stringify(await game(pt => ({ phase: __game.S.phase, mode: __game.me.mode, ammo: __game.me.ammo,
      fireCD: __game.me.fireCD, rack: __game.S.cafe.rack, glow: __game.S.cafe.glow, time: __game.S.time, settled: pt, taps: window.__taps,
      lastTap: __game.lastTap, now: __game.launchTapPoint(), probe: __game.probeTap(pt.x, pt.y) }), pt))));
  // the Fire button throws at the reticle, which sits where the middle of the view meets the ground
  await P.page.waitForFunction(() => !!__game.aim && __game.me.fireCD <= 0, null, { timeout: 5000 });
  const shots = await game(() => { __game.S.cafe.glow = __game.S.cafe.max; return __game.launched; });
  await P.page.click('#bFire');
  await P.page.waitForFunction(n => __game.launched > n, shots, { timeout: 8000 })
    .catch(async () => assert.fail('Fire did not throw: ' + JSON.stringify(await game(() => ({ aim: __game.aim, fireCD: __game.me.fireCD, ammo: __game.me.ammo, glow: __game.S.cafe.glow })))));
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('automate'); });
  // the bot buttons only appear once a tick has moved us to Automate, and the toggle only lands on the next tick,
  // so wait for each rather than sleeping (a slow CI renderer can go several hundred ms between frames)
  await P.page.waitForFunction(() => __game.me.mode === 'automate', null, { timeout: 5000 });
  await P.page.click('[data-bot="1"]');
  await P.page.waitForFunction(() => __game.S.cafe.bots.serv === true, null, { timeout: 5000 })
    .catch(async () => assert.fail('Servor did not switch on: ' + JSON.stringify(await game(() => ({ mode: __game.me.mode, bots: __game.S.cafe.bots, time: __game.S.time })))));
  assert.deepEqual(P.errors, []);
});

test('Exit: run outside as the Beast, then come back in', async () => {
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('exit'); });
  await P.page.waitForFunction(() => __game.me.mode === 'exit' && !!__game.me.av, null, { timeout: 3000 });
  assert.equal(await P.page.isVisible('#bJump'), true, 'Jump button shows');
  await P.page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'beast') n++; }); return n === 1; }, null, { timeout: 3000 });   // the Beast is drawn outside
  // the Beast stands on the terrain, not on y = 0 (its paws reach the ground under it)
  await P.page.waitForTimeout(600);
  const feet = await game(() => { let b; __game.outside.scene.traverse(o => { if (o.name === 'beast') b = o; });
    const av = __game.me.av; return { paw: b.position.y + b.userData.pawY, ground: __game.world.hgt(av.x, av.z) }; });
  assert.ok(Math.abs(feet.paw - feet.ground) < 0.03, `paws ${feet.paw.toFixed(2)} vs ground ${feet.ground.toFixed(2)}`);
  const x0 = await game(() => __game.me.av.x);
  await P.page.keyboard.down('KeyW');
  await P.page.waitForFunction(x => Math.hypot(__game.me.av.x - x, 0) > 0.5 || __game.me.av.speed > 2, x0, { timeout: 5000 });
  await P.page.keyboard.up('KeyW');
  await P.page.keyboard.down('Space'); await P.page.waitForTimeout(150); await P.page.keyboard.up('Space');
  assert.equal(await game(() => __game.renderer.domElement && !!__game.world), true);
  // Leave sits in the top-left corner, away from Jump and the look stick
  const leave = await game(() => { const r = document.getElementById('bLeave').getBoundingClientRect(); return { x: r.x, y: r.y }; });
  assert.ok(leave.x < 100 && leave.y < 100, `Leave at ${JSON.stringify(leave)}`);
  // Leave works only back by the hatch (Moss, 2026-12-16): dimmed out in the forest, live again at the hatch
  await game(() => { const a = __game.me.av; a.x += 12; a.vx = a.vz = 0; });
  await P.page.waitForSelector('#bLeave[disabled]', { timeout: 15000 });
  await P.page.keyboard.press('KeyQ');
  await P.page.waitForFunction(() => [...document.querySelectorAll('#toasts div')].some(d => d.textContent.includes('Too far')), null, { timeout: 15000 });
  assert.equal(await game(() => __game.me.mode), 'exit', 'Q far from the hatch does nothing');
  await game(() => __game.toHatch());
  await P.page.waitForSelector('#bLeave:not([disabled])', { timeout: 15000 });
  await P.page.click('#bLeave');
  await P.page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 15000 });
  assert.deepEqual(P.errors, []);
});

test('Exit: pick the Waiter on the Exit pad, swing the mace, shoot the bow in first person, come back and go out as the Beast', async () => {
  const wait = (fn, label, arg = null) => P.page.waitForFunction(fn, arg, { timeout: 15000 }).catch(async e => assert.fail(`${label}: ${e.message} ${JSON.stringify(await game(() => ({ mode: __game.me.mode, av: __game.me.av && { kind: __game.me.av.kind, mode: __game.me.av.mode, bow: __game.me.av.bow, swing: __game.me.av.swing } })))}`));
  const press = async (sel, hold) => { const r = await game(s => { const e = document.querySelector(s).getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; }, sel);
    await P.page.mouse.move(r.x, r.y); await P.page.mouse.down(); if (hold) await wait(hold, sel); else await P.page.waitForTimeout(60); await P.page.mouse.up(); };
  // stand on the Exit pad: the two avatars replace Enter
  await game(() => { __game.send({ type: 'leave' }); const st = __game.CONTENT.stations.find(s => s.id === 'exit'); __game.me.ax = st.x; __game.me.az = st.z; });
  await wait(() => __game.me.mode === 'deck' && !document.getElementById('avPick').hidden && document.getElementById('act').hidden, 'picker shows on the Exit pad');
  await P.page.click('#avPick [data-k="waiter"]');
  await wait(() => __game.me.av?.kind === 'waiter' && __game.wout.active, 'steps out as the Waiter');
  assert.equal(await P.page.isVisible('.wp-btn.mace'), true, 'the Waiter buttons show');
  assert.equal(await P.page.isVisible('#avPick'), false, 'no picker outside: no swapping until back in');
  await P.page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'beast') n++; }); return n === 0; }, null, { timeout: 3000 });
  // a quick tap on Mace swings (the press goes to the sim at once)
  await press('.wp-btn.mace');
  await wait(() => __game.me.av.swing.n >= 0 || __game.me.av.swing.t > 0, 'Mace swings');
  // hold the right Bow: first person, the arrow draws; let go and it flies
  await press('.wp-btn.bow.right', () => __game.me.av.mode === 'bow' && __game.wout.fp && __game.me.av.bow.draw >= 1);
  await wait(() => __game.me.av.arrows.length > 0, 'letting go shoots');
  await wait(() => __game.me.av.mode === 'mace' && !__game.wout.fp, 'back to the mace');
  // hold Bomb: a white brew bomb goes up overhead; let go and it is lobbed (it takes a share of the tank)
  const brew = await game(() => __game.me.av.brew);
  await press('.wp-btn.bomb', () => __game.me.av.bomb.phase === 'hold');
  await wait(b => __game.me.av.bomb.phase === 'none' && __game.me.av.brew < b - 0.2, 'letting go lobs the bomb', brew);
  // back in at the hatch: the pad lights the Waiter (the last pick); go out as the Beast this time
  await game(() => { __game.toHatch(); __game.send({ type: 'leave' }); });
  await wait(() => __game.me.mode === 'deck' && !document.getElementById('avPick').hidden, 'back in, on the Exit pad');
  assert.equal(await game(() => document.querySelector('#avPick .sel').dataset.k), 'waiter', 'the pick is remembered');
  await P.page.click('#avPick [data-k="beast"]');
  await wait(() => __game.me.av?.kind === 'beast' && !__game.wout.active, 'steps out as the Beast');
  assert.equal(await P.page.isVisible('.wp-btn.mace'), false, 'the Waiter buttons hide');
  await game(() => __game.send({ type: 'leave' }));
  await wait(() => __game.me.mode === 'deck', 'back in');
  assert.deepEqual(P.errors, []);
});

test('the look stick turns and tilts the view; at Launch only the turn moves the launcher', async () => {
  // drag the right-hand look stick from its centre by (dx, dy) and hold until `done` is true in the page
  const drag = async (dx, dy, done, arg = null) => {
    const r = await game(() => { const b = document.getElementById('swivel').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await P.page.mouse.move(r.x, r.y); await P.page.mouse.down(); await P.page.mouse.move(r.x + dx, r.y + dy, { steps: 4 });
    await P.page.waitForFunction(done, arg, { timeout: 8000 }).finally(() => P.page.mouse.up());
  };
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('launch'); });
  await P.page.waitForFunction(() => __game.me.mode === 'launch' && !document.getElementById('swivel').classList.contains('off'), null, { timeout: 5000 });
  const yaw0 = await game(() => __game.me.launchYaw), pitch0 = await game(() => __game.lookView.launchPitch);
  await drag(0, -60, p0 => __game.lookView.launchPitch < p0 - 0.2, pitch0);
  assert.ok(Math.abs(await game(() => __game.me.launchYaw) - yaw0) < 0.05, 'tilting does not swivel the launcher');
  await drag(60, 0, y0 => Math.abs(__game.me.launchYaw - y0) > 0.2, yaw0);
  await game(() => { __game.send({ type: 'leave' }); __game.enterStation('counter'); });
  await P.page.waitForFunction(() => __game.me.mode === 'counter' && !document.getElementById('swivel').classList.contains('off'), null, { timeout: 5000 });
  await drag(-60, 40, () => __game.lookView.counterYaw > 0.2 && __game.lookView.counterPitch > 0.2);
  // on touch the look stick floats: a thumb anywhere on the right half of the view starts it there
  const y0 = await game(() => __game.lookView.counterYaw);
  await game(() => { const c = document.getElementById('c'), x = innerWidth * 0.7, y = innerHeight * 0.4;
    c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
    c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: x + 60, clientY: y })); });
  await P.page.waitForFunction(y0 => __game.lookView.counterYaw < y0 - 0.2, y0, { timeout: 8000 })
    .finally(() => game(() => document.getElementById('c').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'touch' }))));
  assert.equal(await game(() => __game.lookView.stick.x), 0, 'letting go recentres it');
  await game(() => __game.send({ type: 'leave' }));
  assert.deepEqual(P.errors, []);
});

for (const view of ['deck', 'steer', 'launch', 'counter', 'brew', 'automate', 'exit', 'map']) {
  test(`perf budget in the ${view} view`, async () => {
    await game(v => { __game.send({ type: 'leave' }); if (v !== 'deck') __game.enterStation(v); if (v === 'brew') __game.drinkAction(1); }, view);
    await P.page.waitForTimeout(700);
    const p = await game(() => ({ calls: __game.perf.calls, triangles: __game.perf.triangles, lines: __game.perf.lines }));
    const B = PERF_BUDGET.render;
    console.log(`  ${view}: ${p.calls} draw calls, ${p.triangles} triangles, ${p.lines} lines`);
    assert.ok(p.calls <= B.drawCalls, `${p.calls} draw calls > ${B.drawCalls}`);
    const tris = view === 'counter' ? B.trianglesTwoViews : B.triangles;   // the Counter's map inset draws the forest twice
    assert.ok(p.triangles <= tris, `${p.triangles} triangles > ${tris}`);
    assert.ok(p.lines <= B.lines, `${p.lines} lines > ${B.lines}`);
  });
}
test('the 3D view renders at most the budgeted height', async () => {
  const h = await game(() => __game.renderHeight);
  assert.ok(h > 0 && h <= PERF_BUDGET.render.renderHeight, `${h}`);
  assert.deepEqual(P.errors, []);
});
