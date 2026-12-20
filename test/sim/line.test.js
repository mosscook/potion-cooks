// Where the line stands (src/sim/line.js; Moss 2026-12-20, the brewing batch): the patron who's up steps up to the bar at
// its own spot, the next one waits just behind it, the rest stand back in rows (only the one who's up is at the bar); a walking cafe
// pulls its line after it in a snake; the Bar's two spots (sim/bar.js barSpot).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { alongBar, atTheBar, barSpotOf, upNext, lineMoving, slideStop, gameOf } from '../../src/sim/index.js';

const P = CONTENT.balance.bar, LN = P.line;
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };
const outOf = (S, s) => { const B = S.beetle; return (s.x - B.x) * -Math.cos(B.h) + (s.z - B.z) * Math.sin(B.h); };

// n plain patrons waiting in line by the window, in that order
function line(g, n) {
  const { S } = g, B = S.beetle, sp = S.spirits.filter(o => !o.decor);
  for (const s of sp) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  return sp.slice(0, n).map((s, k) => {
    Object.assign(s, { kind: 'spirit', want: k % 3, left: 1, state: 'wait', since: S.time - 1 + k * 0.01, patience: 999, need: 50, drain: 0, mood: 'gloomy', temp: null,
      x: B.x - Math.cos(B.h) * 3 + Math.sin(B.h) * (k - 2), z: B.z + Math.sin(B.h) * 3 + Math.cos(B.h) * (k - 2) });
    for (const k2 of ['hop', 'curl', 'alt', 'cling', 'reg']) delete s[k2];
    return s;
  });
}

test('the patron who is up steps up to the bar at its own spot; the next waits just behind it; the rest stand back', () => {
  const g = setup({ over: quiet }), { S } = g, L = line(g, 6);
  g.run(g.secs(4));
  const up = upNext(S, g.world); assert.equal(up.id, L[0].id, 'first in line is up');
  assert.ok(Math.abs(alongBar(S, up) - barSpotOf(g.world, up)) < 0.15, 'at its own spot along the bar');
  assert.ok(Math.abs(outOf(S, up) - LN.out) < 0.15 && atTheBar(S, g.world, up), 'right at the bar');
  assert.ok(!atTheBar(S, g.world, L[1]) && Math.abs(Math.abs(alongBar(S, L[1]) - alongBar(S, up)) - LN.deck.along) < 0.15 && Math.abs(outOf(S, L[1]) - LN.deck.out) < 0.3, 'the next one waits just behind it, off the bar');
  assert.deepEqual(L.filter(q => atTheBar(S, g.world, q)).map(q => q.id), [up.id], 'only the patron who is up stands at the bar');
  for (const s of L.slice(2)) assert.ok(!atTheBar(S, g.world, s) && outOf(S, s) >= LN.back - 0.3, 'the rest stand back');
  // spots differ from patron to patron, and stay inside the range
  const spots = S.spirits.filter(s => !s.decor).map(s => barSpotOf(g.world, s));
  assert.ok(new Set(spots.map(v => v.toFixed(2))).size > spots.length * 0.8, 'every patron its own spot');
  for (const v of spots) assert.ok(v >= LN.spots[0] - 1e-9 && v <= LN.spots[1] + 1e-9);
});

test('only patrons at the bar take a bottle: one that stops in front of the rows behind waits for another flick', () => {
  const g = setup({ over: quiet }), { S } = g;
  g.cmd('enter', { station: 'bar' }); const L = line(g, 6); g.run(g.secs(4));
  const o = S.bar.order; assert.ok(o, 'the order started'); assert.equal(o.sid, L[0].id);
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {   // brew it, any old how
    const b = S.cafe.brew;
    if (gameOf(b) === 'stir') g.cmd('brewTap'); else if (gameOf(b) === 'pour') { g.cmd('brewHold', { on: !b.hold }); g.run(2); } else { const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + s.grow); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); }
  }
  assert.ok(S.bar.order.q >= 0, 'brewed');
  // a spot along the bar in front of a patron in the rows, and nobody at the bar near it
  const back = L.slice(2).find(s => S.spirits.filter(q => atTheBar(S, g.world, q)).every(q => Math.abs(alongBar(S, q) - alongBar(S, s)) > P.slide.reach + 0.1));
  assert.ok(back, 'a back-row patron clear of the bar patrons');
  const to = alongBar(S, back), d = to - S.bar.order.at, v = Math.sign(d) * Math.sqrt(2 * P.slide.friction * Math.abs(d));
  const out = [...g.cmd('barSlide', { v }), ...g.run(g.secs(slideStop(g.world, S.bar.order.at, v).T + 0.3))];
  assert.ok(types(out).includes('barStop') && !types(out).includes('served'), 'it waits on the bar');
});

test('a walking cafe pulls its line after it in a snake, and they line up at the bar when it stops', () => {
  const g = setup({ over: quiet }), { S } = g, L = line(g, 5);
  g.run(g.secs(3));
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(3));
  g.cmd('stick', { x: 0.8, y: -1 }); g.run(g.secs(4)); g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(3));
  assert.ok(lineMoving(S, g.world), 'walking');
  const q = L.filter(s => s.state === 'wait'); assert.equal(q.length, 5, 'still in line');
  for (let k = 1; k < q.length; k++) { const d = Math.hypot(q[k].x - q[k - 1].x, q[k].z - q[k - 1].z); assert.ok(d < LN.snake.gap + 0.6, `each follows the one ahead (${d.toFixed(2)})`); }
  const B = S.beetle; assert.ok(Math.hypot(q[0].x - B.x, q[0].z - B.z) < 6, 'the first keeps beside the cafe');
  // stopped: the snake folds up at the bar again
  g.cmd('stick', { x: 0, y: 0 }); g.cmd('leave'); g.run(g.secs(6));
  assert.ok(!lineMoving(S, g.world)); assert.ok(atTheBar(S, g.world, upNext(S, g.world)), 'the one up is at the bar');
});

test('the Bar has two spots: step to the cauldron and back; leaving forgets it', () => {
  const g = setup({ over: quiet }), { S } = g, p = S.players.p1;
  g.cmd('barSpot', { spot: 'brew' }); assert.equal(p.barSpot, undefined, 'only at the Bar');
  g.cmd('enter', { station: 'bar' }); g.cmd('barSpot', { spot: 'brew' }); assert.equal(p.barSpot, 'brew');
  g.cmd('barSpot', { spot: 'serve' }); assert.equal(p.barSpot, undefined, 'the window is the default');
  g.cmd('barSpot', { spot: 'brew' }); g.cmd('leave'); g.run(2); assert.equal(p.barSpot, undefined);
  g.cmd('enter', { station: 'bar' }); assert.equal(p.barSpot, undefined, 'back at the window next time');
});
