// Burrower tracks (Moss, 2026-12-17): winding trails of prints that lead to buried Glow and ingredients.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { tracksOf, printsOf, inPatch, packSize } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const TK = CONTENT.balance.tracks;
const quiet = { balance: { glow: { start: 100, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 } }, route: { patrons: { count: 0 } } };

test('trails wind from beside the path to a stash, the same on every machine, in every length', () => {
  const a = setup({ over: quiet }), b = setup({ over: quiet, seed: 99 }), W = a.world, list = tracksOf(W);
  assert.equal(list.length, TK.count);
  assert.deepEqual(list, tracksOf(b.world), 'placed from the route, not the run');
  for (const k of Object.keys(TK.kinds)) assert.ok(list.some(t => t.kind === k), `has a ${k} trail`);
  for (const t of list) {
    const K = TK.kinds[t.kind];
    assert.ok(t.len >= K.len[0] && t.len <= K.len[1] + TK.step, `${t.kind} trail is ${t.len} m`);
    assert.ok(W.pathDist(...t.pts[0]) < 4, 'starts beside the path, where runners pass');
    assert.deepEqual([t.x, t.z], t.pts[t.pts.length - 1], 'ends at its stash');
    assert.ok(Math.hypot(t.x - t.pts[0][0], t.z - t.pts[0][1]) < t.len * 0.9, 'winds rather than running straight');
    for (const [x, z] of t.pts) {
      assert.ok(Math.abs(x) < TK.edge && W.creekBand(z) <= 0 && !W.onLog(x, z), `open ground at ${x}, ${z}`);
      assert.ok(!W.colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r), `not through a rock at ${x}, ${z}`);
      assert.ok(!W.brambles.some(p => inPatch(p, x, z)), `not through a bramble maze at ${x}, ${z}`);
    }
    assert.ok(t.glow > 0 && t.items.length === K.items && t.items.every(g => CONTENT.ingredients[g]), 'holds Glow and ingredients');
  }
  // trails keep apart
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++)
    for (const p of list[i].pts) for (const q of list[j].pts) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) >= TK.apart - 1e-6);
  // longer trails hide more
  const by = k => TK.kinds[k];
  assert.ok(by('long').glow > by('winding').glow && by('winding').glow > by('short').glow);
  assert.ok(by('long').items > by('short').items);
});

test('every print points the way the burrower went: toward the stash', () => {
  const g = setup({ over: quiet }), list = tracksOf(g.world), prints = printsOf(g.world);
  assert.ok(prints.length > 300);
  list.forEach((t, k) => {
    const mine = prints.filter(p => p.k === k);
    assert.ok(mine.length > t.len / TK.stride * 0.8, 'prints all along it');
    for (let i = 0; i < mine.length - 1; i++) {
      const p = mine[i], q = mine[i + 1], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      assert.ok((Math.sin(p.h) * dx + Math.cos(p.h) * dz) / d > 0.3, `trail ${k} print ${i} points on along the trail`);
      assert.equal(q.side, -p.side, 'left, right, left...');
    }
    const last = mine[mine.length - 1];
    assert.ok(Math.hypot(last.x - t.x, last.z - t.z) < 1.2, 'the last print is at the mound');
  });
});

// put player p1 out as `kind`, standing at stash k
function onStash(g, kind, k, pid = 'p1') {
  g.cmd('avatarKind', { kind }, pid); g.cmd('enter', { station: 'exit' }, pid);
  const p = g.S.players[pid], t = tracksOf(g.world)[k];
  g.S.beetle.x = t.x * 0.5; g.S.beetle.z = t.z - 8;
  Object.assign(p.av, { x: t.x, z: t.z, y: g.world.hgt(t.x, t.z), vx: 0, vz: 0 });
  return p;
}

