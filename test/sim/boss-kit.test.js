// The boss kit (src/sim/boss-kit.js, content/boss-kit.js, the generator sim/boss-gen.js): bosses as data with phases,
// focus points for every seat, pressures and an ecosystem. Old Wickhorn is the first one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { rollBoss, seatsOf, focusAt, focusOf, phaseOf, defOf, scaleFor } from '../../src/sim/index.js';
import { feature } from '../../src/sim/boss-kit.js';
import { CONTENT } from '../../src/content/index.js';

const KIT = CONTENT.balance.bosskit, W = KIT.bosses.wickhorn;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const DRINK = id => CONTENT.drinks.findIndex(d => d.id === id);
const quiet = { balance: { glow: { start: 140 }, waves: { on: false }, frenzy: { on: false }, crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, regulars: { first: 1e9 } } };

// Old Wickhorn called in and arrived (in its first phase), the cafe parked
function called(opts = {}) {
  const g = setup({ over: quiet, ...opts });
  g.S.beetle.z = 60; g.S.beetle.x = 0;
  g.cmd('devBossKit', { id: 'wickhorn' });
  const b = g.S.bosskit.list[0];
  for (let i = 0; i < g.secs(30) && b.st !== 'fight'; i++) g.run(1);
  assert.equal(b.st, 'fight', 'it arrived');
  return { g, b };
}
const pos = (g, b, k) => focusAt(g.world, b, k, {});
// land a drink at (x, z) as the launcher would (sp: a Bar special's topping)
function land(g, i, x, z, by = 'p1', sp) {
  g.S.projectiles.push({ id: g.S.nextId++, i, x, y: 3, z, vx: 0, vy: 0, vz: 0, t: 0, T: 0.01, g: 0, tx: x, tz: z, by, ...(sp !== undefined && { sp }) });
  return g.run(1);
}
// step player pid out as an avatar (beast | waiter | overseer), or up on the kite
function out(g, pid, kind) {
  if (kind === 'kite') { g.cmd('enter', { station: 'kite' }, pid); return g.S.players[pid]; }
  if (kind === 'overseer') { g.cmd('avatarKind', { kind }, pid); g.cmd('enter', { station: 'exit' }, pid); }
  else g.cmd('enter', { station: 'exit', kind }, pid);
  return g.S.players[pid];
}
// keep an avatar parked at (x, z) for t seconds
function park(g, p, x, z, t) { for (let i = 0; i < g.secs(t); i++) { p.av.x = x; p.av.z = z; p.av.vx = 0; p.av.vz = 0; g.run(1); } }
// open every focus point of the phase by hand (to skip ahead)
const openAll = (g, b) => { b.f.forEach((f, k) => { f.p = focusOf(g.world, phaseOf(g.world, b).foci[k]).need; f.seen = true; }); return g.run(1); };

test('Old Wickhorn is rumoured ahead with what it wants, then turns up on the road, once', () => {
  const g = setup({ over: quiet }), RT = g.world.route, e = KIT.list.find(o => o.id === 'wickhorn');
  const z = RT.start.z + e.at * (RT.town.z - RT.start.z);
  g.S.beetle.z = z - KIT.rumour + 1; g.S.beetle.x = 0;
  const r = g.run(1).find(o => o.type === 'bossRumour' && o.kind === 'wickhorn');
  assert.ok(r); assert.equal(r.name, W.name); assert.equal(r.want, W.drink); assert.equal(r.top, W.topping);
  g.S.beetle.z = z + 0.5;
  const ev = g.run(1).find(o => o.type === 'boss' && o.kind === 'wickhorn');
  assert.ok(ev); assert.equal(g.S.bosskit.list.length, 1);
  g.run(g.secs(2)); assert.equal(g.S.bosskit.list.length, 1, 'only once');
});

test('a larva with no launcher never meets a kit boss', () => {
  const g = setup({ over: quiet, progress: { v: 3, stage: 'larva', evo: [] } }), RT = g.world.route, e = KIT.list[0];
  const z = RT.start.z + e.at * (RT.town.z - RT.start.z);
  g.S.beetle.z = z - 10; g.run(1); g.S.beetle.z = z + 1; g.run(1);
  assert.equal(g.S.bosskit.list.length, 0); assert.equal(g.S.bosskit.said.wickhorn, 'skip');
});

