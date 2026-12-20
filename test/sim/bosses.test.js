// Bosses (src/sim/bosses.js, content/bosses.js): Thornback coils round the cafe and wants a drink per segment, the
// Lantern Matriarch circles and dives and wants glimmering Dew, Old Hollow pays a reward; each is rumoured first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { tick, coilSpot, partOf, matriarchLow, bossAt } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';
import * as FEATURES from '../../src/sim/features.js';

const BK = CONTENT.balance.bosses, T = BK.thornback, M = BK.matriarch;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const DRINK = id => CONTENT.drinks.findIndex(d => d.id === id);
const quiet = { balance: { glow: { start: 140 }, waves: { on: false }, frenzy: { on: false }, crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, regulars: { first: 1e9 } } };
// a game with a boss called in (dev command); the cafe parked at a safe spot
function called(kind, opts = {}) {
  const g = setup({ over: quiet, ...opts });
  g.S.beetle.z = 60; g.S.beetle.x = -6;
  g.cmd('bossCall', { kind });
  return { g, b: g.S.bosses.list.find(o => o.kind === kind) };
}
// coil a Thornback round the cafe straight away
function coiled() {
  const { g, b } = called('thornback');
  const c = coilSpot(g.S, g.world, 0); b.x = c.x; b.z = c.z; g.run(2);
  assert.equal(b.st, 'coil');
  g.run(g.secs(3));
  return { g, b };
}
// land a drink on (x, z) as if the launcher threw it (white = the white brew)
// sp: the topping on a special brewed at the Bar (sim/bar.js), as the launcher throws it
function land(g, i, x, z, by = 'p1', sp) {
  g.S.projectiles.push({ id: g.S.nextId++, i, x, y: 3, z, vx: 0, vy: 0, vz: 0, t: 0, T: 0.01, g: 0, tx: x, tz: z, by, ...(sp !== undefined && { sp }) });
  return g.run(1);
}

test('each boss is rumoured as the cafe nears its spot, with what it wants, then turns up there', () => {
  const g = setup({ over: quiet }), RT = g.world.route, at = BK.list[0];
  const z = RT.start.z + bossAt(g.world, at) * (RT.town.z - RT.start.z);
  g.S.beetle.z = z - BK.rumour + 1; g.S.beetle.x = 0;
  const r = g.run(1).find(e => e.type === 'bossRumour');
  assert.equal(r.kind, at.kind); assert.ok(r.want && r.top, 'says what it wants');
  assert.ok(!g.S.bosses.list.length);
  g.S.beetle.z = z + 0.5;
  const ev = g.run(1).find(e => e.type === 'boss');
  assert.equal(ev.kind, at.kind); assert.equal(g.S.bosses.list.length, 1);
  g.run(g.secs(2)); assert.equal(g.S.bosses.list.length, 1, 'only once');
});

test('a larva with no launcher never meets Thornback or the Matriarch', () => {
  const g = setup({ over: quiet, progress: { v: 3, stage: 'larva', evo: [] } });
  assert.ok(g.S.cafe.stats.locked.includes('launch'));
  for (const e of BK.list.filter(o => o.kind !== 'hollow')) {
    const RT = g.world.route, z = RT.start.z + e.at * (RT.town.z - RT.start.z);
    g.S.beetle.z = z - 10; g.run(1); g.S.beetle.z = z + 1; g.run(1);
    assert.ok(!g.S.bosses.list.some(b => b.kind === e.kind)); assert.equal(g.S.bosses.said[e.kind], 'skip');
  }
});

test('Thornback crawls up, coils round the cafe, holds it still and squeezes Glow; sprigs sprout round it', () => {
  const { g, b } = called('thornback');
  assert.equal(b.st, 'come'); assert.equal(b.segs.length, T.segs);
  assert.deepEqual([...b.segs.map(s => s.want)].sort(), [0, 0, 1, 1, 2, 2], 'each drink twice');
  let coilT = null; for (let i = 0; i < g.secs(40) && coilT === null; i++) if (types(g.run(1)).includes('bossCoil')) coilT = i;
  assert.ok(coilT !== null, 'it reached the cafe');
  assert.equal(g.S.bosses.sprigs.length, T.sprigs.n);
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  const z0 = g.S.beetle.z, glow = g.S.cafe.glow; g.run(g.secs(3));
  assert.ok(Math.abs(g.S.beetle.z - z0) < 0.05, 'the cafe cannot walk');
  assert.ok(g.S.cafe.glow < glow - T.squeeze * T.segs * 2, 'squeezed');
  const c = coilSpot(g.S, g.world, 3); assert.ok(Math.hypot(b.segs[2].x - c.x, b.segs[2].z - c.z) < 0.6, 'wrapped round');
});

