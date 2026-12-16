// The Overseer: the tower-defense avatar (Moss, 2026-12-16), a little hot air balloon that glides above the ground, out of
// every spirit's reach, so nothing on the ground can touch it. The stick sets where it wants to drift; it eases into
// that speed and eases out of it again, like a balloon on the breeze, and turns to face its drift. Its height follows the ground
// at a fixed altitude, smoothly, so it rolls over hills instead of hugging them.
// It never jumps or attacks: what it does is drop towers, pour brew into them and salvage them (sim/towers.js), each
// at the ground point straight under it.
//
//   const o = newOverseer({ x, y, z, heading });   stepOverseer(o, AVATARS.overseer, { x, z }, dt, groundAt)
// Fields the views read: x, y, z, vx, vy, vz, heading, speed, yawRate, accel (shared with the other avatars), ground.
import { clamp, angDiff } from './math.js';

export function newOverseer({ x = 0, y = 0, z = 0, heading = 0 } = {}) {
  return { kind: 'overseer', x, y, z, vx: 0, vy: 0, vz: 0, heading, speed: 0, yawRate: 0, accel: 0, ground: false, t: 0 };
}

// inp: { x, z } world-space wish (length 0..1). groundAt(x, z) -> ground height.
export function stepOverseer(o, cfg, inp, dt, groundAt) {
  let wx = +inp.x || 0, wz = +inp.z || 0; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  // glide: ease toward the wished velocity (slow to start), and drift to a stop when let go (slower still)
  const k = 1 - Math.exp(-(l > 0.05 ? cfg.accel : cfg.drag) * dt);
  const ovx = o.vx, ovz = o.vz;
  o.vx += (wx * cfg.maxSpeed - o.vx) * k; o.vz += (wz * cfg.maxSpeed - o.vz) * k;
  o.x += o.vx * dt; o.z += o.vz * dt;
  o.speed = Math.hypot(o.vx, o.vz);
  o.accel = dt > 0 ? (Math.hypot(o.vx, o.vz) - Math.hypot(ovx, ovz)) / dt : 0;
  // face where it drifts (the carriage swings into the turn: yawRate)
  const oh = o.heading;
  if (o.speed > 0.3) o.heading += clamp(angDiff(o.heading, Math.atan2(o.vx, o.vz)), -cfg.turn * dt, cfg.turn * dt);
  o.yawRate = dt > 0 ? angDiff(oh, o.heading) / dt : 0;
  // float at altitude over the ground, with a slow breathing bob
  o.t = (o.t || 0) + dt;
  const want = groundAt(o.x, o.z) + cfg.altitude + Math.sin(o.t * 1.3) * cfg.bob, oy = o.y;
  o.y += (want - o.y) * (1 - Math.exp(-cfg.rise * dt));
  o.vy = dt > 0 ? (o.y - oy) / dt : 0;
  return o;
}
