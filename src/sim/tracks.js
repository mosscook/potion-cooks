// Burrower tracks (Moss, 2026-12-17: "Tracks to find and follow. Lead to buried glow and ingredients. They can't be
// seen from a distance so you have to notice them when you run close by them and then follow them closely. Markings
// of tracks show the direction. Tracks go in fun winding paths of various lengths.").
//
// A little burrower carried its finds off the path and buried them. Its trail of three-toed prints starts beside the
// path, winds out into the forest (swings, wiggles, now and then a little loop) and ends at a mound of turned earth.
// Every print points the way the burrower went. The client draws prints only near an avatar on foot, so they are
// found by running close by and followed by staying close. An avatar that forages (the Beast, the Waiter) standing on
// the mound digs it up: Glow for the cafe, ingredients into its pack. Numbers in balance.tracks (content/tracks.js).
//
//   tracksOf(world)   the trails: [{ kind, pts: [[x, z], ...] (from the path end to the stash), len, x, z, y (the
//                     stash), x0, x1, z0, z1 (bounds), glow, items: [ingredient index, ...] }]. Static, built from
//                     the route on every machine (its own seeded generator), so it is never sent.
//   printsOf(world)   every print: [{ k (trail), x, z, h (heading: the way its toes point, x = sin h, z = cos h),
//                     side (-1 left foot, 1 right), d (how far along the trail) }]
//   S.tracks          { dig: [0..1 how far each stash is dug], cold: [s until a dug stash is buried again, 0 = buried],
//                     left: [[ingredients still lying in an open hole, for the next pack with room], ...] }
//
// Events: trackDug { k, kind, glow, items, left, pid, x, y, z } when a stash comes up;
//         trackLoot { k, items, pid } when someone picks up what was left in an open hole.
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';
import { inPatch } from './brambles.js';
import { forages, packSize } from './forage.js';

const TAU = Math.PI * 2, fix = v => +v.toFixed(2);
const PLACED = new WeakMap(), PRINTS = new WeakMap();

// the path's x at z (route.path runs from south to north)
export function pathXAt(path, z) {
  if (z <= path[0][1]) return path[0][0];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (z <= b[1]) return a[0] + (b[0] - a[0]) * (z - a[1]) / ((b[1] - a[1]) || 1);
  }
  return path[path.length - 1][0];
}
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

