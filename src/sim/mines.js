// Floating mines (Moss, 2026-12-18: "Add floating mines to map to avoid (can be shot down by waiter)"). Thistle mines
// drift high over the route, up at the Overseer's height, where nothing that walks can touch them:
//
//   - the Overseer gliding into one sets it off: it bursts, costs the cafe Glow, and the blast sends the Overseer
//     reeling (thrown back, spinning, sinking low) for a moment before it can steer again
//   - the Waiter's arrows reach that high: a mine an arrow hits pops harmlessly, for a small bounty. While the Waiter's
//     bow is up, mines can be locked on to like spirits (the rest of the time they stay out of the mace's way)
//   - a mine that notices an Overseer creeps toward it, slower than the balloon glides: keep moving and it never
//     catches up, hover over one spot to build and it will
//   - anyone out there who comes near one spots it: from then on the whole family sees it on the Map and the minimap
// Shot down or burst, it is gone for the run. Numbers in balance.mines (content/mines.js).
//
//   minesOf(world)   where each one floats: [{ x, z, y (height over the ground), ph, guard? }]. Static, from the
//                    route's own seeded generator on every machine (memoized, not in world.js), so it is never sent.
//   S.mines          per mine { a, s, dx, dz }: a 1 = still floating, 0 = gone; s 1 = spotted; dx, dz how far it has
//                    crept from its spot
//   minePos(world, m, st, time, out)   where it is now: its spot, plus its creep, plus a slow sway; sim and view agree
//   p.av.daze        { t, vx, vz, y } while a burst has the Overseer reeling: seconds left, its throw, the height it sinks
//                    through
//
// Events (no pid: everyone hears; `who` / `by` name the players):
//   mineSpot { k, by }                        someone spotted it
//   mineBoom { k, who, glow, x, y, z }        it burst on who's Overseer
//   mineShot { k, by, glow, x, y, z }         by's arrow popped it
// Glow in and out goes through addGlow(S, v, 'mines').
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';
import { skyOf } from './sky.js';
import { birds, isBird } from './bird.js';
import { AVATAR_DT } from './avatar.js';

const K = world => world.content.balance.mines;
// the Bird's middle, above its feet
export const MINE_BODY = 0.7;
const PLACED = new WeakMap();

// ---------------------------------------------------------------- where they float (world building)
// Spread along the route past the glade, out to either side of the path; `guard` of them sit a few steps from a sky
// treasure (sim/sky.js), so the best catches need a Waiter's help. Kept apart from each other.
export function minesOf(world) {
  let out = PLACED.get(world); if (out) return out;
  out = []; PLACED.set(world, out);
  const C = K(world); if (!C || !C.count) return out;
  const route = world.route, rnd = makeRandom((route.worldSeed | 0) * 7919 + 211), R = (a, b) => a + (b - a) * rnd();
  const G = route.glade, z0 = Math.max(34, G ? G.z + G.r + 10 : 0), z1 = route.town.z - 20, half = Math.min(20, route.halfWidth - 5);
  const fix = v => +v.toFixed(2), apart = (x, z) => !out.some(m => Math.hypot(m.x - x, m.z - z) < 7);
  const treasures = skyOf(world).filter(it => !it.yard && it.z > z0 && it.z < z1);
  const guards = Math.min(C.guard || 0, treasures.length);
  for (let n = 0; n < guards; n++) {   // every few treasures along the route, one gets a guard
    const it = treasures[Math.floor((n + 0.5) * treasures.length / guards)];
    for (let t = 0; t < 30; t++) {
      const a = R(0, Math.PI * 2), d = R(3.2, 4.6), x = it.x + Math.sin(a) * d, z = it.z + Math.cos(a) * d;
      if (Math.abs(x) > half + 2 || !apart(x, z)) continue;
      out.push({ x: fix(x), z: fix(z), y: fix(R(C.height[0], C.height[1])), ph: fix(R(0, Math.PI * 2)), guard: 1 }); break;
    }
  }
  const rest = C.count - out.length;
  for (let n = 0; n < rest; n++) {   // the rest spread evenly down the route, alternating sides
    const lo = z0 + (z1 - z0) * n / rest, hi = z0 + (z1 - z0) * (n + 1) / rest;
    for (let t = 0; t < 30; t++) {
      const x = (n % 2 ? 1 : -1) * R(2.5, half), z = R(lo, hi);
      if (!apart(x, z) && t < 29) continue;
      out.push({ x: fix(x), z: fix(z), y: fix(R(C.height[0], C.height[1])), ph: fix(R(0, Math.PI * 2)) }); break;
    }
  }
  return out;
}
export const newMines = world => minesOf(world).map(() => ({ a: 1, s: 0, dx: 0, dz: 0 }));
// where mine m (with state st) is at run time `time`: its spot, its creep, and a slow sway and bob
export function minePos(world, m, st, time, out = {}) {
  const t = time + m.ph * 5;
  out.x = m.x + (st?.dx || 0) + Math.sin(t * 0.37) * 0.5; out.z = m.z + (st?.dz || 0) + Math.sin(t * 0.23) * 0.4;
  out.y = world.hgt(out.x, out.z) + m.y + Math.sin(t * 1.1) * 0.22;
  return out;
}
export const mineLive = (S, k) => !!S.mines?.[k]?.a;
export const mineIndex = id => typeof id === 'string' && id.startsWith('mn') ? +id.slice(2) : -1;