test('every phase of every boss gives the air seat, a ground avatar and the inside crew a job', () => {
  const g = setup({ over: quiet });
  for (const [id, def] of Object.entries(KIT.bosses)) for (const ph of def.phases) {
    const s = seatsOf(g.world, ph); for (const seat of ['air', 'ground', 'inside']) assert.ok(s.has(seat), `${id} ${ph.id} has a ${seat} job`);
  }
  for (let seed = 1; seed <= 400; seed++) {
    const def = rollBoss(g.world, { seed, at: (seed % 11) / 10 });
    assert.ok(def.phases.length >= 2 && def.phases.length <= 3);
    assert.equal(def.phases.at(-1).foci.filter(f => f.look === 'maw').length, 1, 'it ends thirsty');
    for (const ph of def.phases) {
      const s = seatsOf(g.world, ph); for (const seat of ['air', 'ground', 'inside']) assert.ok(s.has(seat), `seed ${seed} ${ph.id} has a ${seat} job`);
      const slots = ph.foci.map(f => focusOf(g.world, f).slot + f.i); assert.equal(new Set(slots).size, slots.length, 'one focus point per slot');
      for (const f of ph.foci) assert.ok(KIT.bodies[def.body].slots[focusOf(g.world, f).slot][f.i], 'on a slot the body has');
      for (const f of ph.foci) assert.ok(Object.keys(focusOf(g.world, f).keys).length >= (f.look === 'maw' ? 1 : 2), 'a back door');
    }
  }
});

test('the generator: the same seed rolls the same boss; different seeds differ', () => {
  const g = setup({ over: quiet });
  assert.deepEqual(rollBoss(g.world, { seed: 99, at: 0.7 }), rollBoss(g.world, { seed: 99, at: 0.7 }));
  const names = new Set(), bodies = new Set(), firsts = new Set();
  for (let s = 1; s <= 60; s++) { const d = rollBoss(g.world, { seed: s, at: 0.8 }); names.add(d.name); bodies.add(d.body); firsts.add(d.phases[0].id); }
  assert.ok(names.size > 20); assert.equal(bodies.size, 2); assert.ok(firsts.size >= 3);
  // early on the road a rolled boss has two phases, later three
  assert.equal(rollBoss(g.world, { seed: 5, at: 0.2 }).phases.length, 2);
  assert.equal(rollBoss(g.world, { seed: 5, at: 0.9 }).phases.length, 3);
});

test('a rolled boss comes from the dev panel and plays on the same engine', () => {
  const g = setup({ over: quiet });
  g.S.beetle.z = 60;
  const ev = g.cmd('devBossKit', { seed: 4242, at: 0.8 });
  const b = g.S.bosskit.list[0]; assert.ok(b.gen && !b.def);
  assert.equal(ev.find(e => e.type === 'boss').name, rollBoss(g.world, { seed: 4242, at: 0.8 }).name);
  for (let i = 0; i < g.secs(30) && b.st !== 'fight'; i++) g.run(1);
  assert.equal(b.st, 'fight');
  for (let n = 0; n < defOf(g.world, b).phases.length; n++) openAll(g, b);
  assert.equal(b.st, 'leave'); assert.ok(g.events.some(e => e.type === 'bossWon' && e.bid === b.id));
});

test('lit antlers: an air seat hovering by a candle snuffs it; lit candles siphon Glow', () => {
  const { g, b } = called({ players: ['p1', 'p2'] });
  assert.equal(phaseOf(g.world, b).id, 'lit'); assert.equal(b.f.length, 4);
  const glow = g.S.cafe.glow; g.S.bosskit.list[0].next.stomp = 99; g.S.bosskit.list[0].next.brood = 99;
  g.run(g.secs(2)); assert.ok(g.S.cafe.glow < glow - W.phases[0].pressure.siphon * 4 * 1.5, 'siphoned by four candles');
  const bird = out(g, 'p2', 'overseer'), need = W.phases[0].foci[0].keys?.hover ?? KIT.looks.candle.keys.hover;
  const t = need * scaleFor(g.world, b.np);
  const over = () => { const q = pos(g, b, 0); bird.av.x = q.x; bird.av.z = q.z; bird.av.vx = bird.av.vz = 0; };   // it circles: follow the candle
  for (let i = 0; i < g.secs(t * 0.5); i++) { over(); g.run(1); }
  assert.ok(b.f[0].p > 0.3 && b.f[0].p < 1, 'halfway');
  let opened = false; for (let i = 0; i < g.secs(t) && !opened; i++) { over(); opened = g.run(1).some(e => e.type === 'kitOpen' && e.k === 0); }
  assert.ok(opened, 'snuffed'); assert.equal(b.f[1].p, 0, 'only the one it hovered by');
});

