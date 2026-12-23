// Boobytraps (Moss, 2026-12-17): one kind laid for each avatar, cleared only by a different one, so the family has
// to spot them, see them on the map and work together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, trapsOf, trapTargets, sendHome, TRAP_KINDS } from '../../src/sim/index.js';

const TP = CONTENT.balance.traps;
const quiet = { balance: { glow: { start: 200, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 } }, route: { patrons: { count: 0 } } };
const first = (g, kind) => trapsOf(g.world).findIndex(c => c.kind === kind);

// put player pid out as `kind` at (x, z), the cafe parked nearby (well inside the leash): 10 towards the middle, or
// to the side `side` (-1 / 1) says. It is parked before the avatar climbs out, so the hatch is never by a trap.
function outAt(g, pid, kind, x, z, heading = 0, side = x > 0 ? -1 : 1) {
  g.S.beetle.x = x + side * 10; g.S.beetle.z = z;
  g.cmd('avatarKind', { kind }, pid); g.cmd('enter', { station: 'exit' }, pid);
  const p = g.S.players[pid];
  Object.assign(p.av, { x, z, vx: 0, vz: 0, speed: 0, heading });
  if (kind !== 'overseer') p.av.y = g.world.hgt(x, z);
  return p;
}
const types = (ev, t) => ev.filter(e => e.type === t);

test('traps are laid along the route, the same on every machine, each kind there and clear of the path', () => {
  const a = makeWorld(CONTENT), b = makeWorld(CONTENT), L = trapsOf(a);
  assert.deepEqual(L, trapsOf(b));
  for (const kind of TRAP_KINDS) assert.equal(L.filter(t => t.kind === kind).length, TP.kinds[kind].count, kind);
  const G = a.route.glade;
  for (const t of L) {
    assert.ok(t.z > a.route.start.z && t.z < a.route.town.z && Math.abs(t.x) < 30, 'inside the corridor');
    assert.ok(Math.hypot(t.x - G.x, t.z - G.z) > G.r + 4, 'never in the Lantern Glade');
    assert.ok(a.pathDist(t.x, t.z) > 2.2, 'off the path the cafe walks');
    assert.ok(Math.abs(t.y - a.hgt(t.x, t.z)) < 1e-9, 'on the ground');
    assert.ok(!a.rockColliders.some(o => Math.hypot(o.x - t.x, o.z - t.z) < o.r), 'on open ground');
    if (t.kind === 'tripsilk') assert.ok(Math.abs(Math.hypot(t.bx - t.ax, t.bz - t.az) - TP.kinds.tripsilk.len) < 0.05, 'strung post to post');
  }
  // the kinds are each laid for one avatar and cleared by another, round all three
  const pairs = Object.values(TP.kinds).map(k => [k.catches, k.clearedBy]);
  for (const [c, d] of pairs) assert.notEqual(c, d);
  assert.deepEqual(new Set(pairs.map(p => p[0])), new Set(['beast', 'waiter', 'overseer']));
  assert.deepEqual(new Set(pairs.map(p => p[1])), new Set(['beast', 'waiter', 'overseer']));
  const g = setup({ over: quiet });
  assert.deepEqual(g.S.traps, L.map(() => ({ t: 0, s: 0, w: 0 })));
});

test('the Beast never spots a tangleroot; the Waiter does, from a few steps away, and everyone hears', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), k = first(g, 'tangleroot'), c = trapsOf(g.world)[k];
  outAt(g, 'p1', 'beast', c.x + TP.kinds.tangleroot.r + 0.6, c.z);
  g.run(g.secs(0.5));
  assert.equal(g.S.traps[k].s, 0, 'right beside it, the Beast has no idea');
  outAt(g, 'p2', 'waiter', c.x + TP.spot - 0.5, c.z + 0.3, 0, 1);   // (the cafe parked on the far side: its hatch away from the trap)
  const ev = types(g.run(2), 'trapSpot');
  assert.equal(ev.length, 1); assert.deepEqual([ev[0].k, ev[0].kind, ev[0].by], [k, 'tangleroot', 'p2']);
  assert.equal(ev[0].pid, undefined, 'no pid: a spotted trap is news for the whole family');
  assert.equal(g.S.traps[k].s, 1);
  assert.equal(types(g.run(g.secs(1)), 'trapSpot').length, 0, 'spotted once');
});

