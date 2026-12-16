// The Kite (Moss, 2026-12-16): a little observation station. The player's spirit floats up into the air on a string
// tied to the cafe's back and drifts about with the move stick, as far as the string lets it, looking around with the
// look stick. It is a separate mode from the avatars out through the Exit hatch (p.mode 'kite', not 'exit'), so no
// rule that reaches for avatars (shadow spirits, bosses, foraging, the map's scouting) ever touches it: up there it
// is safe from everything. The string goes with the cafe: if the beetle walks on, the kite is towed along behind.
//
//   const k = newKite({ x, y, z, heading });   stepKite(k, BALANCE.kite, { x, z }, dt, groundAt, anchor)
// Fields the views read: x, y, z, vx, vy, vz, heading, speed, yawRate, accel (shared with the avatars), taut (0..1:
// how much of the string is out, so the view can draw it slack or pulled straight).
import { clamp, angDiff } from './math.js';

export function newKite({ x = 0, y = 0, z = 0, heading = 0, vx = 0, vz = 0 } = {}) {
  return { kind: 'kite', x, y, z, vx, vy: 0, vz, heading, speed: 0, yawRate: 0, accel: 0, ground: false, t: 0, taut: 0 };
}

// where the string is tied, in the world: { x, y, z }
export function kiteAnchor(S, world) {
  const [lx, ly, lz] = world.content.balance.kite.anchor, B = S.beetle, c = Math.cos(B.h), s = Math.sin(B.h);
  return { x: B.x + lx * c + lz * s, y: B.y + ly, z: B.z - lx * s + lz * c };   // as sim.js beetleToWorld
}

// inp: { x, z } world-space wish (length 0..1). groundAt(x, z) -> ground height. anchor: kiteAnchor()
export function stepKite(k, cfg, inp, dt, groundAt, anchor) {
  let wx = +inp.x || 0, wz = +inp.z || 0; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  k.t = (k.t || 0) + dt;
  // a lazy breeze that wanders it sideways a little, on top of the wish
  const bx = Math.sin(k.t * 0.37) * cfg.breeze, bz = Math.cos(k.t * 0.29 + 1.3) * cfg.breeze;
  const ease = 1 - Math.exp(-(l > 0.05 ? cfg.accel : cfg.drag) * dt);
  const ovx = k.vx, ovz = k.vz;
  k.vx += (wx * cfg.maxSpeed + bx - k.vx) * ease; k.vz += (wz * cfg.maxSpeed + bz - k.vz) * ease;
  k.x += k.vx * dt; k.z += k.vz * dt;
  // the string: never further from the tie point (along the ground) than its length; pulling outward stops there
  const dx = k.x - anchor.x, dz = k.z - anchor.z, d = Math.hypot(dx, dz);
  if (d > cfg.string) {
    k.x = anchor.x + dx / d * cfg.string; k.z = anchor.z + dz / d * cfg.string;
    const vn = (k.vx * dx + k.vz * dz) / d; if (vn > 0) { k.vx -= vn * dx / d; k.vz -= vn * dz / d; }
  }
  k.taut = clamp(Math.min(d, cfg.string) / cfg.string, 0, 1);
  k.speed = Math.hypot(k.vx, k.vz);
  k.accel = dt > 0 ? (k.speed - Math.hypot(ovx, ovz)) / dt : 0;
  const oh = k.heading;
  if (k.speed > 0.4) k.heading += clamp(angDiff(k.heading, Math.atan2(k.vx, k.vz)), -cfg.turn * dt, cfg.turn * dt);
  k.yawRate = dt > 0 ? angDiff(oh, k.heading) / dt : 0;
  // float at its height over the ground (and never below the tie point), bobbing on the breeze
  const want = Math.max(groundAt(k.x, k.z), anchor.y) + cfg.altitude + Math.sin(k.t * 1.1) * cfg.bob, oy = k.y;
  k.y += (want - k.y) * (1 - Math.exp(-cfg.rise * dt));
  k.vy = dt > 0 ? (k.y - oy) / dt : 0;
  return k;
}