// every mine within r of (x, z) is spotted (a beacon or a scout looks: sim/towers.js)
export function spotMines(S, world, x, z, r, by, ev) {
  const at = {}; minesOf(world).forEach((m, k) => { const st = S.mines?.[k]; if (!st || st.s || !st.a) return; minePos(world, m, st, S.time || 0, at); if (Math.hypot(at.x - x, at.z - z) < r) { st.s = 1; ev.push({ type: 'mineSpot', k, by }); } });
}

// one tick: spotting, creeping toward a nearby Overseer (or drifting back), and the daze wearing off
export function stepMines(S, world, dt, ev) {
  const L = minesOf(world), T = S.mines; if (!L.length || !T) return;
  const C = K(world), ovs = birds(S), at = {};
  for (const p of ovs) if (p.av.daze) { p.av.daze.t -= dt; if (p.av.daze.t <= 0) delete p.av.daze; }
  for (const p of Object.values(S.players)) {   // spotting: anyone out there, from farther up high
    const av = p.av; if (!av || (p.mode !== 'exit' && p.mode !== 'kite')) continue;
    const Rs = p.mode === 'kite' || av.kind === 'overseer' ? C.spotAir : C.spot;
    for (let k = 0; k < L.length; k++) {
      const st = T[k]; if (st.s || !st.a || Math.abs(L[k].z - av.z) > Rs + C.roam) continue;
      minePos(world, L[k], st, S.time || 0, at);
      if (Math.hypot(at.x - av.x, at.z - av.z) < Rs) { st.s = 1; ev.push({ type: 'mineSpot', k, by: p.id }); }
    }
  }
  for (let k = 0; k < L.length; k++) {
    const st = T[k]; if (!st.a) continue;
    const m = L[k]; let best = null, bd = C.sense;
    if (Math.abs(m.z - S.beetle.z) < 120) for (const p of ovs) {
      if (p.av.daze || p.av.perch || Math.abs(p.av.y - world.hgt(m.x, m.z) - m.y) > C.sense) continue;   // (far over or under it, it drifts on)
      const d = Math.hypot(m.x + st.dx - p.av.x, m.z + st.dz - p.av.z); if (d < bd) { bd = d; best = p.av; }
    }
    let wx, wz;   // where it wants to be (as an offset from its spot)
    if (best) { wx = best.x - m.x; wz = best.z - m.z; const l = Math.hypot(wx, wz); if (l > C.roam) { wx *= C.roam / l; wz *= C.roam / l; } }
    else { wx = 0; wz = 0; }
    const dx = wx - st.dx, dz = wz - st.dz, d = Math.hypot(dx, dz), step = Math.min(d, C.creep * (best ? 1 : 0.5) * dt);
    if (d > 1e-4) { st.dx = +(st.dx + dx / d * step).toFixed(4); st.dz = +(st.dz + dz / d * step).toFixed(4); }
  }
}

