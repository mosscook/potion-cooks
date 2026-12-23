// Boobytraps (Moss, 2026-12-17: "a type targeting each avatar type; requires a different avatar to disarm so they
// need spotting, reporting, and collaborating"). Three kinds, each laid for one avatar and cleared by another, round
// the three of them (numbers and the full list in content/traps.js, balance.traps):
//
//   tangleroot  roots in the leaf litter that grab a Beast's paws         the Waiter chops it (mace, arrow or bomb)
//   tripsilk    a glowing thread at shin height that trips the Waiter     the Bird winds it up with its claw
//               (jump it and it misses; the low Beast runs underneath)
//   burrshot    a pod that fires burrs straight up at the Overseer        the Beast smashes it with a tail swing
//               (it swells first: drift off in time and it misses)
//
// Spotting: the avatar a trap is laid for never sees it. Anyone else out there (an avatar of another kind, or the
// Kite) spots it from balance.traps.spot away (spotAir from up high), and from then on the whole family sees it.
// A trap that catches you holds you still for a while (unless its clearer frees you first), costs the cafe Glow, and
// sets itself again after `rearm` seconds. Cleared, it is gone for the run and pays the cafe a bounty.
//
//   world.traps  where each is: [{ kind, x, z, y (ground), rot }]. Static, from the route's seed, never sent.
//                tripsilk: ax, az, bx, bz (its two posts)
//   S.traps      per trap { t, s, w }: t 0 = set, > 0 = seconds until it is set again, -1 = cleared for good;
//                s 1 = spotted; w 0..1 = a burrshot's swell (it fires at 1) or how far an Overseer has wound a tripsilk
//   p.av.trap    { k, t, x, z } while a trap holds that avatar: which trap, seconds left, where it is held
//
// Events (no pid: everyone hears about traps; `by` / `who` name the players):
//   trapSpot { k, kind, by }                         someone spotted it
//   trapCaught { k, kind, who, glow, x, y, z }       it caught who's avatar
//   trapFree { k, kind, who }                        who wriggled free (the trap sets itself again later)
//   trapCleared { k, kind, by, freed, glow, x, y, z } by cleared it (freed: the player it was holding, or null)
//   trapClank { k, kind, by }                        by's avatar hit it, but it needs another one (the clearer's kind)
//   trapSwell { k }                                  a burrshot started to swell under the Overseer
// Glow in and out goes through addGlow(S, v, 'traps').
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';

const K = world => world.content.balance.traps;
export const TRAP_KINDS = ['tangleroot', 'tripsilk', 'burrshot'];
export const trapsOf = world => world.traps || [];