test('the back doors: Waiter arrows and launcher white shots snuff candles too; a mace does not', () => {
  const { g, b } = called();
  b.next.stomp = 99; b.next.brood = 99;
  const H = KIT.looks.candle.keys.hit, n = Math.ceil(H.n * scaleFor(g.world, b.np));
  const ev0 = []; const p = g.S.players.p1;
  assert.ok(feature.hit(g.S, g.world, { id: b.id + ':1', by: 'mace' }, p, ev0)); assert.ok(types(ev0).includes('bossRefused'));
  for (let i = 0; i < n; i++) feature.hit(g.S, g.world, { id: b.id + ':1', by: 'arrow', power: 1 }, p, ev0);
  assert.ok(types(ev0).includes('kitOpen'), 'arrows');
  const c = pos(g, b, 2), shots = Math.ceil(KIT.looks.candle.keys.white * scaleFor(g.world, b.np));
  let ev = []; for (let i = 0; i < shots; i++) ev.push(...land(g, g.world.content.whiteAmmo, c.x, c.z));
  assert.ok(ev.some(e => e.type === 'kitOpen' && e.k === 2), 'white shots');
  // the Waiter's targets list only the closed ones
  const out2 = []; feature.targets(g.S, g.world, { x: b.x, z: b.z }, 60, 0, out2);
  assert.deepEqual(out2.map(o => o.id).sort(), [b.id + ':0', b.id + ':3']);
});

test('stomps: a ring drops on the cafe; caught it costs Glow and a drink, dodged the boss staggers and keys count double', () => {
  const { g, b } = called(); b.next.brood = 99;
  const st = W.phases[0].pressure.stomp;
  b.next.stomp = 0.01; const warn = g.run(2).find(e => e.type === 'kitStompWarn'); assert.ok(warn); assert.ok(b.stomp);
  g.S.cafe.rack = [0, 1, 2]; const glow = g.S.cafe.glow;
  const hit = g.run(g.secs(st.warn + 0.2)).find(e => e.type === 'kitStomp'); assert.equal(hit.hit, true);
  assert.ok(g.S.cafe.glow < glow - st.hit + 0.5); assert.equal(g.S.cafe.rack.length, 2);
  b.next.stomp = 0.01; g.run(2); g.S.beetle.x += st.r + 2;   // the Steer walks the cafe out of the ring
  const dodged = g.run(g.secs(st.warn + 0.2)).find(e => e.type === 'kitStomp'); assert.equal(dodged.hit, false);
  assert.ok(b.stag > 0, 'it staggers');
  const ev = []; feature.hit(g.S, g.world, { id: b.id + ':0', by: 'arrow', power: 1 }, g.S.players.p1, ev);
  assert.ok(Math.abs(b.f[0].p - Math.min(1, 2 / (KIT.looks.candle.keys.hit.n * scaleFor(g.world, b.np)))) < 1e-3, 'double while staggered');
});

test('brood: hungry moths relight a snuffed candle; one served full drops a Dozy poppy sprig', () => {
  const { g, b } = called(); b.next.stomp = 99;
  const br = W.phases[0].eco.brood;
  b.next.brood = 0.01; g.run(2);
  const moth = g.S.spirits.find(s => s.kit === b.id); assert.ok(moth, 'a moth came out'); assert.equal(moth.kind, br.kind);
  b.f[0].p = 1; b.next.relight = 0.05;
  assert.ok(types(g.run(g.secs(0.5))).includes('kitRelit')); assert.equal(b.f[0].p, 0);
  const sprigs = g.S.bosses.sprigs.length;
  moth.state = 'content'; const drop = g.run(1).find(e => e.type === 'kitDrop');
  assert.ok(drop); assert.equal(drop.ing, br.drop); assert.equal(g.S.bosses.sprigs.length, sprigs + 1);
});

