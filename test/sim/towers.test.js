// The Overseer and its towers: floating, building, pouring (repair, refill, level up), salvage, the kit, feral bites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit } from './helpers.js';
import { newOverseer, stepOverseer, towerStat, buildCost } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const TW = CONTENT.balance.towers, OV = CONTENT.avatars.overseer;
const quiet = { balance: { glow: { start: 500, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } }, route: { patrons: { count: 0 } } };
// out as the Overseer, parked in the open; hover(x, z) puts it over a point beside the cafe
function overseer(over = quiet) {
  const g = setup({ over });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0;
  g.cmd('avatarKind', { kind: 'overseer' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1;
  g.hover = (dx, dz) => Object.assign(p.av, { x: g.S.beetle.x + dx, z: g.S.beetle.z + dz, vx: 0, vz: 0 });
  g.tower = (act, kind) => g.cmd('tower', { act, kind });
  return { g, p };
}
// a plain patron (this quiet route has none of its own): a copy of a town decor spirit, made a real one
function spirit(g, o) {
  const d = g.S.spirits.find(q => q.decor), s = { ...structuredClone(d), id: g.S.nextId++, decor: false, state: 'crave', need: 30, whiteHits: 0, hitCD: 0, stun: 0 };
  g.S.spirits.push(s); plainSpirit(g.S, q => q === s); return Object.assign(s, o);
}

test('the Overseer glides: eases into speed, drifts to a stop, floats at its altitude over the ground', () => {
  const flat = () => 2, o = newOverseer({ x: 0, y: 2, z: 0 }), dt = 1 / 60;
  stepOverseer(o, OV, { x: 1, z: 0 }, dt, flat);
  assert.ok(o.speed > 0 && o.speed < OV.maxSpeed * 0.2, 'slow to start');
  for (let i = 0; i < 300; i++) stepOverseer(o, OV, { x: 1, z: 0 }, dt, flat);
  assert.ok(o.speed > OV.maxSpeed * 0.95, 'reaches its speed');
  assert.ok(Math.abs(o.heading - Math.PI / 2) < 0.05, 'faces where it drifts');
  const v0 = o.speed; stepOverseer(o, OV, { x: 0, z: 0 }, dt, flat);
  assert.ok(o.speed > v0 * 0.95, 'glides on when let go');
  for (let i = 0; i < 600; i++) stepOverseer(o, OV, { x: 0, z: 0 }, dt, flat);
  assert.ok(o.speed < 0.1, 'and drifts to a stop');
  assert.ok(Math.abs(o.y - (2 + OV.altitude)) <= OV.bob + 0.05, 'floats at altitude');
});

test('out of the hatch as the Overseer: it rises, flies over rocks and stays on its leash', () => {
  const { g, p } = overseer();
  assert.equal(p.av.kind, 'overseer');
  const y0 = p.av.y; g.run(g.secs(3));
  assert.ok(p.av.y > y0 + OV.altitude * 0.8, 'rose up to its altitude');
  g.cmd('avatar', { x: 0, z: 1 }); g.run(g.secs(12));   // up the route (sideways the valley's edge stops it first)
  const d = Math.hypot(p.av.x - g.S.beetle.x, p.av.z - g.S.beetle.z);
  assert.ok(d <= OV.leash + 1e-6 && d > OV.leash - 1, `on the leash (${d.toFixed(2)})`);
  // a spirit right underneath can't reach it: nothing in the rules touches the Overseer
  assert.ok(!g.events.some(e => e.type === 'feralHit' && e.pid === 'p1'));
});

test('building a tower costs Glow, needs open ground, and only the Overseer can do it', () => {
  const { g } = overseer();
  const glow = g.S.cafe.glow;
  g.hover(0, 1); g.tower('build', 'sprinkler');
  assert.equal(g.S.towers.length, 0, 'too close to the cafe');
  assert.equal(g.events.at(-1).type, 'towerNo'); assert.equal(g.events.at(-1).why, 'spot');
  g.hover(7, 0); const ev = g.tower('build', 'sprinkler').find(e => e.type === 'towerBuilt');
  assert.ok(ev && !ev.kit); assert.equal(g.S.towers.length, 1);
  assert.equal(g.S.cafe.glow, glow - TW.kinds.sprinkler.cost);
  const t = g.S.towers[0];
  assert.equal(t.lvl, 1); assert.equal(t.hp, TW.kinds.sprinkler.hp[0]); assert.equal(t.tank, TW.kinds.sprinkler.tank[0]);
  g.hover(7.5, 0.5); g.tower('build', 'snare');
  assert.equal(g.S.towers.length, 1, 'not on top of another tower');
  g.hover(-7, 0); g.tower('build', 'snare'); assert.equal(g.S.towers.length, 2);
  // the Beast can't build
  g.cmd('avatarKind', { kind: 'beast' }); g.tower('build', 'sprinkler'); assert.equal(g.S.towers.length, 2);
  // nor without the Glow for it
  const poor = overseer({ ...quiet, balance: { ...quiet.balance, glow: { start: 10, max: 150 } } }).g;
  poor.hover(7, 0); poor.tower('build', 'sprinkler');
  assert.equal(poor.S.towers.length, 0); assert.equal(poor.events.at(-1).why, 'glow');
});

test('pouring brew repairs first, then refills, then levels a tower up', () => {
  const { g } = overseer();
  g.hover(7, 0); g.tower('build', 'sprinkler');
  const t = g.S.towers[0];
  t.hp = 1; t.tank = 2;
  let glow = g.S.cafe.glow;
  assert.equal(g.tower('pour').find(e => e.type === 'towerPour').what, 'repair');
  assert.equal(t.hp, 1 + TW.pour.repair); assert.equal(g.S.cafe.glow, glow - TW.pour.glow);
  g.tower('pour');   // hp to full
  assert.equal(t.hp, TW.kinds.sprinkler.hp[0]);
  assert.equal(g.tower('pour').find(e => e.type === 'towerPour').what, 'refill'); assert.equal(t.tank, TW.kinds.sprinkler.tank[0]);
  for (let i = 0; i < TW.ups[0] - 1; i++) assert.equal(g.tower('pour').find(e => e.type === 'towerPour').what, 'xp');
  const up = g.tower('pour').find(e => e.type === 'towerPour');
  assert.equal(up.what, 'up'); assert.equal(t.lvl, 2);
  assert.equal(t.hp, TW.kinds.sprinkler.hp[1]); assert.equal(t.tank, TW.kinds.sprinkler.tank[1]);
  for (let i = 0; i < TW.ups[1]; i++) g.tower('pour');
  assert.equal(t.lvl, 3);
  glow = g.S.cafe.glow; g.tower('pour');
  assert.equal(g.events.at(-1).why, 'full'); assert.equal(g.S.cafe.glow, glow, 'a full top-level tower takes nothing');
  assert.equal(t.spent, TW.kinds.sprinkler.cost + TW.pour.glow * (3 + TW.ups[0] + TW.ups[1]));
});

test('salvage gives back part of what went in; towers left behind fold into the kit and drop again free', () => {
  const { g } = overseer();
  g.hover(7, 0); g.tower('build', 'sprinkler'); g.tower('pour');   // a full tower: this pour is upgrade work
  const spent = g.S.towers[0].spent, glow = g.S.cafe.glow;
  const ev = g.tower('salvage').find(e => e.type === 'towerSalvaged');
  assert.equal(ev.back, Math.floor(spent * TW.salvage)); assert.equal(g.S.cafe.glow, glow + ev.back); assert.equal(g.S.towers.length, 0);
  // build two, then drive away: they pack up, keeping their level
  g.hover(7, 0); g.tower('build', 'sprinkler'); g.S.towers[0].lvl = 2;
  g.hover(-7, 0); g.tower('build', 'snare');
  g.S.beetle.z += TW.packDist + 10;
  const packed = g.run(1).filter(e => e.type === 'towerPacked');
  assert.equal(packed.length, 2); assert.equal(g.S.towers.length, 0);
  assert.deepEqual(g.S.kit.map(k => [k.kind, k.lvl]).sort(), [['snare', 1], ['sprinkler', 2]]);
  assert.equal(buildCost(g.S, g.world, 'sprinkler'), 0);
  const before = g.S.cafe.glow;
  g.hover(7, 0); const b = g.tower('build', 'sprinkler').find(e => e.type === 'towerBuilt');
  assert.ok(b.kit); assert.equal(b.lvl, 2); assert.equal(g.S.cafe.glow, before, 'free from the kit');
  assert.equal(g.S.kit.length, 1);
});

test('a sprinkler mists wanting spirits with white brew from its tank, and a snare slows spirits in its foam', () => {
  const { g } = overseer();
  g.hover(-7, 0); g.tower('build', 'sprinkler');   // beside the serving window (on the cafe's right, -x here)
  const t = g.S.towers[0], s = spirit(g, { x: t.x + 3, z: t.z });
  const tank = t.tank;
  const ev = g.run(g.secs(TW.kinds.sprinkler.every[0] * 3 + 0.2));
  assert.ok(ev.filter(e => e.type === 'towerMist').length >= 3);
  assert.equal(s.state, 'content', 'three mists satisfy it');
  assert.ok(t.tank < tank); assert.equal(t.earned, CONTENT.balance.launch.white.tip);
  // a snare slows a spirit walking through it
  g.hover(8, 0); g.tower('build', 'snare');
  const sn = g.S.towers[1];
  const a = spirit(g, { x: sn.x, z: sn.z - 0.5 });
  g.run(1); assert.equal(a.snared, TW.kinds.snare.slow[0]);
  a.x = sn.x + 10; g.run(2); assert.ok(!a.snared, 'free once out of the foam');
});

test('ferals chew a tower nearer than the cafe; a broken tower stops until a pour repairs it', () => {
  const { g } = overseer();
  g.hover(9, 0); g.tower('build', 'sprinkler');
  const t = g.S.towers[0], s = spirit(g, { x: t.x + 3, z: t.z, state: 'feral', need: -50 });
  t.tank = 0;   // it can't calm the feral down
  const ev = g.run(g.secs(30));
  assert.ok(types(ev).includes('towerHit')); assert.ok(types(ev).includes('towerBroken'));
  assert.ok(t.broken); assert.equal(t.hp, 0);
  assert.ok(!ev.some(e => e.type === 'feralHit' && ev.indexOf(e) < ev.findIndex(x => x.type === 'towerBroken')), 'the tower drew the bites first');
  g.hover(9, 0); g.tower('pour');
  assert.ok(!t.broken && t.hp > 0, 'repaired');
});

test('every Glow change is tallied by what it was for', () => {
  const { g } = overseer();
  g.S.ledger = {};
  g.hover(7, 0); g.tower('build', 'sprinkler'); g.tower('pour');
  assert.equal(g.S.ledger.towers, -(TW.kinds.sprinkler.cost + TW.pour.glow));
  g.tower('salvage'); assert.ok(g.S.ledger.salvage > 0);
});
