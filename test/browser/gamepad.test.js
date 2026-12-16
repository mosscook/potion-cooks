// A game controller in the game: a fake standard-layout pad stands in for navigator.getGamepads, so the test can
// press its buttons and push its sticks. Start/A on the spirit maker plays, the left stick walks, RT fires at
// Launch, B leaves, the Waiter swings its mace on X, the right stick looks, and Back leaves at the hatch.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser, P;
const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Back: 8, Start: 9 };
before(async () => {
  browser = await openBrowser();
  P = await openPage(browser, 'src', 'index.html', { init: () => {
    const pad = { id: 'test pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
    window.__pad = { btn(n, on) { Object.assign(pad.buttons[n], { pressed: on, touched: on, value: on ? 1 : 0 }); }, axes(a) { pad.axes = a; } };
  } });
  await P.page.waitForFunction(() => window.__game, null, { timeout: 20000 });
});
after(async () => { await P?.close(); await browser?.close(); });
const game = (fn, arg) => P.page.evaluate(fn, arg);
async function until(fn, label, arg = null, timeout = 15000) {
  try { await P.page.waitForFunction(fn, arg, { timeout }); }
  catch (e) { throw new Error(`${label}: ${e.message}\n${JSON.stringify(await game(() => ({ phase: __game.S.phase, mode: __game.me.mode, av: __game.me.av && { kind: __game.me.av.kind, swing: __game.me.av.swing }, input: document.body.dataset.input, stick: __game.lookView.stick })))}`); }
}
// hold a button until the page reacts, then let it go and give the page a frame to see the release
async function press(name, fn, label) {
  await game(n => __pad.btn(n, true), BTN[name]);
  try { await until(fn, label); } finally { await game(n => __pad.btn(n, false), BTN[name]); await P.page.waitForTimeout(80); }
}

test('gamepad: A plays from the spirit maker, the left stick walks, RT fires, B leaves', async () => {
  await P.page.waitForSelector('#sm [data-a="close"]', { timeout: 20000 });
  await press('A', () => document.querySelector('#sm .padfocus')?.dataset.a === 'close', 'the first press rings Play');
  await press('A', () => !__game.maker && __game.S.phase === 'play', 'A on the spirit maker plays');
  assert.equal(await game(() => document.body.dataset.input), 'pad', 'the touch sticks fade while the controller plays');

  const p0 = await game(() => ({ x: __game.me.ax, z: __game.me.az }));
  await game(() => __pad.axes([0.9, 0, 0, 0]));
  await until(p => Math.hypot(__game.me.ax - p.x, __game.me.az - p.z) > 0.3, 'the left stick walks the deck', p0);
  await game(() => __pad.axes([0, 0, 0, 0]));
  await until(() => Math.abs(__game.me.stick?.x ?? 0) < 0.01, 'the stick comes back to rest');

  await game(() => __game.enterStation('launch'));
  await until(() => __game.me.mode === 'launch', 'in Launch');
  const n0 = await game(() => __game.launched);
  await press('RT', n => __game.launched > n, 'RT fires the launcher', n0);
  await press('B', () => __game.me.mode === 'deck', 'B leaves the station');
});

test('gamepad: the Waiter swings on A, rolls on B, jumps on RB, bow on Y, the right stick looks, B climbs in at the hatch', async () => {
  await game(() => { __game.send({ type: 'avatarKind', kind: 'waiter' }); __game.enterStation('exit'); });
  await until(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', 'out as the Waiter');
  await press('A', () => __game.me.av.swing.n >= 0, 'A swings the mace');
  await until(() => __game.me.av.swing.n < 0, 'the swing ends');
  await game(() => { const a = __game.me.av; a.x += 6; a.y = __game.world.hgt(a.x, a.z); });   // away from the hatch, so B rolls
  await press('B', () => __game.me.av.roll > 0, 'B rolls');
  await until(() => __game.me.av.roll <= 0 && __game.me.av.ground, 'the roll ends');
  await press('RB', () => !__game.me.av.ground, 'RB jumps');
  await until(() => __game.me.av.ground, 'lands');
  await game(n => __pad.btn(n, true), BTN.Y);
  await until(() => __game.me.av.mode === 'bow', 'Y raises the bow');
  await game(n => __pad.btn(n, false), BTN.Y);
  await until(() => __game.me.av.mode === 'mace', 'letting go of Y puts it straight away');
  await game(() => __pad.axes([0, 0, 0.8, 0]));
  await until(() => __game.lookView.stick.x > 0.5, 'the right stick is the look stick');
  await game(() => __pad.axes([0, 0, 0, 0]));
  await until(() => __game.lookView.stick.x === 0, 'the look stick comes back to rest');
  await game(() => __game.toHatch());
  await press('B', () => __game.me.mode === 'deck', 'B climbs back in at the hatch');
  assert.deepEqual(P.errors, []);
});
