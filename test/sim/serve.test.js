// Serving rack drinks at the old Counter (sim/orders.js, sim/regulars.js, sim/linger.js; numbers in content/serve.js):
// handing a drink to a chosen patron, the kinds' ways of taking it, regulars with their rumours and gifts, and guests
// lingering on the stools. (The ticket rail, special requests, the bell and the taster sip are retired; the streak
// moved to the Bar: test/sim/bar.test.js.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, withBots } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { readPatron, garnishFits, seatAt, cleanSave, saveAfter, newSave, isSeen } from '../../src/sim/index.js';

const O = CONTENT.balance.orders, RG = CONTENT.balance.regulars, LG = CONTENT.balance.linger;
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, regulars: { first: 9999 }, glow: { start: 120 } } };
const ing = id => CONTENT.ingredients.findIndex(g => g.id === id);

// at the Counter with the cafe open and the line empty
function counter(o = {}) {
  const g = setup({ over: quiet, ...o }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  g.cmd('enter', { station: 'counter' }); g.run(g.secs(1));
  assert.ok(S.cafe.open, 'the cafe opened');
  return g;
}
// put a patron in line at the window: kind, the drink it wants, servings left
function inLine(g, kind = 'spirit', want = 0, left = 1, k = 0) {
  const { S } = g, s = S.spirits.filter(o => !o.decor)[k];
  Object.assign(s, { kind, want, left, state: 'wait', since: S.time - 1 + k * 0.01, patience: 20, need: 50, drain: 0, x: S.beetle.x, z: S.beetle.z, curl: 0, hop: 0, tasted: 0 });
  delete s.reg; return s;
}

test('handing a drink to a chosen patron: the right one tips a little more, the wrong one costs patience', () => {
  const g = counter(), { S } = g, a = inLine(g, 'spirit', 0, 1, 0), b = inLine(g, 'spirit', 1, 1, 1);
  S.cafe.rack = [0, 1];
  const wrong = g.cmd('drink', { i: 0, sid: b.id });
  assert.ok(wrong.some(x => x.type === 'notTheirs' && x.hand)); g.run(1);
  assert.ok(b.patience < 20 - O.wrongPatience + 0.5, `patience ${b.patience}`); assert.equal(S.cafe.rack.length, 2, 'nothing taken');
  const sv = g.cmd('drink', { i: 1, sid: b.id }).find(x => x.type === 'served');
  assert.ok(sv && sv.aimed && sv.sid === b.id && sv.bonus >= O.handed, JSON.stringify(sv));
  assert.equal(a.state, 'wait', 'the first in line is still waiting');
});

test('a Hopper caught mid-hop tips extra; a shy Pillbug curled up in line takes nothing', () => {
  const g = counter(), { S, world } = g, h = inLine(g, 'hopper', 0, 1, 0), p = inLine(g, 'pillbug', 1, 1, 1);
  S.cafe.rack = [0, 1, 1];
  h.hop = world.patrons.hopper.sim.crouch + 0.01;
  const out = g.cmd('drink', { i: 0, sid: h.id });
  assert.ok(types(out).includes('caught'), types(out).join());
  p.curl = 1.5;
  assert.ok(types(g.cmd('drink', { i: 1, sid: p.id })).includes('deflected'));
  p.curl = 1.5;
  assert.equal(types(g.cmd('drink', { i: 1 })).includes('served'), false, 'the button skips a curled Pillbug too');
  p.curl = 0; assert.ok(types(g.cmd('drink', { i: 1 })).includes('served'));
});

test('a regular comes for the usual, tells a rumour the Map shows, and the save remembers them', () => {
  const g = counter({ over: { ...quiet, balance: { ...quiet.balance, regulars: { first: 1.2 } } } }), { S, world } = g;
  const out = g.run(g.secs(2)), e = out.find(x => x.type === 'regular');
  assert.ok(e, types(out).join()); assert.equal(e.back, false);
  const s = S.spirits.find(o => o.id === e.sid), c = RG.cast[e.reg];
  assert.equal(CONTENT.drinks[s.want].id, c.usual); assert.equal(s.kind, c.kind);
  Object.assign(s, { state: 'wait', since: S.time, patience: 20, x: S.beetle.x, z: S.beetle.z, left: 1, curl: 0 });
  // its mood always asks for its usual topping (sim/bar.js)
  delete s.mood; readPatron(S, world, s);
  assert.ok(garnishFits(world, s.mood, ing(c.topping)), `${c.name} is ${s.mood}: ${c.topping} fixes it`);
  S.cafe.rack = [s.want];
  const served = g.cmd('drink', { i: s.want });
  const r = served.find(x => x.type === 'rumour'); assert.ok(r, types(served).join());
  assert.ok(isSeen(S, world, r.x, r.z), 'the Map uncovers it'); assert.equal(S.regulars.pins.length, 1);
  assert.equal(S.prog.regs[c.name], 1);
  const save = cleanSave(saveAfter(newSave(world), S, 'won', world), world);
  assert.equal(save.regs[c.name], 1, 'kept in the family save');
  assert.equal(cleanSave({ ...save, regs: { Nobody: 4, [c.name]: 'x' } }, world).regs, undefined, 'unknown names and junk are dropped');
});

test('every second visit a regular leaves a gift', () => {
  const g = counter({ over: { ...quiet, balance: { ...quiet.balance, regulars: { first: 1.2 } } }, progress: { v: 3, stage: 'beetle', regs: { Pip: 1, Wisp: 1, 'Old Fen': 1, Tansy: 1, Mothmother: 1, Inky: 1, Sorrel: 1, Bramble: 1 } } }), { S } = g;
  const e = g.run(g.secs(2)).find(x => x.type === 'regular'); assert.ok(e.back, 'a known face');
  const s = S.spirits.find(o => o.id === e.sid); Object.assign(s, { state: 'wait', since: S.time, patience: 20, x: S.beetle.x, z: S.beetle.z, left: 1, curl: 0 });
  S.cafe.rack = [s.want];
  const out = g.cmd('drink', { i: s.want }), gift = out.find(x => x.type === 'gift');
  assert.ok(gift, types(out).join()); assert.equal(gift.ing, ing(RG.gift)); assert.equal(S.cafe.pantry[ing(RG.gift)], 1);
});

test('a patron served full at the window lingers on a stool, brings in Glow and calms ferals, and leaves when the cafe moves', () => {
  const g = counter(), { S, world } = g, s = inLine(g, 'spirit', 0);
  S.cafe.rack = [0];
  const out = g.cmd('drink', { i: 0 });
  assert.ok(out.some(x => x.type === 'guest' && x.sid === s.id), types(out).join());
  g.run(g.secs(3));
  const p = seatAt(S, world, s.seat);
  assert.equal(s.state, 'content'); assert.ok(Math.hypot(s.x - p.x, s.z - p.z) < 0.01, 'on its stool'); assert.ok(S.spirits.includes(s));
  assert.ok(S.ledger.guests > 0);
  const f = S.spirits.filter(o => !o.decor && o !== s)[0]; Object.assign(f, { state: 'feral', need: 40, x: S.beetle.x + 4, z: S.beetle.z, stun: 99 });
  const calm = g.run(g.secs(LG.time - 3.5));
  assert.ok(calm.some(x => x.type === 'calmed' && x.sid === f.id && x.by === 'guests'), 'the feral calmed');
  g.cmd('leave'); g.cmd('enter', { station: 'steer' });
  const left = [...g.cmd('stick', { x: 0, y: -1 }), ...g.run(g.secs(2))];
  assert.ok(left.some(x => x.type === 'guestLeft' && x.sid === s.id)); g.run(g.secs(4));
  assert.ok(!S.spirits.includes(s), 'floated away');
});