// does p's Bird touch a live mine? It bursts: Glow lost, and the Bird is sent reeling away from it
export function mineTouch(S, world, p, ev, api) {
  const av = p.av; if (!isBird(p) || av.perch || !S.mines) return;
  const L = minesOf(world), C = K(world), at = {}, my = av.y + MINE_BODY;
  for (let k = 0; k < L.length; k++) {
    const st = S.mines[k]; if (!st.a || Math.abs(L[k].z + st.dz - av.z) > C.hit + 2) continue;
    minePos(world, L[k], st, S.time || 0, at);
    const dx = av.x - at.x, dz = av.z - at.z, d = Math.hypot(dx, dz);
    if (d > C.hit || Math.abs(at.y - my) > C.hitH) continue;
    st.a = 0;
    const ux = d > 0.05 ? dx / d : Math.sin(av.heading + Math.PI), uz = d > 0.05 ? dz / d : Math.cos(av.heading + Math.PI);
    av.daze = { t: C.daze, vx: +(ux * C.knock).toFixed(3), vz: +(uz * C.knock).toFixed(3), y: +av.y.toFixed(3) };
    av.vx = av.daze.vx; av.vz = av.daze.vz;
    api.addGlow(S, -C.glow, 'mines');
    ev.push({ type: 'mineBoom', k, who: p.id, glow: C.glow, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2) });
  }
}

// live mines near the Waiter as hit targets ('mn' + index): lockable only while its bow is up
export function mineTargets(S, world, av, reach, out = []) {
  const L = minesOf(world), C = K(world), at = {}; if (!S.mines || av.kind !== 'waiter') return out;
  for (let k = 0; k < L.length; k++) {
    const st = S.mines[k]; if (!st.a || Math.abs(L[k].x + st.dx - av.x) > reach + 1 || Math.abs(L[k].z + st.dz - av.z) > reach + 1) continue;
    minePos(world, L[k], st, S.time || 0, at);
    out.push({ id: 'mn' + k, x: at.x, y: at.y, z: at.z, r: C.r, h: 0, nolock: av.mode !== 'bow' });
  }
  return out;
}
function mineHit(S, world, k, p, ev, api) {
  const st = S.mines?.[k]; if (!st?.a) return;
  const C = K(world), at = minePos(world, minesOf(world)[k], st, S.time || 0);
  st.a = 0; st.s = 1;
  api.addGlow(S, C.bounty, 'mines');
  ev.push({ type: 'mineShot', k, by: p.id, glow: C.bounty, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2) });
}

// reeling from a burst: thrown along the blast (fading), spinning, sinking toward the ground; its own glide can't
// steer it until the daze wears off (then it rises back to its height by itself)
function reel(S, world, av) {
  const d = av.daze; if (!d) return;
  const C = K(world), fade = Math.max(0, d.t / C.daze);
  av.vx = d.vx * fade; av.vz = d.vz * fade;
  av.heading += 9 * fade * AVATAR_DT;
  const low = world.hgt(av.x, av.z) + C.sink;
  d.y = d.y ?? av.y; if (d.y > low) d.y += (low - d.y) * 0.04;
  av.y = d.y; av.vy = 0;
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'mines', version: 1, order: 55.5, live: true,
  init: world => newMines(world),
  step: (S, world, dt, ev) => stepMines(S, world, dt, ev),
  airMoved: (S, world, av) => reel(S, world, av),
  avatarStepped: (S, world, p, ev, api) => mineTouch(S, world, p, ev, api),
  targets: (S, world, av, R, A, out) => { mineTargets(S, world, av, R, out); },
  hit(S, world, e, p, ev, api) { const k = mineIndex(e.id); if (k < 0) return false; if (e.by === 'arrow' || e.by === 'squirt') mineHit(S, world, k, p, ev, api); return 'silent'; },
  leftOutside(S, world, p) { if (p.av?.daze) delete p.av.daze; },
};