test('launched drinks: a segment drinks its own colour, white needs three hits, the head needs Thornrose on top', () => {
  const { g, b } = coiled();
  const s = b.segs[T.segs - 1], wrong = (s.want + 1) % 3;   // the tail, far from the head
  // a wrong drink where no segment nearby wants it is refused (move the others away for the test)
  const near = b.segs.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < T.hitR && o.want === wrong); for (const o of near) o.ok = true;
  assert.ok(types(land(g, wrong, s.x, s.z)).includes('bossRefused'));
  assert.ok(!s.ok);
  const ev = land(g, s.want, s.x, s.z).find(e => e.type === 'bossServed');
  assert.equal(ev.part, T.segs); assert.ok(s.ok);
  // white: three hits on one segment
  const w = b.segs.find(o => !o.ok);
  for (const o of b.segs) if (o !== w && !o.ok) { o.x += 50; }
  for (let k = 1; k < T.whiteHits; k++) assert.equal(land(g, g.world.content.whiteAmmo, w.x, w.z).find(e => e.type === 'bossWhite').hits, k);
  assert.ok(types(land(g, g.world.content.whiteAmmo, w.x, w.z)).includes('bossServed')); assert.ok(w.ok);
  // the head: an Ember with Thornrose on it, a special brewed at the Bar (sim/bar.js): a plain Ember won't do, even
  // with Thornrose in the pantry
  const ember = DRINK(T.head.want);
  b.x = coilSpot(g.S, g.world, 0).x; b.z = coilSpot(g.S, g.world, 0).z;
  g.S.cafe.pantry[ING('thornrose')] = 1;
  const need = land(g, ember, b.x, b.z).find(e => e.type === 'bossNeeds'); assert.equal(need.ing, T.head.topping); assert.ok(need.bar, 'from the Bar');
  assert.ok(land(g, ember, b.x, b.z, 'p1', ING('thornrose')).some(e => e.type === 'bossServed' && e.part === 0));
});

test('served whole, Thornback pays out, uncoils and lets the cafe go', () => {
  const { g, b } = coiled();
  for (const s of b.segs) s.ok = true; b.head.ok = true; g.S.cafe.glow = 60;
  const glow = g.S.cafe.glow, got = g.S.prog.got;
  const won = g.run(1).find(e => e.type === 'bossWon');
  assert.equal(won.kind, 'thornback'); assert.equal(won.pebbles, BK.reward.thornback.pebbles);
  assert.ok(g.S.cafe.glow > glow + BK.reward.thornback.glow - 1); assert.equal(g.S.prog.got - got, BK.reward.thornback.pebbles + 0);
  assert.equal(g.S.cafe.pantry[ING('thornrose')], 1, 'a Thornrose gift');
  assert.equal(b.st, 'leave'); assert.equal(g.S.bosses.said.thornback, 'won');
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  const z0 = g.S.beetle.z; g.run(g.secs(2)); assert.ok(g.S.beetle.z > z0 + 1, 'walking again');
  g.run(g.secs(15)); assert.ok(!g.S.bosses.list.length, 'crawled off');
});

