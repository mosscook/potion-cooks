// Foraging rules (Moss, 2026-12-16): ingredient plants along the route, the Beast's cargo pack and the cabin pantry.
// Ingredients are plain data in content/ingredients.js; numbers in balance.forage.
//
//   world.plants      where each plant grows: [{ g (ingredient index), x, z, y, ph (its moonbeam phase), rot }]. Static,
//                     rebuilt from content on every machine like the rocks, so it is never sent.
//   S.forage.plants   per plant, seconds until it has grown back (0 = grown). A grown plant is ripe while the night
//                     clock is inside its ingredient's window (and, for moonlit ones, while its moonbeam is on).
//   player.pack       ingredient indices the player's avatar carries (the Beast's panniers, the Waiter's sling under its
//                     tank; balance.forage.pack slots). Each full slot slows it.
//   S.cafe.pantry     count per ingredient index on the cabin shelves (balance.forage.pantry in all).
//
// The pack empties into the pantry when the Beast comes back to the hatch, or when its player leaves the outside.
// A brew uses its drink's matching ingredient from the pantry if there is one and makes a bigger batch.
import { clamp } from './math.js';
import { makeRandom } from './rng.js';
import { topSpeed } from './avatar.js';
import { statBonus } from './levels.js';
import { yardOff } from './yard.js';

const frac = v => v - Math.floor(v);