// ---------------------------------------------------------------- where they are (world building)
// Laid where the avatar they are for goes: tanglers by the ingredient plants (the Beast forages), tripsilk beside
// the Waiter's energy shrubs and hives, burrshot on open ground near the path (the Overseer floats round the cafe).
// Kept clear of the path, rocks, perches, the bramble mazes, the creek, the glade and each other. Its own generator,
// after everything else, so nothing else moves.
export function placeTraps(content, T, rocks, perches = [], plants = [], brambles = [], caches = []) {
  const C = content.balance.traps; if (!C) return [];
  const route = content.route, rnd = makeRandom((route.worldSeed | 0) * 4099 + 977), R = (a, b) => a + (b - a) * rnd();
  const solid = rocks.filter(o => o.collide), G = route.glade, out = [];
  const z0 = Math.max(30, G ? G.z + G.r + 8 : 0), z1 = route.town.z - 18;
  const fix = v => +v.toFixed(2);
  const clear = (x, z, pad) => Math.abs(x) < T.FLOOR && T.creekBand(z) < 0.1 && !T.onLog(x, z) && T.pathDist(x, z) > 2.4
    && !brambles.some(b => x > b.x0 - pad - 1 && x < b.x1 + pad + 1 && z > b.z0 - pad - 1 && z < b.z1 + pad + 1)
    && !solid.some(o => Math.hypot(o.x - x, o.z - z) < o.r * 0.92 + pad) && !perches.some(o => Math.hypot(o.x - x, o.z - z) < o.r + pad)
    && !plants.some(p => Math.hypot(p.x - x, p.z - z) < 1 + pad * 0.5) && !caches.some(c => Math.hypot(c.x - x, c.z - z) < 1.2 + pad * 0.5)
    && !out.some(t => Math.hypot(t.x - x, t.z - z) < 6);
  const band = (n, count) => [z0 + (z1 - z0) * n / count, z0 + (z1 - z0) * (n + 1) / count];
  const near = (list, lo, hi) => list.filter(o => o.z > lo && o.z < hi);
  const put = (kind, x, z, rot, more = {}) => { out.push({ kind, x: fix(x), z: fix(z), y: T.hgt(fix(x), fix(z)), rot: fix(rot), ...more }); };
  for (const kind of TRAP_KINDS) {
    const KC = C.kinds[kind], count = KC?.count || 0;
    for (let n = 0; n < count; n++) {
      const [lo, hi] = band(n, count);
      for (let t = 0; t < 80; t++) {
        let x, z;
        if (kind === 'tangleroot') {   // a step or two from a plant the Beast will come for
          const ps = near(plants, lo, hi), p = ps.length && t < 50 ? ps[Math.floor(R(0, ps.length))] : null, a = R(0, Math.PI * 2), d = R(1.4, 2.6);
          x = p ? p.x + Math.sin(a) * d : (n % 2 ? 1 : -1) * R(3.5, 22); z = p ? p.z + Math.cos(a) * d : R(lo, hi);
          if (!clear(x, z, 0.8)) continue;
          put(kind, x, z, R(0, Math.PI * 2)); break;
        }
        if (kind === 'tripsilk') {     // strung across the way to a shrub or hive
          const cs = near(caches.filter(c => c.kind !== 'crack'), lo, hi), c = cs.length && t < 50 ? cs[Math.floor(R(0, cs.length))] : null, a = R(0, Math.PI * 2), d = R(1.6, 2.8);
          x = c ? c.x + Math.sin(a) * d : (n % 2 ? -1 : 1) * R(4, 20); z = c ? c.z + Math.cos(a) * d : R(lo, hi);
          const rot = c ? a + Math.PI / 2 : R(0, Math.PI), hl = KC.len / 2, ax = x - Math.sin(rot) * hl, az = z - Math.cos(rot) * hl, bx = x + Math.sin(rot) * hl, bz = z + Math.cos(rot) * hl;
          if (!clear(x, z, 0.6) || !clear(ax, az, 0.4) || !clear(bx, bz, 0.4)) continue;
          put(kind, x, z, rot, { ax: fix(ax), az: fix(az), bx: fix(bx), bz: fix(bz) }); break;
        }
        // burrshot: open ground near the path, where the Overseer drifts round the cafe
        x = (n % 2 ? 1 : -1) * R(3.5, 14); z = R(lo, hi);
        if (!clear(x, z, 1.2)) continue;
        put(kind, x, z, R(0, Math.PI * 2)); break;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- state
export const newTraps = world => trapsOf(world).map(() => ({ t: 0, s: 0, w: 0 }));
// the avatar kind a trap catches, and the one that clears it
export const trapCatches = (world, k) => K(world).kinds[trapsOf(world)[k]?.kind]?.catches;
export const trapClearedBy = (world, k) => K(world).kinds[trapsOf(world)[k]?.kind]?.clearedBy;
// can this trap still catch or be cleared (not gone for good)?
export const trapLive = (S, k) => (S.traps?.[k]?.t ?? -1) >= 0;
// the player a trap is holding right now, or null
export const trapHolder = (S, k) => Object.values(S.players).find(p => p.mode === 'exit' && p.av?.trap?.k === k) || null;
// where trap k is hit (its middle) and how big
export function trapCenter(world, k) {
  const c = trapsOf(world)[k], KC = K(world).kinds[c.kind];
  if (c.kind === 'tripsilk') return { x: c.x, y: c.y + KC.h, z: c.z, r: 0.45 };
  if (c.kind === 'burrshot') return { x: c.x, y: c.y + 0.3, z: c.z, r: 0.5 };
  return { x: c.x, y: c.y + 0.12, z: c.z, r: 0.55 };
}
const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - ax - dx * u, z - az - dz * u);
};

function catchIn(S, world, p, k, ev, api) {
  const c = trapsOf(world)[k], KC = K(world).kinds[c.kind], av = p.av, st = S.traps[k];
  // a tangleroot holds you on the spot it grabbed; the others where they got you
  const at = c.kind === 'tangleroot' ? { x: c.x, z: c.z } : { x: av.x, z: av.z };
  av.trap = { k, t: KC.hold, x: +at.x.toFixed(3), z: +at.z.toFixed(3) };
  av.vx = 0; av.vz = 0;
  if (c.kind === 'tripsilk' && av.brew != null) av.brew = +(av.brew * (1 - KC.spill)).toFixed(3);   // the tank sloshes out as it falls
  st.s = 1; st.w = 0;
  api.addGlow(S, -KC.glow, 'traps');
  ev.push({ type: 'trapCaught', k, kind: c.kind, who: p.id, glow: KC.glow, x: av.x, y: av.y, z: av.z });
}
function release(S, world, p, ev) {
  const k = p.av.trap.k; delete p.av.trap;
  if (trapLive(S, k)) S.traps[k].t = K(world).rearm;
  ev.push({ type: 'trapFree', k, kind: trapsOf(world)[k].kind, who: p.id });
}
export function clearTrap(S, world, k, p, ev, api) {
  const st = S.traps?.[k]; if (!st || st.t < 0) return false;
  const holder = trapHolder(S, k), m = trapCenter(world, k), C = K(world);
  if (holder) delete holder.av.trap;
  Object.assign(st, { t: -1, s: 1, w: 0 });
  api.addGlow(S, C.bounty, 'traps');
  ev.push({ type: 'trapCleared', k, kind: trapsOf(world)[k].kind, by: p.id, freed: holder ? holder.id : null, glow: C.bounty, x: m.x, y: m.y, z: m.z });
  return true;
}

// one tick: spotting, catching, letting go, burrshot swelling and settling (the Bird's claw works a trap: sim/claw.js)
export function stepTraps(S, world, dt, ev, api) {
  const L = trapsOf(world), T = S.traps; if (!L.length || !T) return;
  const C = K(world), busy = new Set();
  for (const p of Object.values(S.players)) {
    const av = p.av; if (!av || (p.mode !== 'exit' && p.mode !== 'kite')) continue;
    // spotting: anyone but the kind a trap is laid for (the Kite sees from up high, like the Overseer)
    const kind = p.mode === 'kite' ? 'kite' : av.kind, R = kind === 'overseer' || kind === 'kite' ? C.spotAir : C.spot;
    for (let k = 0; k < L.length; k++) {
      const st = T[k]; if (st.s || st.t < 0 || C.kinds[L[k].kind].catches === kind) continue;
      if (Math.abs(L[k].x - av.x) < R && Math.abs(L[k].z - av.z) < R && Math.hypot(L[k].x - av.x, L[k].z - av.z) < R) { st.s = 1; ev.push({ type: 'trapSpot', k, kind: L[k].kind, by: p.id }); }
    }
    if (p.mode !== 'exit' || av.lift) continue;   // (up in the Bird's claws, nothing on the ground reaches it)
    // held: count down, then wriggle free
    if (av.trap) {
      if (!trapLive(S, av.trap.k)) { delete av.trap; continue; }
      busy.add(av.trap.k); av.trap.t = Math.max(0, av.trap.t - dt);
      if (av.trap.t <= 0) release(S, world, p, ev);
      continue;
    }
    for (let k = 0; k < L.length; k++) {
      const c = L[k], st = T[k], KC = C.kinds[c.kind];
      if (st.t < 0) continue;
      if (Math.abs(c.x - av.x) > 6 || Math.abs(c.z - av.z) > 6) continue;
      if (KC.catches !== av.kind || st.t > 0 || trapHolder(S, k)) continue;
      if (c.kind === 'tangleroot') { if (Math.hypot(c.x - av.x, c.z - av.z) < KC.r) { catchIn(S, world, p, k, ev, api); break; } continue; }
      if (c.kind === 'tripsilk') {
        const low = av.y - world.hgt(av.x, av.z) < KC.h + 0.08;   // jumped clear over it: it misses
        if (low && segDist(av.x, av.z, c.ax, c.az, c.bx, c.bz) < KC.r) { catchIn(S, world, p, k, ev, api); break; }
        continue;
      }
      if (c.kind === 'burrshot' && Math.hypot(c.x - av.x, c.z - av.z) < KC.r && av.y - c.y < KC.high && !av.perch) {
        busy.add(k); if (st.w === 0) ev.push({ type: 'trapSwell', k });
        st.w = Math.min(1, st.w + dt / KC.aim);
        if (st.w >= 1) { catchIn(S, world, p, k, ev, api); break; }
      }
    }
  }
  for (const p of Object.values(S.players)) if (p.av?.claw?.what === 'trap') busy.add(p.av.claw.id);   // (in a claw's grip: sim/claw.js)
  for (let k = 0; k < L.length; k++) {
    const st = T[k]; if (st.t < 0) continue;
    if (st.t > 0) st.t = Math.max(0, st.t - dt);
    if (!busy.has(k) && st.w > 0) st.w = Math.max(0, st.w - dt * (L[k].kind === 'burrshot' ? 2 : 0.5));   // a swell settles; a half-wound thread slowly slips back
  }
}
// everything within r of (x, z) is spotted, whoever it is laid for (a beacon or a scout looks: sim/towers.js)
export function spotNear(S, world, x, z, r, by, ev) {
  trapsOf(world).forEach((c, k) => { const st = S.traps?.[k]; if (!st || st.s || st.t < 0 || Math.hypot(c.x - x, c.z - z) > r) return; st.s = 1; ev.push({ type: 'trapSpot', k, kind: c.kind, by }); });
}
// spotted, live traps near an avatar as hit targets ('tr' + index, never lockable): the ones it could clear, and the
// ones laid for someone else (a hit on those only clanks). Its own kind's it never sees.
export function trapTargets(S, world, av, reach, out = []) {
  const L = trapsOf(world), C = K(world);
  for (let k = 0; k < L.length; k++) {
    const c = L[k], st = S.traps?.[k];
    if (!st || st.t < 0 || !st.s || C.kinds[c.kind].catches === av.kind || Math.abs(c.x - av.x) > reach || Math.abs(c.z - av.z) > reach) continue;
    const m = trapCenter(world, k);
    out.push({ id: 'tr' + k, x: m.x, y: c.y, z: m.z, r: m.r, h: m.y - c.y, nolock: true });
  }
  return out;
}
export const trapIndex = id => typeof id === 'string' && id.startsWith('tr') ? +id.slice(2) : -1;
// a hit by p's avatar on trap k: its clearer clears it, anyone else's only clanks
function trapHit(S, world, k, p, ev, api) {
  const st = S.traps?.[k]; if (!st || st.t < 0) return;
  if (trapClearedBy(world, k) === p.av?.kind) clearTrap(S, world, k, p, ev, api);
  else ev.push({ type: 'trapClank', k, kind: trapsOf(world)[k].kind, by: p.id });
}
// a held avatar stays where it was caught (and a held Overseer is dragged down low by the burrs)
function hold(av) { const h = av.trap; if (!h) return; av.x = h.x; av.z = h.z; av.vx = 0; av.vz = 0; if ('speed' in av) av.speed = 0; }

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'traps', version: 1, order: 59, live: true,
  init: world => newTraps(world),
  step: (S, world, dt, ev, api) => stepTraps(S, world, dt, ev, api),
  avatarMoved: (S, world, av) => hold(av),
  airMoved(S, world, av) {
    if (!av.trap) return;
    // held, and the burrs drag it down low (its own glide keeps pulling it back up: this wins)
    hold(av); const h = av.trap, low = world.hgt(av.x, av.z) + K(world).kinds.burrshot.sink;
    h.y = h.y ?? av.y; if (h.y > low) h.y += (low - h.y) * 0.03;
    av.y = h.y; av.vy = 0;
  },
  targets: (S, world, av, R, A, out) => { trapTargets(S, world, av, R, out); },
  hit(S, world, e, p, ev, api) { const k = trapIndex(e.id); if (k < 0) return false; trapHit(S, world, k, p, ev, api); return 'silent'; },
  leftOutside(S, world, p, ev) { if (p.av?.trap) release(S, world, p, ev); },   // sent in (a shadow spirit, a drop): the trap lets go
};