// ---------------------------------------------------------------- where they run (world building)
export function tracksOf(world) {
  let out = PLACED.get(world); if (out) return out;
  out = []; PLACED.set(world, out);
  const C = world.content.balance.tracks; if (!C?.count) return out;
  const route = world.route, rnd = makeRandom((route.worldSeed | 0) * 4421 + 563), R = (a, b) => a + (b - a) * rnd();
  const z0 = 30, z1 = route.town.z - 24, glade = route.glade;
  const rocks = world.colliders || [], brambles = world.brambles || [], plants = world.plants || [], caches = world.caches || [];
  const ings = world.content.ingredients || [];
  const common = ings.map((g, i) => i).filter(i => ings[i].count > 0 && !ings[i].rare), rare = ings.map((g, i) => i).filter(i => ings[i].rare);
  const kinds = Object.entries(C.kinds), total = kinds.reduce((a, [, k]) => a + (k.weight || 0), 0);
  // open ground: inside the edges, out of the creek and off the log, clear of rocks, perches, brambles and the glade
  const free = (x, z, pad) => Math.abs(x) < C.edge && z > z0 - 8 && z < z1 + 14 && world.creekBand(z) <= 0 && !world.onLog(x, z)
    && !rocks.some(o => Math.abs(o.z - z) < o.r + pad && Math.hypot(o.x - x, o.z - z) < o.r + pad)
    && !brambles.some(b => inPatch(b, x, z, pad + 0.6))
    && (!glade || Math.hypot(x - glade.x, z - glade.z) > glade.r + 3);
  // away from every trail laid so far
  const apart = (x, z) => !out.some(t => z > t.z0 - C.apart && z < t.z1 + C.apart && x > t.x0 - C.apart && x < t.x1 + C.apart
    && t.pts.some(p => Math.abs(p[1] - z) < C.apart && Math.hypot(p[0] - x, p[1] - z) < C.apart));
  const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8];
  for (let n = 0; n < C.count; n++) {
    const lo = z0 + (z1 - z0) * n / C.count, hi = z0 + (z1 - z0) * (n + 1) / C.count;
    for (let attempt = 0; attempt < 60; attempt++) {
      let pick = R(0, total), kind = kinds[0][0];
      for (const [id, k] of kinds) { pick -= k.weight || 0; if (pick <= 0) { kind = id; break; } }
      const K = C.kinds[kind], len = R(K.len[0], K.len[1]);
      let z = R(lo, hi), side = rnd() < 0.5 ? -1 : 1, x = pathXAt(route.path, z) + side * R(1.2, 3.2);
      if (!free(x, z, 0.8) || !apart(x, z)) continue;
      // the heading (x = sin, z = cos): out from the path, then a slow swing, a quick wiggle and maybe a loop
      const M = C.meander, a0 = side * Math.PI / 2 + R(-0.8, 0.8);
      const L1 = R(M.swingLen[0], M.swingLen[1]), L2 = R(M.wiggleLen[0], M.wiggleLen[1]), p1 = R(0, TAU), p2 = R(0, TAU);
      const A1 = M.swing * R(0.6, 1), A2 = M.wiggle * R(0.6, 1);
      const curlAt = rnd() < C.curl ? R(0.25, 0.65) * len : -1, curlDir = rnd() < 0.5 ? -1 : 1;
      const pts = [[fix(x), fix(z)]];
      let s = 0, off = 0;
      while (s < len) {
        const a = a0 + off + A1 * Math.sin(TAU * s / L1 + p1) + A2 * Math.sin(TAU * s / L2 + p2) + (curlAt >= 0 ? curlDir * TAU * smooth((s - curlAt) / C.curlLen) : 0);
        // near the edge, lean back toward the middle
        if (Math.abs(x) > C.edge - 5 && Math.sign(x) * Math.sin(a) > -0.3) off -= Math.sign(x) * (Math.cos(a) < 0 ? -1 : 1) * 0.12;
        let moved = false;
        for (const d of TURNS) {   // blocked: turn aside (and keep the turn)
          const nx = x + Math.sin(a + d) * C.step, nz = z + Math.cos(a + d) * C.step;
          if (!free(nx, nz, 0.6) || !apart(nx, nz)) continue;
          off += d; x = nx; z = nz; moved = true; break;
        }
        if (!moved) break;
        pts.push([fix(x), fix(z)]); s += C.step;
      }
      if (s < K.len[0]) continue;   // boxed in too early: try another start
      // the stash: not on a plant or a cache, with room round it
      if (!free(x, z, 1.1) || plants.some(p => Math.hypot(p.x - x, p.z - z) < 1.6) || caches.some(c => Math.hypot(c.x - x, c.z - z) < 1.8)) continue;
      const items = [];
      for (let i = 0; i < K.items; i++) items.push(i === 0 && rare.length && rnd() < (K.rare || 0) ? rare[Math.floor(rnd() * rare.length)] : common[Math.floor(rnd() * common.length)]);
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      out.push({ kind, pts, len: fix(s), x: fix(x), z: fix(z), y: fix(world.hgt(fix(x), fix(z))),
        x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), glow: K.glow, items });
      break;
    }
  }
  return out;
}