test('a tangleroot holds the Beast still and costs Glow, then lets go and sets itself again', () => {
  const g = setup({ over: quiet }), k = first(g, 'tangleroot'), c = trapsOf(g.world)[k], KC = TP.kinds.tangleroot;
  const p = outAt(g, 'p1', 'beast', c.x - 3, c.z, Math.PI / 2);
  const glow = g.S.cafe.glow; let ev = [];
  g.cmd('avatar', { x: 1, z: 0 });
  for (let i = 0; i < g.secs(2) && !p.av.trap; i++) ev.push(...g.run(1));
  const caught = types(ev, 'trapCaught')[0];
  assert.ok(caught && caught.who === 'p1' && caught.kind === 'tangleroot', 'ran into it');
  assert.ok(Math.abs(g.S.cafe.glow - (glow - KC.glow)) < 0.5, 'costs the cafe Glow');
  assert.ok(g.S.ledger.traps < 0, 'the ledger shows it');
  const x = p.av.x, z = p.av.z;
  g.run(g.secs(KC.hold - 1));
  assert.ok(Math.hypot(p.av.x - x, p.av.z - z) < 0.01, 'held still with the stick pushed');
  ev = g.run(g.secs(1.2));
  assert.equal(types(ev, 'trapFree').length, 1); assert.ok(!p.av.trap);
  assert.ok(g.S.traps[k].t > TP.rearm - 1.5, 'sprung: sets itself again after a while');
  g.cmd('avatar', { x: -1, z: 0 }); g.run(g.secs(1));
  assert.ok(Math.abs(p.av.x - x) > 1, 'runs off again');
  g.run(g.secs(TP.rearm)); assert.equal(g.S.traps[k].t, 0, 'set again');
});

test('the Waiter chops a spotted tangleroot: cleared for good, a bounty, and the Beast it held goes free', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), k = first(g, 'tangleroot'), c = trapsOf(g.world)[k];
  const beast = outAt(g, 'p1', 'beast', c.x + 0.2, c.z);
  g.run(2); assert.equal(beast.av.trap?.k, k, 'the Beast is caught');
  // the Waiter can't hit what it hasn't seen... it sees it as soon as it is near, though
  const w = outAt(g, 'p2', 'waiter', c.x, c.z - 1.1, 0);
  g.run(2); assert.ok(trapTargets(g.S, g.world, w.av, 5).some(t => t.id === 'tr' + k), 'a target for the Waiter');
  assert.ok(!trapTargets(g.S, g.world, beast.av, 5).some(t => t.id === 'tr' + k), 'never one for the Beast');
  const glow = g.S.cafe.glow, ev = [...g.cmd('avatarTap', { act: 'attack' }, 'p2'), ...g.run(g.secs(0.6))];
  const e = types(ev, 'trapCleared')[0];
  assert.ok(e && e.k === k && e.by === 'p2' && e.freed === 'p1', 'chopped, and the Beast is freed');
  assert.ok(!beast.av.trap);
  assert.ok(g.S.cafe.glow > glow + TP.bounty - 0.5, 'a bounty for the cafe');
  assert.equal(g.S.traps[k].t, -1);
  // gone: the Beast can run over the spot now
  beast.av.x = c.x; beast.av.z = c.z; g.run(g.secs(0.5));
  assert.ok(!beast.av.trap);
});

test('tripsilk trips a Waiter that walks into it, but not one that jumps it, and the Beast runs underneath', () => {
  const g = setup({ over: quiet }), k = first(g, 'tripsilk'), c = trapsOf(g.world)[k], KC = TP.kinds.tripsilk;
  // the Beast first: straight across the thread, nothing
  const nx = Math.cos(c.rot), nz = -Math.sin(c.rot);   // across the thread
  let p = outAt(g, 'p1', 'beast', c.x - nx * 0.15, c.z - nz * 0.15);
  g.run(g.secs(0.5)); assert.ok(!p.av.trap, 'the Beast runs under it');
  sendHome(g.S, g.world, 'p1');
  // a Waiter in the air over it: it misses
  p = outAt(g, 'p1', 'waiter', c.x, c.z);
  p.av.y = g.world.hgt(c.x, c.z) + 1.2; p.av.vy = 0; p.av.ground = false;
  g.run(1); assert.ok(!p.av.trap, 'jumped clear');
  // on its feet, it trips: held, Glow lost, some of the tank spilled
  Object.assign(p.av, { x: c.x, z: c.z, y: g.world.hgt(c.x, c.z), vy: 0, ground: true }); p.av.brew = 1;
  const ev = g.run(2), e = types(ev, 'trapCaught')[0];
  assert.ok(e && e.kind === 'tripsilk' && e.who === 'p1');
  assert.ok(Math.abs(p.av.brew - (1 - KC.spill)) < 0.01, 'the tank spills');
});