test('the Waiter\'s mace trims a segment: the body flinches still and a Thornrose sprig drops for the Beast', () => {
  const { g, b } = coiled();
  g.S.bosses.sprigs.length = 0;
  g.cmd('avatarKind', { kind: 'waiter' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1, glow = g.S.cafe.glow;
  const e = { type: 'hit', id: b.id + ':2', by: 'mace', power: 1 };
  const out = [], feature = FEATURES.bosses;   // the hit hook, called the way the core calls it
  assert.equal(feature.hit(g.S, g.world, e, p, out), true);
  assert.ok(out.some(o => o.type === 'bossTrim' && o.sprig));
  assert.equal(b.stun, T.trim.stun); assert.equal(g.S.bosses.sprigs.length, 1); assert.equal(b.segs[1].wh, 1);
  // stunned: no squeeze
  const g0 = g.S.cafe.glow; g.run(g.secs(1)); assert.ok(g.S.cafe.glow >= g0 - 0.01, 'no squeeze while stunned');
  // the same segment again: no second sprig
  out.length = 0; b.segs[1].cd = 0; feature.hit(g.S, g.world, e, p, out); assert.equal(g.S.bosses.sprigs.length, 1);
  // a forager walks over the sprig and picks it up
  g.cmd('leave'); g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  const sp = g.S.bosses.sprigs[0]; Object.assign(p.av, { x: sp.x, z: sp.z, y: g.world.hgt(sp.x, sp.z) });
  const ev = g.run(1).find(o => o.type === 'sprigPicked');
  assert.equal(ev.ing, ING('thornrose')); assert.deepEqual(p.pack, [ING('thornrose')]); assert.equal(g.S.bosses.sprigs.length, 0);
  assert.ok(glow > 0);
});

test('Waiter targets: Thornback\'s parts, ids that lead back to it', () => {
  const { g, b } = coiled();
  const out = []; FEATURES.bosses.targets(g.S, g.world, { x: g.S.beetle.x, z: g.S.beetle.z }, 14, g.world.content.balance.avatar, out);
  assert.equal(out.length, T.segs + 1);
  for (const t of out) assert.equal(partOf(g.S, t.id).b, b);
  assert.equal(partOf(g.S, 42), null); assert.equal(partOf(g.S, 'c3'), null);
});

test('left coiled too long, the hungry segments split off as feral thornlings and it leaves', () => {
  const { g, b } = coiled();
  b.segs[0].ok = true; b.pat = 0.05;
  const n0 = g.S.spirits.length, ev = g.run(2);
  assert.equal(ev.find(e => e.type === 'bossGone').why, 'split');
  const th = g.S.spirits.filter(s => s.thornling);
  assert.equal(th.length, T.segs - 1); assert.equal(g.S.spirits.length - n0, T.segs - 1);
  assert.ok(th.every(s => s.state === 'feral'));
  assert.equal(b.st, 'leave'); assert.equal(g.S.bosses.said.thornback, 'gone');
});

test('the Lantern Matriarch circles with her riders and drinks from the lights, less when they are dimmed', () => {
  const { g, b } = called('matriarch');
  const riders = g.S.spirits.filter(s => s.rider === 1);
  assert.equal(riders.length, M.riders); assert.ok(riders.every(s => s.kind === 'duskwing'));
  g.run(g.secs(8)); assert.equal(b.st, 'circle');
  for (const s of riders) s.state = 'content';   // keep the riders out of the Glow sums
  b.dt = 1e9; b.dive = 0;
  const drink = () => { const a = g.S.cafe.glow; g.run(g.secs(2)); return a - g.S.cafe.glow; };
  g.S.cafe.open = false; const shut = drink();
  g.S.rest.on = true; g.S.rest.t = 0; const dark = drink(); g.S.rest.on = false;
  assert.ok(shut > M.siphon[1] * 1.5, `shut: drank ${shut}`);
  assert.ok(dark < shut * 0.5, 'resting in the dark: she can hardly drink');
  assert.ok(!matriarchLow(g.world, b), 'up high');
});

test('the Matriarch can be reached only on a dive, and only a Dew glimmering with Starmoth dust counts; riders drop the dust', () => {
  const { g, b } = called('matriarch');
  g.run(g.secs(8)); b.dt = 1e9;
  const dew = DRINK(M.want);
  assert.ok(!land(g, dew, b.x, b.z).some(e => e.type.startsWith('boss')), 'out of reach up high');
  // a rider served full drops Starmoth dust in the pantry
  const r = g.S.spirits.find(s => s.rider); r.state = 'content';
  const dust = g.run(1).find(e => e.type === 'riderDust'); assert.equal(dust.n, M.riderDust);
  assert.equal(g.S.cafe.pantry[ING(M.topping)], M.riderDust);
  // dive: down low for a moment
  b.dt = 0.01; let low = false; for (let i = 0; i < g.secs(M.dive.time) && !low; i++) { g.run(1); low = matriarchLow(g.world, b); }
  assert.ok(low, 'she came down');
  assert.ok(types(land(g, (dew + 1) % 3, b.x, b.z)).includes('bossRefused'), 'not her drink');
  const s1 = land(g, dew, b.x, b.z, 'p1', ING(M.topping)).find(e => e.type === 'bossServed'); assert.equal(s1.left, M.servings - 1);   // a special from the Bar (sim/bar.js)
  assert.equal(land(g, dew, b.x, b.z).find(e => e.type === 'bossNeeds').ing, M.topping, 'a plain Dew has no dust on it');
  // the rest of her servings: she is satisfied and pays
  b.got = M.servings - 1;
  const ev = land(g, dew, b.x, b.z, 'p1', ING(M.topping));
  assert.ok(ev.some(e => e.type === 'bossWon' && e.kind === 'matriarch')); assert.equal(b.st, 'leave');
});

test('kept waiting, the Matriarch settles on the shell and drinks hard until shooed off', () => {
  const { g, b } = called('matriarch');
  g.run(g.secs(8)); for (const s of g.S.spirits) if (s.rider) s.state = 'content';
  b.pat = 0.05; assert.ok(types(g.run(2)).includes('bossSettle'));
  g.run(g.secs(3)); assert.ok(matriarchLow(g.world, b));
  const a = g.S.cafe.glow; g.run(g.secs(2)); assert.ok(a - g.S.cafe.glow > M.settle.siphon * 1.5);
  let last; for (let k = 0; k < M.settle.shoo; k++) last = land(g, g.world.content.whiteAmmo, b.x, b.z);
  assert.equal(last.find(e => e.type === 'bossGone').why, 'shooed'); assert.equal(b.st, 'leave');
  g.run(g.secs(9)); assert.ok(!g.S.bosses.list.length);
});

test('Old Hollow served full pays its boss reward once', () => {
  const g = setup({ over: quiet });
  const s = g.S.spirits.find(o => !o.decor);
  s.kind = 'hollow'; s.crowd = 'boss'; s.state = 'content';
  const won = g.run(1).filter(e => e.type === 'bossWon');
  assert.equal(won.length, 1); assert.equal(won[0].kind, 'hollow'); assert.equal(g.S.bosses.said.hollow, 'won');
  assert.ok(!g.run(1).some(e => e.type === 'bossWon'));
});

test('a run with a boss is deterministic and survives a JSON copy', () => {
  const a = coiled().g, copy = JSON.parse(JSON.stringify(a.S));
  for (let i = 0; i < 900; i++) { tick(a.S, a.world); tick(copy, a.world); }
  assert.equal(JSON.stringify(copy), JSON.stringify(a.S));
});
