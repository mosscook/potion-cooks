// High places (Moss, 2026-12-16: "more verticality, places only the Beast can reach"): stumps and crags along the
// route with flat tops you can stand on. Low ones anyone can hop onto; tall ones only the Beast can reach, by
// leaping at the wall and scrambling up it with its claws. Rare ingredients grow on top (sim/forage.js, habitat 'high').
//
//   route.perches   [{ x, z, r, h, kind }]: a round footprint of radius r whose flat top is h above the ground at its
//                   centre; kind 'stump' or 'crag' is only how it looks (src/art/perches.js)
//   world.perches   the same with top (world height of the top), base (lowest ground under its rim), rim (highest
//                   ground just outside it), beastOnly and peak (see makePerches). Static, rebuilt on every machine
//   standAt(x, z, y) the surface something at height y stands on: the ground, or the highest top under (x, z) that
//                   is no more than stepUp above y (so a wall is not a floor until you are up there)
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp } from './math.js';

// high = how far a top must stand over everything around it to be Beast-only (balance.forage.high)
export function makePerches(route, T, high = 2.5) {
  const out = (route.perches || []).map(p => {
    let base = T.hgt(p.x, p.z), rim = -1e9;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      base = Math.min(base, T.hgt(p.x + s * p.r, p.z + c * p.r)); rim = Math.max(rim, T.hgt(p.x + s * (p.r + 0.6), p.z + c * (p.r + 0.6)));
    }
    return { x: p.x, z: p.z, r: p.r, kind: p.kind || 'crag', top: +(T.hgt(p.x, p.z) + p.h).toFixed(3), base: +base.toFixed(3), rim: +rim.toFixed(3) };
  });
  // beastOnly: it rises at least `high` over the ground at its foot and every lower perch touching it; peak: none
  // touching it is taller (the top of a climb)
  for (const o of out) {
    const touching = out.filter(q => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + 0.5);
    o.beastOnly = o.top - Math.max(o.rim, ...touching.filter(q => q.top < o.top).map(q => q.top)) >= high;
    o.peak = !touching.some(q => q.top > o.top);
  }
  return out;
}

// the surface under (x, z) for something at height y. P = balance.perch ({ stepUp, edge })
export function standAt(perches, T, P, x, z, y) {
  let g = T.hgt(x, z);
  for (const o of perches) {
    if (o.top <= g || o.top > y + P.stepUp) continue;
    const dx = x - o.x, dz = z - o.z, r = o.r + P.edge;
    if (dx * dx + dz * dz < r * r) g = o.top;
  }
  return g;
}

// keep a body (x, z, y, vx, vz) out of every perch wall it is below the top of; returns the perch it touched last, or null
export function perchWalls(perches, P, b, pad = P.pad) {
  let hit = null;
  for (const o of perches) {
    if (b.y >= o.top - P.stepUp) continue;
    const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), m = o.r + pad;
    if (d >= m || d < 1e-6) continue;
    b.x = o.x + dx / d * m; b.z = o.z + dz / d * m;
    const vn = (b.vx * dx + b.vz * dz) / d; if (vn < 0) { b.vx -= vn * dx / d; b.vz -= vn * dz / d; }
    hit = o;
  }
  return hit;
}

// The Beast's scramble: in the air, pressed against a wall it faces, with the top within its claws' reach, it climbs
// up onto the top. S = the Beast's scramble config (content/avatars.js). Starts a.climb and returns its event, or null.
export function tryScramble(perches, P, S, a) {
  if (a.ground || a.climb) return null;
  const fx = Math.sin(a.heading), fz = Math.cos(a.heading);
  for (const o of perches) {
    const rise = o.top - a.y;
    if (rise <= P.stepUp * 0.5 || rise > S.reach) continue;
    const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz);
    if (d > o.r + P.pad + S.touch || d < 1e-6) continue;
    if ((fx * dx + fz * dz) / d < S.face) continue;   // only a wall it is facing
    const into = Math.min(S.into, o.r * 0.6), x1 = o.x - dx / d * (o.r - into), z1 = o.z - dz / d * (o.r - into);
    a.climb = { t: 0, d: +(S.time + S.perUnit * rise).toFixed(3), x0: a.x, y0: a.y, z0: a.z, x1, y1: o.top, z1 };
    a.heading = Math.atan2(dx, dz); a.vx = 0; a.vz = 0; a.speed = 0; a.yawRate = 0; a.rising = false;
    return { type: 'scramble', y: o.top, rise: +rise.toFixed(2) };
  }
  return null;
}

// advance a scramble; returns its event on the step it ends (the Beast stands on the top, walking on), else null
export function stepScramble(a, S, dt) {
  const c = a.climb; c.t += dt;
  const u = clamp(c.t / c.d, 0, 1), up = 1 - (1 - u) ** 2, over = u * u;   // up the wall first, then over the lip
  const py = a.y; a.y = c.y0 + (c.y1 - c.y0) * up;
  a.x = c.x0 + (c.x1 - c.x0) * over; a.z = c.z0 + (c.z1 - c.z0) * over;
  a.vy = (a.y - py) / dt; a.ground = false; a.t += dt;
  if (u < 1) return null;
  const fx = Math.sin(a.heading), fz = Math.cos(a.heading);
  a.y = c.y1; a.vy = 0; a.ground = true; a.rising = false; a.sinceGround = 0;
  a.speed = S.exitSpeed; a.vx = fx * S.exitSpeed; a.vz = fz * S.exitSpeed;
  delete a.climb;
  return { type: 'climbed', y: a.y };
}
