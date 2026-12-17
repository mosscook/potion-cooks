// Patron kinds (content/patrons.js, src/sim/patrons.js): each kind's own rules, driven the way the game does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { right, queue } from '../../src/sim/index.js';

const rich = { balance: { glow: { start: 5000, max: 5000 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } };
// make the first non-decor spirit a fresh patron of this kind, fields as a new one would have
function as(g, kind, fields = {}) {
  const s = g.S.spirits.find(o => !o.decor), P = g.world.patrons[kind];
  for (const k of ['hop', 'curl', 'alt', 'cling']) delete s[k];
  Object.assign(s, { kind, left: P.servings, whiteHits: 0 });
  if (kind === 'hopper') s.hop = 0; if (kind === 'pillbug') s.curl = 0; if (kind === 'duskwing') s.alt = 1;
  return Object.assign(s, fields);
}
const atWindow = (g, s) => { const B = g.S.beetle, r = right(B); return { x: B.x + r.x * 2.9, z: B.z + r.z * 2.9 }; };

test('a run spawns a mix of kinds, each wanting drinks it likes', () => {
  const g = setup({ seed: 3, over: { route: { patrons: { count: 120, every: 3 } } } });
  const kinds = new Set(g.S.spirits.filter(o => !o.decor).map(o => o.kind));
  for (const k of ['spirit', 'drifter', 'hopper', 'strider', 'inchling', 'pillbug', 'duskwing']) assert.ok(kinds.has(k), `${k} turns up`);
  assert.ok(!kinds.has('hollow'), 'the boss does not come with the rest');
  const D = g.content.drinks;
  for (const s of g.S.spirits) { const P = g.world.patrons[s.kind]; if (P) assert.ok(P.tastes[D[s.want].id] > 0, `${s.kind} wants ${D[s.want].id}`); }
});

test('Hopper moves only in hops and hops the queue', () => {
  const g = setup({ over: rich }); g.run(g.secs(3));   // cafe opens
  const B = g.S.beetle, s = as(g, 'hopper', { state: 'crave', x: B.x + 14, z: B.z, need: 40, drain: 0 });
  const xs = []; for (let i = 0; i < g.secs(1.2); i++) { g.run(1); xs.push(s.x); }
  const still = xs.filter((x, i) => i && Math.abs(x - xs[i - 1]) < 1e-6).length;
  assert.ok(still > 5 && still < xs.length - 5, `pauses between hops (${still} still ticks of ${xs.length})`);
  g.run(g.secs(6));
  assert.equal(s.state, 'wait'); assert.equal(queue(g.S)[0], s, 'first in line');
});

test('Drifter never turns feral: it drifts off, and an Ember splash startles it away', () => {
  const g = setup({ over: rich }), s = as(g, 'drifter', { state: 'crave', need: 0, drain: 0 });
  assert.ok(types(g.run(2)).includes('driftedOff')); assert.equal(s.state, 'leave');
  g.run(g.secs(3)); assert.ok(!g.S.spirits.includes(s), 'gone');
  const g2 = setup({ over: rich }); g2.cmd('enter', { station: 'launch' }); g2.S.cafe.rack = [0];
  const B = g2.S.beetle, d = as(g2, 'drifter', { state: 'wander', x: B.x + 3, z: B.z + 12, vx: 0, vz: 0, need: 90, drain: 0, want: 1 });
  g2.cmd('drink', { i: 0 }); g2.cmd('fire', { x: d.x, z: d.z });
  assert.ok(g2.run(g2.secs(2)).some(e => e.type === 'driftedOff' && e.startled));
});

test('Strider stands off from the window and refuses White', () => {
  const g = setup({ over: rich }); g.run(g.secs(3));
  const B = g.S.beetle, s = as(g, 'strider', { state: 'crave', x: B.x + 20, z: B.z + 5, need: 40, drain: 0 });
  g.run(g.secs(8));
  assert.equal(s.state, 'crave', 'never joins the line');
  const d = Math.hypot(s.x - B.x, s.z - B.z); assert.ok(d > 6, `stands off (${d.toFixed(1)})`);
  g.cmd('enter', { station: 'launch' }); g.cmd('fire', { x: s.x, z: s.z });
  const ev = g.run(g.secs(2));
  assert.ok(types(ev).includes('refused')); assert.equal(s.whiteHits, 0);
});

test('Inchling takes four drinks; a feral one clings and slows the cafe', () => {
  const g = setup({ over: rich }); g.cmd('enter', { station: 'counter' }); g.run(g.secs(1));
  const s = as(g, 'inchling', { state: 'wait', since: g.S.time, patience: 50, need: 50, ...atWindow(g) });
  for (let k = 0; k < 4; k++) { g.S.cafe.rack = [s.want]; const ev = g.cmd('drink', { i: s.want }).find(e => e.type === 'served'); assert.equal(ev?.left, 3 - k); }
  assert.equal(s.state, 'content');
  const free = setup({ over: rich }), slow = setup({ over: rich });
  for (const h of [free, slow]) { h.cmd('enter', { station: 'steer' }); h.cmd('stick', { x: 0, y: -1 }); }
  const f = as(slow, 'inchling', { state: 'feral', need: 0, drain: 0, x: slow.S.beetle.x + 1, z: slow.S.beetle.z, hitCD: 99 });
  for (let i = 0; i < slow.secs(4); i++) { free.run(1); f.x = slow.S.beetle.x + 1; f.z = slow.S.beetle.z; slow.run(1); }
  assert.equal(f.cling, 1);
  assert.ok(slow.S.beetle.z < free.S.beetle.z - 1, `slowed: ${slow.S.beetle.z.toFixed(1)} vs ${free.S.beetle.z.toFixed(1)}`);
});

test('Pillbug curls up at a wrong drink, and drinks bounce off while it is curled', () => {
  const g = setup({ over: rich }); g.cmd('enter', { station: 'launch' });
  const B = g.S.beetle, s = as(g, 'pillbug', { state: 'wander', x: B.x + 3, z: B.z + 12, vx: 0, vz: 0, need: 90, drain: 0, want: 0 });
  g.S.cafe.rack = [1, 0]; g.cmd('drink', { i: 1 }); g.cmd('fire', { x: s.x, z: s.z }); g.run(g.secs(1.5));
  assert.ok(s.curl > 0, 'curled');
  g.S.players.p1.fireCD = 0; g.cmd('drink', { i: 0 }); g.cmd('fire', { x: s.x, z: s.z });
  const ev = g.run(g.secs(1.2));
  assert.ok(types(ev).includes('deflected')); assert.ok(!types(ev).includes('served'));
});

test('Duskwing snatches a drink out of the air', () => {
  const g = setup({ over: rich }); g.cmd('enter', { station: 'launch' });
  const B = g.S.beetle, s = as(g, 'duskwing', { state: 'wander', x: B.x, z: B.z + 14, vx: 0, vz: 0, need: 90, drain: 0, want: 1 });
  g.S.cafe.rack = [1]; g.cmd('drink', { i: 1 }); g.cmd('fire', { x: s.x, z: s.z });
  const ev = g.run(g.secs(2));
  assert.ok(types(ev).includes('snatched'), types(ev).join());
  assert.equal(ev.find(e => e.type === 'served')?.how, 'snatched');
});

test('Old Hollow walks in once past halfway; its stomp knocks the bots over', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 } } } });
  g.S.beetle.z = g.world.route.start.z + (g.world.route.town.z - g.world.route.start.z) * 0.55;
  const ev = g.run(2); const boss = ev.find(e => e.type === 'boss');
  assert.ok(boss); assert.equal(g.S.spirits.filter(o => o.kind === 'hollow').length, 1);
  g.run(g.secs(5)); assert.equal(g.S.spirits.filter(o => o.kind === 'hollow').length, 1, 'only once');
  const h = g.S.spirits.find(o => o.kind === 'hollow'); Object.assign(h, { state: 'crave', need: 0, drain: 0 });
  const st = g.run(2).find(e => e.type === 'stomp');
  assert.ok(st?.frenzy); assert.ok(g.S.cafe.stumble > 0, 'bots stumble');
});
