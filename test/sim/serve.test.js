// Serving at the Counter (sim/orders.js, sim/regulars.js, sim/linger.js; numbers in content/serve.js): order tickets
// and special requests, handing a drink to a chosen patron, the kinds' ways of taking it, the streak, the bell and the
// taster sip, regulars with their rumours and gifts, and guests lingering on the stools.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, withBots } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { ticketOf, seatAt, cleanSave, saveAfter, newSave, isSeen } from '../../src/sim/index.js';

const O = CONTENT.balance.orders, T = CONTENT.balance.tips, RG = CONTENT.balance.regulars, LG = CONTENT.balance.linger;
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

test('taking an order puts a ticket on the rail; a ticketed patron tips more and waits longer', () => {
  const g = counter(), { S } = g, s = inLine(g, 'spirit', 1);
  S.cafe.rack = [1, 1];
  const before = s.patience, out = g.cmd('order', { sid: s.id });
  const e = out.find(x => x.type === 'ordered'); assert.ok(e, types(out).join());
  assert.deepEqual(e.list, [1]); assert.ok(ticketOf(S, s.id)); assert.ok(s.patience > before + O.patience - 1);
  assert.equal(types(g.cmd('order', { sid: s.id })).includes('ordered'), false, 'one ticket each');
  const sv = g.cmd('drink', { i: 1 }).find(x => x.type === 'served');
  assert.ok(sv.tip >= T.quick + O.ticket, `tip ${sv.tip}`);
  g.run(1); assert.equal(ticketOf(S, s.id), null, 'off the rail once served');
});

test('only the Counter worker takes orders, and the rail holds so many', () => {
  const g = counter({ players: ['p1', 'p2'] }), { S } = g;
  const s = inLine(g); assert.equal(types(g.cmd('order', { sid: s.id }, 'p2')).includes('ordered'), false);
  for (let k = 0; k < O.rail + 1; k++) inLine(g, 'spirit', 0, 1, k);
  let n = 0, full = false;
  for (const o of S.spirits.filter(x => x.state === 'wait')) { const out = g.cmd('order', { sid: o.id }); n += types(out).includes('ordered'); full ||= types(out).includes('railFull'); }
  assert.equal(n, O.rail); assert.ok(full);
});

test('a special request topped from the pantry pays much more, with Growth and a pebble', () => {
  const g = counter({ over: { ...quiet, balance: { ...quiet.balance, orders: { special: { chance: { pillbug: 1 } } } } } }), { S } = g;
  const s = inLine(g, 'pillbug', 2); s.curl = 0; S.cafe.rack = [2];
  const top = g.cmd('order', { sid: s.id }).find(x => x.type === 'ordered').top;
  assert.ok(top >= 0, 'a topping'); S.cafe.pantry[top] = 1;
  s.curl = 0; S.orders.streak.n = 0;
  const out = g.cmd('drink', { i: 2, sid: s.id });
  const sv = out.find(x => x.type === 'served'), tp = out.find(x => x.type === 'topped');
  assert.ok(tp && tp.ing === top); assert.equal(S.cafe.pantry[top], 0);
  assert.ok(sv.tip >= T.quick * O.special.tip + O.ticket + O.handed, `tip ${sv.tip}`);
  assert.ok(out.some(x => x.type === 'grew' && x.why === 'special')); assert.ok(out.some(x => x.type === 'pebble' && x.why === 'special'));
});

test("the Servor serves a ticket but never puts the topping on", () => {
  const g = counter(), { S } = g, s = inLine(g, 'spirit', 0);
  S.cafe.rack = [0];
  S.orders.rail.push({ sid: s.id, kind: 'spirit', list: [0], got: 0, top: ing('emberberry'), topped: false, reg: -1, usual: false });
  S.cafe.pantry[ing('emberberry')] = 1;
  withBots(g); g.cmd('enter', { station: 'automate' });
  const out = [...g.cmd('drink', { i: 1 }), ...g.run(g.secs(4))];   // Servor on (bot 1)
  assert.ok(out.some(x => x.type === 'served' && x.how === 'servor'), types(out).join());
  assert.equal(S.cafe.pantry[ing('emberberry')], 1);
});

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

test('a streak adds to each tip and ends when someone goes impatient', () => {
  const g = counter(), { S } = g; S.cafe.rack = [0, 0, 0, 0];
  const tips = [];
  for (let k = 0; k < 4; k++) { inLine(g, 'spirit', 0); tips.push(g.cmd('drink', { i: 0 }).find(x => x.type === 'served').tip); g.run(2); }
  assert.equal(S.orders.streak.n, 4); assert.equal(tips[3] - tips[0], 3 * O.streak.tipPer);
  const s = inLine(g, 'spirit', 2); s.patience = 0.01;
  const out = g.run(g.secs(0.5));
  assert.ok(types(out).includes('streakLost')); assert.equal(S.orders.streak.n, 0);
});

test('the bell calms the whole line and waits for its cooldown; a taster sip works once each', () => {
  const g = counter(), { S } = g, a = inLine(g, 'spirit', 0, 1, 0), b = inLine(g, 'spirit', 1, 1, 1);
  b.state = 'impatient'; a.patience = 2;
  assert.ok(types(g.cmd('bell')).includes('bell'));
  assert.equal(b.state, 'wait'); assert.ok(a.patience > 2 + O.bell.patience - 1);
  assert.equal(types(g.cmd('bell')).includes('bell'), false, 'cooling down');
  a.patience = 1; const glow = S.cafe.glow;
  assert.ok(types(g.cmd('taster', { sid: a.id })).includes('tasted')); assert.ok(a.patience > 10); assert.ok(S.cafe.glow < glow);
  assert.equal(types(g.cmd('taster', { sid: a.id })).includes('tasted'), false, 'once each');
});

test("the Old Hollow's ticket lists its whole order, and the line follows it", () => {
  const g = counter(), { S } = g, s = inLine(g, 'hollow', 0, 5);
  const list = g.cmd('order', { sid: s.id }).find(x => x.type === 'ordered').list;
  assert.equal(list.length, 5);
  S.cafe.rack = [...list];
  for (let k = 0; k < 4; k++) { assert.equal(s.want, list[k]); g.cmd('drink', { i: list[k] }); g.run(1); }
  assert.equal(s.want, list[4]);
});

test('a regular comes for the usual, tells a rumour the Map shows, and the save remembers them', () => {
  const g = counter({ over: { ...quiet, balance: { ...quiet.balance, regulars: { first: 1.2 } } } }), { S, world } = g;
  const out = g.run(g.secs(2)), e = out.find(x => x.type === 'regular');
  assert.ok(e, types(out).join()); assert.equal(e.back, false);
  const s = S.spirits.find(o => o.id === e.sid), c = RG.cast[e.reg];
  assert.equal(CONTENT.drinks[s.want].id, c.usual); assert.equal(s.kind, c.kind);
  Object.assign(s, { state: 'wait', since: S.time, patience: 20, x: S.beetle.x, z: S.beetle.z, left: 1, curl: 0 });
  const ord = g.cmd('order', { sid: s.id }).find(x => x.type === 'ordered');
  assert.equal(ord.top, ing(c.topping), 'the usual topping'); assert.equal(ord.reg, e.reg);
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
  const g = counter({ over: { ...quiet, balance: { ...quiet.balance, regulars: { first: 1.2 } } }, progress: { v: 2, stage: 'beetle', regs: { Pip: 1, Wisp: 1, 'Old Fen': 1, Tansy: 1, Mothmother: 1, Inky: 1, Sorrel: 1, Bramble: 1 } } }), { S } = g;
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