// ---------------------------------------------------------------- where plants grow (world building)
// T = terrain functions, rocks = every rock from world.js ({ x, z, r, collide }). Uses its own generator so the
// client's decor (world.decorRandom) keeps its exact sequence.
export function placePlants(content, T, rocks, perches = [], brambles = []) {
  const route = content.route, ING = content.ingredients || [], rnd = makeRandom((route.worldSeed | 0) * 7919 + 101), R = (a, b) => a + (b - a) * rnd();
  const F = T.FLOOR ?? 24, inner = rocks.filter(o => o.collide && Math.abs(o.x) < F + 6), border = rocks.filter(o => o.collide && Math.abs(o.x) >= F + 6);
  const z0 = 22, z1 = route.town.z - 14, cz = route.creek.z, CR = route.creek, LG = route.log, SD = route.sand;
  const plants = [];
  const clearOf = (x, z, pad) => !brambles.some(b => x > b.x0 - pad - 1 && x < b.x1 + pad + 1 && z > b.z0 - pad - 1 && z < b.z1 + pad + 1) && !inner.some(o => Math.hypot(o.x - x, o.z - z) < o.r * 0.92 + pad) && !perches.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad);
  const tops = perches.filter(o => o.beastOnly && o.peak);   // the tops of the climbs only the Beast can make
  const ok = (x, z, pad = 0.6) => Math.abs(x) < F + 2.5 && z > z0 && z < z1 && T.creekBand(z) < 0.2 && !T.onLog(x, z) && clearOf(x, z, pad)
    && !plants.some(p => Math.hypot(p.x - x, p.z - z) < 2.4);
  const nextTo = (o, gap) => { const a = R(0, Math.PI * 2), d = o.r * 0.92 + gap; return [o.x + Math.sin(a) * d, o.z + Math.cos(a) * d]; };
  const inBin = (list, lo, hi) => { const c = list.filter(o => o.z > lo && o.z < hi); return c.length ? c[Math.floor(R(0, c.length))] : null; };
  // a candidate spot for habitat h, n-th of count, in the stratified z band [lo, hi]
  const SPOT = {
    sand: (n, lo, hi) => {            // the sand patch's edge, or against a sun-warmed rock
      if (n % 2 === 0) { const a = R(0, Math.PI * 2), q = R(0.95, 1.2); return [SD.x + Math.sin(a) * SD.rx * q, SD.z + Math.cos(a) * SD.rz * q]; }
      const o = inBin(inner, lo, hi); return o ? nextTo(o, 0.7) : null;
    },
    creek: (n, lo, hi) => {           // the creek banks, or low wet hollows
      if (n % 2 === 0) { const side = n % 4 === 0 ? -1 : 1; return [R(-(F + 1), F + 1), cz + side * (CR.half + CR.fade + R(0.4, 2.4))]; }
      const x = R(-F, F), z = R(lo, hi); return T.hgt(x, z) < -0.5 ? [x, z] : null;
    },
    rock: (n, lo, hi) => { const o = inBin(inner, lo, hi); return o ? nextTo(o, 0.75) : null; },
    clearing: (n, lo, hi) => {        // open ground near the path, well away from rocks
      const x = R(-(F - 2), F - 2), z = R(lo, hi), d = T.pathDist(x, z);
      return d > 2.5 && d < 16 && clearOf(x, z, 4) ? [x, z] : null;
    },
    log: (n, lo, hi) => {             // both ends of the log bridge, then big border roots
      if (n < 2) return [LG.x + R(-1, 1), cz + (n ? 1 : -1) * (LG.halfL + R(0.8, 1.6))];
      const o = inBin(border, lo, hi); return o ? [Math.sign(o.x) * R(F, F + 2), o.z + R(-1.5, 1.5)] : null;
    },
    fern: (n) => {                    // inside a fern bed (route.ferns), the beds taken in turn
      const B = route.ferns || []; if (!B.length) return null;
      const f = B[n % B.length], a = R(0, Math.PI * 2), d = f.r * Math.sqrt(R(0, 0.55)); return [f.x + Math.sin(a) * d, f.z + Math.cos(a) * d];
    },
  };
  ING.forEach((g, gi) => {
    if (g.habitat === 'high') {   // on top of the tall perches, one each (the Beast scrambles up for them)
      tops.slice(0, g.count).forEach(o => { const a = R(0, Math.PI * 2), d = o.r * 0.35;
        plants.push({ g: gi, x: +(o.x + Math.sin(a) * d).toFixed(2), z: +(o.z + Math.cos(a) * d).toFixed(2), y: o.top, ph: R(0, 1), rot: R(0, Math.PI * 2) }); });
      return;
    }
    if (g.habitat === 'bramble') {   // deep in the bramble mazes, the mazes taken in turn: never by a door, the heart or a lair
      const per = brambles.map(b => { const deep = b.centres.map((c, k) => k).filter(k => b.dist[k] >= 2 && k !== b.heart.cell && !b.lairs.includes(k)
        && !b.lairs.some(q => b.links[q].includes(k))).sort((a, c) => b.dist[c] - b.dist[a] || a - c); return { b, deep, used: [] }; });
      for (let n = 0; n < g.count && per.length; n++) {
        const P = per[n % per.length], k = P.deep.find(q => !P.used.includes(q) && !P.used.some(u => P.b.links[u].includes(q))); if (k == null) continue;
        P.used.push(k); const [cx, cz] = P.b.centres[k], x = +(cx + R(-0.3, 0.3)).toFixed(2), z = +(cz + R(-0.3, 0.3)).toFixed(2);
        plants.push({ g: gi, x, z, y: T.hgt(x, z), ph: R(0, 1), rot: R(0, Math.PI * 2) });
      }
      return;
    }
    const spot = SPOT[g.habitat]; if (!spot || !g.count) return;
    for (let n = 0; n < g.count; n++) {
      const lo = z0 + (z1 - z0) * n / g.count, hi = z0 + (z1 - z0) * (n + 1) / g.count;
      for (let tries = 0; tries < 80; tries++) {
        const p = spot(n, lo, hi); if (!p || !ok(p[0], p[1])) continue;
        plants.push({ g: gi, x: +p[0].toFixed(2), z: +p[1].toFixed(2), y: T.hgt(p[0], p[1]), ph: R(0, 1), rot: R(0, Math.PI * 2) });
        break;
      }
    }
  });
  return plants;
}

