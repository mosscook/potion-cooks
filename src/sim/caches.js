// Energy out on the route for the Waiter (Moss, 2026-12-16): leafy glowing shrubs to whack, glowing nectar hives
// hanging from bent stalks to shoot down, and cracked plugs of rubble in big stones and the border walls that only a
// white brew bomb breaks open. Each pays out Glow for the cafe and brew for the Waiter's tank. Numbers in
// balance.caches.
//
//   world.caches   where each one is: [{ kind: 'shrub' | 'hive' | 'crack', x, z, y (ground), rot, ... }]. Static,
//                  rebuilt from content on every machine like the rocks and plants, so it is never sent.
//                  hive: bx, bz (where its stalk grows from); crack: rock (index in world.rocks), nx, nz (the way its face looks)
//   S.caches       per cache: 0 = ready; > 0 = seconds until it has grown back; -1 = broken open for good (a crack)
//
// The Waiter hits them like spirits (cacheTargets gives them as hit spheres, never lockable); cacheHit says what a hit does.
import { makeRandom, rand } from './rng.js';
import { yardOff } from './yard.js';

// ---------------------------------------------------------------- where they are (world building)
// T = terrain functions, rocks = every rock from world.js, plants = ingredient plants and brambles = bramble patches
// (both kept clear of). Uses its own
// generator so the client's decor and the plants keep their exact sequences.
export function placeCaches(content, T, rocks, perches = [], plants = [], brambles = []) {
  const C = content.balance.caches; if (!C) return [];
  const route = content.route, rnd = makeRandom((route.worldSeed | 0) * 7919 + 211), R = (a, b) => a + (b - a) * rnd();
  const inner = rocks.map((o, i) => ({ ...o, i })).filter(o => o.collide && Math.abs(o.x) < T.FLOOR + 6), border = rocks.map((o, i) => ({ ...o, i })).filter(o => o.collide && Math.abs(o.x) >= T.FLOOR + 6);
  const z0 = 26, z1 = route.town.z - 16, out = [];
  const clear = (x, z, pad) => !brambles.some(b => x > b.x0 - pad - 1 && x < b.x1 + pad + 1 && z > b.z0 - pad - 1 && z < b.z1 + pad + 1) && !inner.some(o => Math.hypot(o.x - x, o.z - z) < o.r * 0.92 + pad) && !perches.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad)
    && !plants.some(p => Math.hypot(p.x - x, p.z - z) < 1.6) && !out.some(c => Math.hypot(c.x - x, c.z - z) < 3);
  const dry = (x, z) => T.creekBand(z) < 0.15 && !T.onLog(x, z);
  const band = (n, count) => [z0 + (z1 - z0) * n / count, z0 + (z1 - z0) * (n + 1) / count];
  const fix = v => +v.toFixed(2);
  // shrubs: open ground beside the path, either side
  for (let n = 0; n < (C.shrub?.count || 0); n++) {
    const [lo, hi] = band(n, C.shrub.count);
    for (let t = 0; t < 60; t++) {
      const x = (n % 2 ? 1 : -1) * R(3.5, 24), z = R(lo, hi), d = T.pathDist(x, z);
      if (d < 2.2 || !dry(x, z) || !clear(x, z, 1.2)) continue;
      out.push({ kind: 'shrub', x: fix(x), z: fix(z), y: T.hgt(fix(x), fix(z)), rot: R(0, Math.PI * 2) }); break;
    }
  }
  // hives: hung from a stalk that grows beside a rock or out of the border and arches over open ground
  for (let n = 0; n < (C.hive?.count || 0); n++) {
    const [lo, hi] = band(n, C.hive.count);
    for (let t = 0; t < 60; t++) {
      const x = (n % 2 ? -1 : 1) * R(5, 23), z = R(lo, hi);
      if (T.pathDist(x, z) < 2.5 || !dry(x, z) || !clear(x, z, 1.6)) continue;
      const a = Math.atan2(Math.sign(x) || 1, 0) + R(-0.6, 0.6), bx = x + Math.sin(a) * 1.3, bz = z + Math.cos(a) * 1.3;   // the root, away from the path
      if (!clear(bx, bz, 0.6)) continue;
      out.push({ kind: 'hive', x: fix(x), z: fix(z), y: T.hgt(fix(x), fix(z)), bx: fix(bx), bz: fix(bz), by: T.hgt(fix(bx), fix(bz)), rot: R(0, Math.PI * 2) }); break;
    }
  }
  // cracks: on the path side of a big stone, or of a border wall, turn about
  const used = new Set();
  for (let n = 0; n < (C.crack?.count || 0); n++) {
    const [lo, hi] = band(n, C.crack.count), list = (n % 2 ? border : inner).filter(o => o.z > lo - 8 && o.z < hi + 8 && !used.has(o.i) && (n % 2 || o.r >= 2.4));
    for (let t = 0; t < 30 && list.length; t++) {
      const o = list[Math.floor(R(0, list.length))], a = Math.atan2(-Math.sign(o.x) || 1, 0) + R(-0.7, 0.7);
      const nx = Math.sin(a), nz = Math.cos(a), x = o.x + nx * o.r * 0.98, z = o.z + nz * o.r * 0.98;
      if (!dry(x, z) || Math.abs(x) > T.FLOOR + 5 || brambles.some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1) || inner.some(q => q.i !== o.i && Math.hypot(q.x - x, q.z - z) < q.r + 0.8) || out.some(c => Math.hypot(c.x - x, c.z - z) < 3)) continue;
      used.add(o.i);
      out.push({ kind: 'crack', x: fix(x), z: fix(z), y: T.hgt(fix(x), fix(z)), rock: o.i, nx: fix(nx), nz: fix(nz), rot: Math.atan2(nx, nz) }); break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- state
export const newCaches = world => (world.caches || []).map(() => 0);
export const cacheReady = (S, k) => (S.caches?.[k] ?? 0) === 0;
export function stepCaches(S, dt) {
  const T = S.caches; if (!T) return;
  for (let k = 0; k < T.length; k++) if (T[k] > 0) T[k] = Math.max(0, T[k] - dt);
}
// a cache's middle (where it is hit) and hit radius
export function cacheCenter(world, k) {
  const c = world.caches[k], C = world.content.balance.caches[c.kind];
  return { x: c.x, y: c.y + (c.kind === 'hive' ? C.hang : C.h), z: c.z, r: C.r };
}
// the caches near (x, z) as Waiter hit targets: id 'c' + index, never lockable. A broken crack or a fallen hive is gone;
// a spent shrub still rustles.
export function cacheTargets(S, world, x, z, reach, out = []) {
  (world.caches || []).forEach((c, k) => {
    if (Math.abs(c.x - x) > reach || Math.abs(c.z - z) > reach || yardOff(S, c)) return;
    const t = S.caches?.[k] ?? 0; if (t < 0 || (c.kind === 'hive' && t > 0)) return;
    const m = cacheCenter(world, k);
    out.push({ id: 'c' + k, x: m.x, y: c.y, z: m.z, r: m.r, h: m.y - c.y, nolock: true });
  });
  return out;
}
export const cacheIndex = id => typeof id === 'string' && id[0] === 'c' ? +id.slice(1) : -1;
// what hitting cache k with `by` ('mace' | 'arrow' | 'bomb' | 'squirt' | 'tail', the Beast's tail ball | 'pounce', its pounce's burst) does; roll() gives 0..1 (the sim's own generator).
// Changes S.caches and returns { act: 'energy', glow, brew } | { act: 'rustle' } (a shrub with nothing for you this
// time) | { act: 'clank' } (a crack wants a bomb) | null (nothing there)
export function cacheHit(S, world, k, by, roll) {
  const c = world.caches[k], C = c && world.content.balance.caches[c.kind], T = S.caches;
  if (!C || !T || T[k] < 0 || yardOff(S, c)) return null;
  const pay = regrow => { T[k] = regrow; return { act: 'energy', glow: C.glow, brew: C.brew }; };
  if (c.kind === 'shrub') {
    if (by === 'arrow' || by === 'squirt' || T[k] > 0 || roll() >= C.chance) return { act: 'rustle' };   // a whack shakes it; an arrow or a squirt (the bulb squeezer) only rustles it
    return pay(C.regrow);
  }
  if (c.kind === 'hive') return T[k] > 0 ? null : pay(C.regrow);
  if (c.kind === 'crack') return by === 'bomb' || by === 'pounce' ? pay(-1) : { act: 'clank' };   // (the Beast's pounce bursts a bottle too, sim/pounce.js)
  return null;
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// the Waiter hit a shrub, hive or crack: its energy goes to the cafe's Glow and the Waiter's tank.
// Event cache { act: 'energy' | 'rustle' | 'clank', kind, k, x, y, z, glow, pid }
function energyHit(S, world, p, k, by, ev, api) {
  const r = cacheHit(S, world, k, by, () => rand(S)); if (!r) return;
  const c = world.caches[k], m = cacheCenter(world, k);
  if (r.act === 'energy') { api.addGlow(S, r.glow, 'energy'); const cap = world.content.avatars.waiter.brew.max; if (p.av?.brew != null) p.av.brew = Math.min(cap, p.av.brew + r.brew); }   // (the Beast's tail has no tank to fill)
  ev.push({ type: 'cache', act: r.act, kind: c.kind, k, x: m.x, y: m.y, z: m.z, glow: r.glow || 0, pid: p.id });
}
export const feature = {
  id: 'caches', version: 1, order: 53,
  init: world => newCaches(world),
  step: (S, world, dt) => stepCaches(S, dt),
  targets: (S, world, av, R, A, out) => { cacheTargets(S, world, av.x, av.z, R, out); },   // hit like spirits, never locked
  hit(S, world, e, p, ev, api) { const k = cacheIndex(e.id); if (k < 0) return false; energyHit(S, world, p, k, e.by, ev, api); return 'silent'; },
};