test('rooted: roots hold the cafe until a ground avatar stands by them; the heart lantern must be spotted, then wants the special', () => {
  const { g, b } = called({ players: ['p1', 'p2', 'p3'] });
  const ev1 = openAll(g, b); assert.ok(ev1.some(e => e.type === 'kitPaid' && e.ph === 0)); assert.equal(phaseOf(g.world, b).id, 'rooted');
  assert.ok(g.S.bosses.sprigs.length >= W.phases[1].eco.sprouts.n, 'poppies sprout round it');
  // held still
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  const z0 = g.S.beetle.z; g.run(g.secs(2)); assert.ok(Math.abs(g.S.beetle.z - z0) < 0.05, 'the cafe cannot walk');
  // the Beast stands by each root
  const beast = out(g, 'p2', 'beast'), t = KIT.looks.root.keys.stand * scaleFor(g.world, b.np) + 0.3;
  for (const k of [0, 1]) { const r = pos(g, b, k); park(g, beast, r.x, r.z, t); assert.ok(b.f[k].p >= 1, 'root ' + k); }
  assert.ok(!feature.hold(g.S, g.world), 'let go');
  g.cmd('stick', { x: 0, y: 0 });
  // the lantern: hidden, a drink landing on it does nothing; a kite flyer spots it
  const L = pos(g, b, 2); assert.equal(b.f[2].seen, false);
  assert.ok(!land(g, DRINK(W.drink), L.x, L.z).some(e => e.type === 'kitWork' || e.type === 'kitOpen'));
  const n0 = g.events.length, kite = out(g, 'p3', 'kite');
  for (let i = 0; i < g.secs(4) && !b.f[2].seen; i++) { kite.av.x = L.x; kite.av.z = L.z; g.run(1); }
  assert.ok(g.events.slice(n0).some(e => e.type === 'kitSpotted' && e.by === 'p3'), 'spotted from the kite');
  // plain Dew counts a third; the Bar's special (topped with Dozy poppy) opens it
  land(g, DRINK(W.drink), L.x, L.z); assert.ok(Math.abs(b.f[2].p - 0.34) < 1e-3);
  assert.ok(land(g, DRINK('ember'), L.x, L.z).some(e => e.type === 'bossRefused'), 'not that drink');
  const ev = land(g, DRINK(W.drink), L.x, L.z, 'p1', ING(W.topping));
  assert.ok(ev.some(e => e.type === 'kitPaid' && e.ph === 1), 'phase cleared');
  assert.equal(phaseOf(g.world, b).id, 'thirst');
});

test('thirsty, then content: the last phase pays the gift into the pantry; the boss walks off', () => {
  const { g, b } = called();
  openAll(g, b); openAll(g, b);
  assert.equal(phaseOf(g.world, b).id, 'thirst');
  const pebbles = g.S.prog.pebbles ?? 0, poppy = g.S.cafe.pantry?.[ING(W.topping)] ?? 0;
  // the sleepy brew lulls a poppy pod
  const podK = phaseOf(g.world, b).foci.findIndex(f => f.look === 'pod'), pod = pos(g, b, podK), ev = [];
  ev.push({ type: 'sleepySplash', id: 1, by: 'p1', x: pod.x, y: 0, z: pod.z, n: 0 });
  // (as the sleepy feature would push it this tick)
  const S = g.S; const before = b.f[podK].p; feature.step(S, g.world, 1 / 30, ev, { addGlow() {}, spawn() { return {}; } });
  assert.ok(b.f[podK].p > before, 'soothed');
  const won = openAll(g, b).find(e => e.type === 'bossWon');
  assert.ok(won); assert.equal(won.name, W.name); assert.equal(won.gift, W.gift[0]);
  assert.equal(g.S.cafe.pantry[ING(W.topping)], poppy + W.gift[1]);
  assert.ok((g.S.prog.pebbles ?? 0) >= pebbles);
  assert.equal(b.st, 'leave'); g.run(g.secs(KIT.leave + 1)); assert.equal(g.S.bosskit.list.length, 0, 'gone');
  assert.equal(g.S.bosskit.said.wickhorn, 'won');
});

test('out of patience it wanders off; phases already cleared stay paid', () => {
  const { g, b } = called();
  const paid = openAll(g, b).find(e => e.type === 'kitPaid'); assert.ok(paid);
  b.pt = W.phases[1].patience - 0.02;
  const ev = g.run(2).find(e => e.type === 'bossGone'); assert.equal(ev.why, 'tired'); assert.equal(b.st, 'leave');
});

test('needs scale with the family: alone it takes less hovering than with four', () => {
  assert.ok(scaleFor({ content: CONTENT }, 1) < scaleFor({ content: CONTENT }, 4));
  const one = called({ players: ['p1'] }).b, four = called({ players: ['p1', 'p2', 'p3', 'p4'] }).b;
  assert.equal(one.np, 1); assert.equal(four.np, 4);
});

test('the Bar offers a ticket for a kit boss special', async () => {
  const { g, b } = called();
  const { kitTickets, bossOrder } = await import('../../src/sim/index.js');
  const t = kitTickets(g.S, g.world); assert.equal(t.length, 1); assert.equal(t[0].bid, b.id);
  assert.equal(t[0].i, DRINK(W.drink)); assert.equal(t[0].ing, ING(W.topping)); assert.equal(t[0].name, W.name);
  assert.deepEqual(bossOrder(g.S, g.world, b.id), t[0]);
});