test('the Beast digs a stash up by standing on it: Glow for the cafe, ingredients in its pack', () => {
  const g = setup({ over: quiet }), k = 0, t = tracksOf(g.world)[k], p = onStash(g, 'beast', k);
  const glow0 = g.S.cafe.glow;
  g.run(g.secs(TK.dig.beast * 0.5));
  assert.ok(g.S.tracks.dig[k] > 0.3 && g.S.tracks.dig[k] < 1, 'half dug');
  const ev = g.run(g.secs(TK.dig.beast * 0.6 + 0.2)).filter(e => e.type === 'trackDug');
  assert.equal(ev.length, 1); assert.equal(ev[0].k, k); assert.equal(ev[0].pid, 'p1');
  assert.deepEqual(ev[0].items, t.items); assert.deepEqual(p.pack, t.items);
  assert.ok(Math.abs(g.S.cafe.glow - (glow0 + t.glow)) < 0.6);
  assert.ok(g.S.ledger.treasure >= t.glow - 0.01, 'the ledger shows it');
  assert.ok(g.S.tracks.cold[k] > 0, 'dug: the trail goes cold');
  assert.equal(g.run(g.secs(3)).filter(e => e.type === 'trackDug').length, 0, 'only once');
});

test('the Waiter digs slower; the Overseer floats too high to dig', () => {
  const g = setup({ over: quiet }), k = 1;
  onStash(g, 'waiter', k); g.run(g.secs(TK.dig.beast + 0.1));
  assert.ok(g.S.tracks.cold[k] === 0 && g.S.tracks.dig[k] > 0, 'still digging when a Beast would be done');
  g.run(g.secs(TK.dig.waiter - TK.dig.beast + 0.3));
  assert.ok(g.S.tracks.cold[k] > 0, 'dug by the Waiter');
  const h = setup({ over: quiet }); onStash(h, 'overseer', k); h.run(h.secs(4));
  assert.equal(h.S.tracks.dig[k], 0); assert.equal(h.S.tracks.cold[k], 0);
});

test('half-dug earth falls back in when you walk off; a dug stash is buried again after a while', () => {
  const g = setup({ over: quiet }), k = 2, p = onStash(g, 'beast', k);
  g.run(g.secs(TK.dig.beast * 0.6));
  const half = g.S.tracks.dig[k]; assert.ok(half > 0.4);
  const t = tracksOf(g.world)[k], to = (x, z) => Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0 });
  to(t.pts[0][0], t.pts[0][1]); g.run(g.secs(0.5));   // back at the start of the trail
  assert.ok(g.S.tracks.dig[k] < half, 'falls back in');
  g.run(g.secs(half / TK.decay + 0.5)); assert.equal(g.S.tracks.dig[k], 0);
  to(t.x, t.z); g.run(g.secs(TK.dig.beast + 0.3)); assert.ok(g.S.tracks.cold[k] > 0);
  to(t.pts[0][0], t.pts[0][1]); g.run(g.secs(TK.renew + 1));
  assert.equal(g.S.tracks.cold[k], 0, 'buried again');
});

test('with a full pack, what does not fit waits in the hole for the next pack with room', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), list = tracksOf(g.world), k = list.findIndex(t => t.items.length >= 2);
  const p = onStash(g, 'beast', k);
  p.pack = Array(packSize(g.S, g.world, p.id) - 1).fill(0);   // one slot left
  const ev = g.run(g.secs(TK.dig.beast + 0.3)).find(e => e.type === 'trackDug');
  assert.equal(ev.items.length, 1); assert.equal(ev.left, list[k].items.length - 1);
  assert.equal(g.S.tracks.left[k].length, list[k].items.length - 1);
  // a second player out on foot picks up the rest
  const q = onStash(g, 'waiter', k, 'p2'); p.av.x += 6;
  const loot = g.run(g.secs(0.3)).filter(e => e.type === 'trackLoot');
  assert.equal(loot.length, 1); assert.equal(loot[0].pid, 'p2');
  assert.deepEqual(q.pack, list[k].items.slice(1)); assert.equal(g.S.tracks.left[k].length, 0);
});
