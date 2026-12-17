// Sky treasures (Moss, 2026-12-16: "Add some floating treasures that only they [the Overseer] can collect"). Seed-borne
// treasures drift high over the route, well above anything that walks or jumps; only the Overseer's balloon floats
// up there, so only the Overseer catches them, by gliding through one. Numbers in balance.sky (content/sky.js).
//
//   puff    a dandelion puff with a bead of Glow: Glow for the cafe (addGlow(S, v, 'treasure'): the ledger shows it)
//   pebble  a winged maple seed carrying a pebble: pebbles for the family save (addPebbles, sim/growth.js)
//   seed    a tower seed in a bubble: a free level 1 tower of its kind in the kit (sim/towers.js), dropped anywhere
//
//   skyOf(world)      where each one drifts: [{ kind, tower?, x, z, y (height over the ground), ph }]. Static, built
//                     from the route on every machine (its own seeded generator), so it is never sent.
//   skyPos(world, it, time, out)   where it is at run time `time` (a slow sway on the breeze); sim and view agree
//   S.sky             per treasure: 0 = still drifting, 1 = caught this run
//
// Event: skyTreasure { k, kind, tower, glow, pebbles, x, y, z, pid } when the Overseer of player pid catches one.
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';
import { addPebbles } from './growth.js';
import { yardSky, yardOff } from './yard.js';

const PLACED = new WeakMap();
const SEED_TOWERS = ['sprinkler', 'snare', 'lure', 'glowcap'];
// where the treasures drift, made once per world
export function skyOf(world) {
  let out = PLACED.get(world); if (out) return out;
  out = []; PLACED.set(world, out);
  const C = world.content.balance.sky; if (!C || !C.count) return out;
  const route = world.route, rnd = makeRandom((route.worldSeed | 0) * 6151 + 977), R = (a, b) => a + (b - a) * rnd();
  const kinds = Object.entries(C.kinds), total = kinds.reduce((a, [, k]) => a + (k.weight || 0), 0);
  const z0 = 30, z1 = route.town.z - 18, half = Math.min(22, route.halfWidth - 4), fix = v => +v.toFixed(2);
  let seeds = 0;
  for (let n = 0; n < C.count; n++) {
    const lo = z0 + (z1 - z0) * n / C.count, hi = z0 + (z1 - z0) * (n + 1) / C.count;
    let pick = R(0, total), kind = kinds[0][0];
    for (const [id, k] of kinds) { pick -= k.weight || 0; if (pick <= 0) { kind = id; break; } }
    const it = { kind, x: fix((n % 2 ? 1 : -1) * R(2, half)), z: fix(R(lo, hi)), y: fix(R(C.height[0], C.height[1])), ph: fix(R(0, Math.PI * 2)) };
    if (kind === 'seed') it.tower = SEED_TOWERS[seeds++ % SEED_TOWERS.length];
    out.push(it);
  }
  out.push(...yardSky(world.content));   // the practice yard's puffs over the glade (sim/yard.js)
  return out;
}
// where treasure `it` is at run time `time`: a slow figure of eight on the breeze, bobbing a little
export function skyPos(world, it, time, out = {}) {
  const D = world.content.balance.sky?.drift ?? 0.9, t = time + it.ph * 7;
  out.x = it.x + Math.sin(t * 0.31) * D; out.z = it.z + Math.sin(t * 0.17) * Math.cos(t * 0.23) * D;
  out.y = world.hgt(out.x, out.z) + it.y + Math.sin(t * 0.9) * 0.25;
  return out;
}

// the Overseer of player p sweeps through any treasure under it
export function catchSky(S, world, p, ev, api) {
  const av = p.av; if (p.mode !== 'exit' || !av || av.kind !== 'overseer' || !S.sky) return;
  const C = world.content.balance.sky, list = skyOf(world), at = {};
  for (let k = 0; k < list.length; k++) {
    if (S.sky[k] || yardOff(S, list[k])) continue;
    const it = list[k]; if (Math.abs(it.z - av.z) > C.pick + C.drift + 1) continue;
    skyPos(world, it, S.time || 0, at);
    if (Math.hypot(at.x - av.x, at.z - av.z) > C.pick) continue;
    S.sky[k] = 1;
    const K = C.kinds[it.kind] || {}, e = { type: 'skyTreasure', k, kind: it.kind, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2), pid: p.id };
    if (it.kind === 'puff') { const g = S.cafe.glow; api.addGlow(S, K.glow || 0, 'treasure'); e.glow = +(S.cafe.glow - g).toFixed(2); }
    else if (it.kind === 'pebble') { e.pebbles = S.prog ? K.pebbles || 0 : 0; ev.push(e); addPebbles(S, e.pebbles, 'treasure', ev); continue; }
    else if (it.kind === 'seed' && S.kit) { e.tower = it.tower; S.kit.push({ kind: it.tower, lvl: 1, spent: 0, earned: 0 }); }
    ev.push(e);
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'sky', version: 1, order: 55,
  init: world => skyOf(world).map(() => 0),
  avatarStepped: (S, world, p, ev, api) => catchSky(S, world, p, ev, api),
};