// every print along every trail: left, right, left... at `stride`, toes pointing along the trail
export function printsOf(world) {
  let out = PRINTS.get(world); if (out) return out;
  out = []; PRINTS.set(world, out);
  const C = world.content.balance.tracks; if (!C) return out;
  tracksOf(world).forEach((t, k) => {
    const P = t.pts, cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = cum[cum.length - 1];
    const at = d => {   // the point d along the trail
      d = Math.max(0, Math.min(total, d)); let i = 1; while (i < P.length - 1 && cum[i] < d) i++;
      const u = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u];
    };
    let side = -1;
    for (let d = 0.3; d < total - 0.6; d += C.stride, side = -side) {
      const a = at(d - 0.3), b = at(d + 0.3), h = Math.atan2(b[0] - a[0], b[1] - a[1]), m = at(d);
      // a step to the side of the line: right of the heading is (cos h, -sin h)
      out.push({ k, x: fix(m[0] + Math.cos(h) * C.gait * side), z: fix(m[1] - Math.sin(h) * C.gait * side), h: +h.toFixed(3), side, d: fix(d) });
    }
  });
  return out;
}

// ---------------------------------------------------------------- state and rules
export const newTracks = world => { const n = tracksOf(world).length; return { dig: Array(n).fill(0), cold: Array(n).fill(0), left: Array.from({ length: n }, () => []) }; };
// the stash under avatar av (within digReach, standing on the ground, not up a perch), or -1
export function stashUnder(world, av) {
  const C = world.content.balance.tracks, list = tracksOf(world);
  for (let k = 0; k < list.length; k++) {
    const t = list[k]; if (Math.abs(t.z - av.z) > C.digReach || Math.hypot(t.x - av.x, t.z - av.z) > C.digReach) continue;
    if ((av.y ?? t.y) - world.hgt(av.x, av.z) > 0.7) continue;
    return k;
  }
  return -1;
}
// move what fits from `items` into player p's pack; returns what went in (the rest stays in `items`)
function intoPack(S, world, p, items) {
  p.pack ??= [];
  const room = Math.max(0, packSize(S, world, p.id) - p.pack.length), took = items.splice(0, room);
  p.pack.push(...took);
  return took;
}
export function stepTracks(S, world, dt, ev, api) {
  const T = S.tracks, C = world.content.balance.tracks; if (!T || !C) return;
  const list = tracksOf(world), rate = new Map();   // stash k -> { p, r } the quickest digger on it
  for (let k = 0; k < list.length; k++) if (T.cold[k] > 0) { T.cold[k] = Math.max(0, T.cold[k] - dt); if (T.cold[k] === 0) { T.dig[k] = 0; T.left[k] = []; } }
  for (const p of Object.values(S.players)) {
    const av = p.av; if (p.mode !== 'exit' || !av || !forages(world, av.kind) || !C.dig[av.kind] || av.climb) continue;
    const k = stashUnder(world, av); if (k < 0) continue;
    if (T.cold[k] > 0) {   // an open hole: pick up what the last digger had no room for
      if (T.left[k].length && (p.pack?.length ?? 0) < packSize(S, world, p.id)) { const items = intoPack(S, world, p, T.left[k]); ev.push({ type: 'trackLoot', k, items, pid: p.id }); }
      continue;
    }
    const r = 1 / C.dig[av.kind], cur = rate.get(k);
    if (!cur || r > cur.r) rate.set(k, { p, r });
  }
  for (let k = 0; k < list.length; k++) {
    if (T.cold[k] > 0) continue;
    const d = rate.get(k);
    if (!d) { if (T.dig[k] > 0) T.dig[k] = Math.max(0, T.dig[k] - C.decay * dt); continue; }
    T.dig[k] = Math.min(1, T.dig[k] + d.r * dt);
    if (T.dig[k] < 1) continue;
    // up it comes
    const t = list[k], p = d.p, g0 = S.cafe.glow;
    api.addGlow(S, t.glow, 'treasure');
    const left = t.items.slice(), items = intoPack(S, world, p, left);
    T.dig[k] = 0; T.cold[k] = C.renew; T.left[k] = left;
    ev.push({ type: 'trackDug', k, kind: t.kind, glow: +(S.cafe.glow - g0).toFixed(2), items, left: left.length, pid: p.id, x: t.x, y: t.y, z: t.z });
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'tracks', version: 1, order: 57, live: true,
  init: world => newTracks(world),
  step: (S, world, dt, ev, api) => stepTracks(S, world, dt, ev, api),
};