// ---------------------------------------------------------------- state
export const newForage = world => ({ plants: world.plants.map(() => 0) });
export const newPantry = world => (world.content.ingredients || []).map(() => 0);
export const pantryCount = S => S.cafe.pantry ? S.cafe.pantry.reduce((a, b) => a + b, 0) : 0;
// the night clock: 0 at dusk .. 1 in the small hours
export const nightAt = (S, world) => clamp(S.time / world.content.balance.forage.night, 0, 1);
// a moonlit plant's moonbeam: on for a share of each period, each plant at its own phase
export function beamOn(S, world, k) { const M = world.content.balance.forage.moonbeam; return frac(S.time / M.period + world.plants[k].ph) < M.on; }
export const grown = (S, k) => (S.forage?.plants[k] ?? 0) <= 0;
// ripe: grown back, inside its window of the night, and lit if it needs moonlight
export function ripe(S, world, k) {
  if (!grown(S, k) || yardOff(S, world.plants[k])) return false;
  if (S.lobby) return true;   // the practice lobby is in full daylight: everything grown is ripe (sim/lobby.js)
  const g = world.content.ingredients[world.plants[k].g], n = nightAt(S, world);
  if (n < g.ripe[0] || n > g.ripe[1]) return false;
  return !g.moonlit || beamOn(S, world, k);
}
// the nearest plant within reach of (x, z) (ripe ones only when ripeOnly), or -1. With y given, only plants about
// level with it (one up on a perch is out of reach from the ground beside it).
export function nearestPlant(S, world, x, z, reach, ripeOnly = true, y = null) {
  let best = -1, bd = reach;
  world.plants.forEach((p, k) => { const d = Math.hypot(p.x - x, p.z - z); if (d <= bd && !yardOff(S, p) && (y == null || Math.abs(p.y - y) < 1) && (!ripeOnly || ripe(S, world, k))) { bd = d; best = k; } });
  return best;
}
// the movement config for a Beast carrying n items: every full slot slows it a little
export function packCfg(world, cfg, n) {
  if (!n) return cfg;
  return { ...cfg, speedScale: (cfg.speedScale ?? 1) * Math.max(0.3, 1 - world.content.balance.forage.slowPerItem * n) };
}