test('the Bird’s claw winds up a spotted tripsilk, and frees the Waiter it holds; pulled away too soon, it slips back', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), k = first(g, 'tripsilk'), c = trapsOf(g.world)[k], CL = CONTENT.balance.claw;
  const w = outAt(g, 'p1', 'waiter', c.x, c.z);
  g.run(2); assert.equal(w.av.trap?.k, k);
  const o = outAt(g, 'p2', 'overseer', c.x + 0.5, c.z); o.av.y = c.y + 5;
  g.cmd('claw', {}, 'p2'); g.run(g.secs(o.av.claw.T + CL.grip * 0.5));
  assert.ok(g.S.traps[k].w > 0.3 && g.S.traps[k].w < 1, 'winding');
  const ev = g.run(g.secs(CL.grip * 0.6 + 0.1)), e = types(ev, 'trapCleared')[0];
  assert.ok(e && e.by === 'p2' && e.freed === 'p1'); assert.ok(!w.av.trap);
  const k2 = trapsOf(g.world).findIndex((t, i) => t.kind === 'tripsilk' && i !== k), t2 = trapsOf(g.world)[k2];
  g.run(g.secs(2)); g.S.traps[k2].s = 1; g.S.beetle.x = t2.x + 8; g.S.beetle.z = t2.z; Object.assign(o.av, { x: t2.x, z: t2.z, y: t2.y + 5, vx: 0, vz: 0 });
  g.cmd('claw', {}, 'p2'); g.run(g.secs(o.av.claw.T + CL.grip * 0.6)); assert.ok(g.S.traps[k2].w > 0.3);
  o.av.x += 12; g.run(g.secs(1)); assert.ok(g.S.traps[k2].w < 0.3, 'slips back'); assert.equal(g.S.traps[k2].t, 0);
});

test('a burrshot swells under the Bird, fires if it stays, and drags it down; fly off in time, or high over it, and it misses', () => {
  const g = setup({ over: quiet }), k = first(g, 'burrshot'), c = trapsOf(g.world)[k], KC = TP.kinds.burrshot;
  const o = outAt(g, 'p1', 'overseer', c.x + KC.r + 3, c.z);
  g.run(g.secs(2));
  assert.equal(g.S.traps[k].s, 0, 'the Bird never spots the burrshot laid for it');
  o.av.y = c.y + KC.high + 1; Object.assign(o.av, { x: c.x, z: c.z }); g.run(g.secs(1.2)); assert.equal(g.S.traps[k].w, 0, 'high over it: out of reach'); o.av.y = c.y + 6;
  // over it, then away before it fires
  Object.assign(o.av, { x: c.x, z: c.z }); let ev = g.run(g.secs(KC.aim * 0.5));
  assert.equal(types(ev, 'trapSwell').length, 1); assert.ok(g.S.traps[k].w > 0.3);
  o.av.x = c.x + KC.r + 2; ev = g.run(g.secs(1));
  assert.equal(types(ev, 'trapCaught').length, 0, 'missed'); assert.equal(g.S.traps[k].w, 0, 'settled');
  // stays over it: fired, held and dragged low
  Object.assign(o.av, { x: c.x, z: c.z }); ev = g.run(g.secs(KC.aim + 0.2));
  assert.equal(types(ev, 'trapCaught')[0]?.kind, 'burrshot');
  g.run(g.secs(2));
  assert.ok(o.av.y - g.world.hgt(o.av.x, o.av.z) < KC.sink + 0.8, `dragged down low (${(o.av.y - g.world.hgt(o.av.x, o.av.z)).toFixed(2)})`);
  assert.ok(Math.hypot(o.av.x - c.x, o.av.z - c.z) < 0.01, 'held where it was caught');
});

test("the Beast's tail swing smashes a burrshot; the Waiter's mace only clanks off it", () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), k = first(g, 'burrshot'), c = trapsOf(g.world)[k];
  const w = outAt(g, 'p2', 'waiter', c.x, c.z - 0.8, 0);
  g.run(2); assert.equal(g.S.traps[k].s, 1, 'the Waiter spotted it');
  let ev = [...g.cmd('avatarTap', { act: 'attack' }, 'p2'), ...g.run(g.secs(0.6))];
  assert.equal(types(ev, 'trapClank')[0]?.by, 'p2'); assert.equal(g.S.traps[k].t, 0, 'still there');
  sendHome(g.S, g.world, 'p2'); assert.ok(!w.av);
  // the Beast roots beside it and swings its tail ball round through it
  const b = outAt(g, 'p1', 'beast', c.x + 1.2, c.z);
  ev = [];
  for (let i = 0; i < g.secs(4) && g.S.traps[k].t >= 0; i++) { const a = i * 0.12; ev.push(...g.run(1, [{ pid: 'p1', type: 'avatar', x: 0, z: 0, tail: true, tx: Math.sin(a), tz: Math.cos(a) }])); }
  const e = types(ev, 'trapCleared')[0];
  assert.ok(e && e.by === 'p1' && e.kind === 'burrshot', 'smashed by the tail ball');
  assert.ok(b.av);
});

test('a held avatar sent back in lets the trap go', () => {
  const g = setup({ over: quiet }), k = first(g, 'tangleroot'), c = trapsOf(g.world)[k];
  const p = outAt(g, 'p1', 'beast', c.x, c.z);
  g.run(2); assert.equal(p.av.trap?.k, k);
  const ev = sendHome(g.S, g.world, 'p1');   // what the online room does for a dropped player who comes back and picks the ship
  assert.equal(types(ev, 'trapFree').length, 1);
  assert.ok(g.S.traps[k].t > 0, 'sprung: sets itself again later');
});