// ---------------------------------------------------------------- rules
export function stepForage(S, world, dt) {
  const P = S.forage?.plants; if (!P) return;
  for (let k = 0; k < P.length; k++) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
}
// the avatars that forage (balance.forage.avatars): the Beast, and the Waiter with its sling (Moss, 2026-12-16)
export const forages = (world, kind) => (world.content.balance.forage?.avatars || ['beast']).includes(kind);
// pack slots: balance.forage.pack, plus the bigger packs bought in town (sim/town.js, through S.cafe.stats.pack), plus
// player pid's own Pockets (sim/levels.js)
export const packSize = (S, world, pid) => (S.cafe?.stats?.pack ?? world.content.balance.forage.pack) + (pid != null ? statBonus(S, world, pid, 'pockets') : 0);
// how far an avatar can reach to pick: pickReach, plus balance.forage.runReach[kind] at full speed (a running Beast
// snatches plants as it streaks past: fly-by harvesting, Moss 2026-12-16)
export function pickReach(world, av) {
  const F = world.content.balance.forage, run = F.runReach?.[av?.kind] || 0, cfg = world.content.avatars[av?.kind];
  if (!run || !cfg?.maxSpeed) return F.pickReach;
  return F.pickReach + run * clamp(Math.hypot(av.vx || 0, av.vz || 0) / topSpeed(cfg), 0, 1);
}
// the ripe plant an avatar can pick right now, or -1
export const pickablePlant = (S, world, av) => nearestPlant(S, world, av.x, av.z, pickReach(world, av), true, av.y);
// the plant the Harvest button offers: one in reach now, else one the avatar will reach within balance.forage.ahead
// seconds at its speed (a tap then waits for it: harvest's snatch), or -1
export function plantAhead(S, world, av) {
  const k = pickablePlant(S, world, av), t = world.content.balance.forage.ahead || 0;
  if (k >= 0 || !t || Math.hypot(av.vx || 0, av.vz || 0) <= 1) return k;
  return nearestPlant(S, world, av.x + (av.vx || 0) * t, av.z + (av.vz || 0) * t, pickReach(world, av), true, av.y);
}
// harvest the nearest ripe plant into the player's pack (a single tap). Tapped on the move with nothing in reach yet,
// the pick waits balance.forage.snatch seconds for a ripe plant to come into reach (foraging while moving, Moss
// 2026-12-17: tap as you run up to a plant). quiet: that waiting try (no 'notRipe' / 'packFull' then)
export function harvest(S, world, p, ev, quiet = false) {
  if (p.mode !== 'exit' || !p.av || !forages(world, p.av.kind)) return false;
  const reach = pickReach(world, p.av), k = nearestPlant(S, world, p.av.x, p.av.z, reach, true, p.av.y);
  p.pack ??= [];
  if (k < 0) {
    if (quiet) return false;
    const u = nearestPlant(S, world, p.av.x, p.av.z, reach, false, p.av.y); if (u >= 0) ev.push({ type: 'notRipe', pid: p.id, ing: world.plants[u].g, plant: u });
    else if (Math.hypot(p.av.vx || 0, p.av.vz || 0) > 1 && world.content.balance.forage.snatch) p.snatch = +(S.time + world.content.balance.forage.snatch).toFixed(3);
    return false;
  }
  if (p.pack.length >= packSize(S, world, p.id)) { if (!quiet) ev.push({ type: 'packFull', pid: p.id }); return false; }
  const pl = world.plants[k], g = world.content.ingredients[pl.g];
  S.forage.plants[k] = g.regrow; p.pack.push(pl.g); delete p.snatch;
  ev.push({ type: 'harvested', pid: p.id, ing: pl.g, plant: k, x: pl.x, y: pl.y, z: pl.z, n: p.pack.length });
  return true;
}
// empty the pack onto the pantry shelves, as far as they have room
export function unload(S, world, p, ev) {
  if (!p.pack?.length) return;
  const max = S.cafe.stats?.pantry ?? world.content.balance.forage.pantry, items = [];   // Larder adds shelves (sim/growth.js)
  S.cafe.pantry ??= newPantry(world);
  while (p.pack.length && pantryCount(S) < max) { const g = p.pack.shift(); S.cafe.pantry[g] = (S.cafe.pantry[g] || 0) + 1; items.push(g); }   // (|| 0: a pantry from before the newer ingredients)
  if (items.length) ev.push({ type: 'unloaded', pid: p.id, items, n: items.length });
  if (p.pack.length && !p.pantryFullSaid) { ev.push({ type: 'pantryFull', pid: p.id }); p.pantryFullSaid = true; }
  if (!p.pack.length) delete p.pantryFullSaid;
}
// the pantry's ingredient that brews into drink i (index), if one is on the shelf; else -1
export function matchingIngredient(S, world, i) {
  const id = world.content.drinks[i]?.id, P = S.cafe.pantry; if (!id || !P) return -1;
  return (world.content.ingredients || []).findIndex((g, k) => g.drink === id && P[k] > 0);
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (a loaded pack's slowdown, packCfg, and brewing with an ingredient, matchingIngredient, are called from sim.js)
export const feature = {
  id: 'forage', version: 1, order: 52,
  init(world, S) { S.cafe.pantry = newPantry(world); return newForage(world); },
  step: (S, world, dt) => stepForage(S, world, dt),
  commands: { harvest: { doc: 'the Beast picks the nearest ripe plant within reach (farther while running: pickReach) into its pack', run: (S, world, p, c, ev) => harvest(S, world, p, ev) } },
  // back at the hatch, or back in through it: the pack empties onto the pantry shelves
  avatarStepped(S, world, p, ev, api) {
    if (p.snatch != null) { if (S.time > p.snatch || p.mode !== 'exit') delete p.snatch; else harvest(S, world, p, ev, true); }   // a tap on the move, waiting for a plant
    if (!p.pack?.length) return;
    const h = api.beetleToWorld(S.beetle, ...world.content.balance.avatar.out);
    if (Math.hypot(p.av.x - h.x, p.av.z - h.z) < world.content.balance.forage.unloadReach) unload(S, world, p, ev);
  },
  leftOutside: (S, world, p, ev) => { delete p.snatch; unload(S, world, p, ev); },
};
