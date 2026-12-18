// Avatar movement rules: how a player's avatar (the Beast, for now) runs, turns and jumps.
// Pure like the rest of the sim: state is a plain JSON-safe object, input is plain data, no three.js or DOM.
// It steps at its own fixed rate (AVATAR_HZ) because a player-driven body needs a quicker loop than the cafe;
// a server can run it at the same rate and clients predict their own avatar with the same code.
//
//   const a = newAvatar('beast');                       // at the origin, facing +z
//   const events = stepAvatar(a, CONTENT.avatars.beast, { x, z, jump }, AVATAR_DT);
//
// input.x / input.z is the wished direction in world space, length 0..1 (the move stick, already turned by
// the camera). input.jump is whether the jump button is held. Heading 0 faces +z; forward = (sin h, cos h).
// Events: { type: 'jump', power, n (0 from the ground, 1+ an air jump) } | { type: 'land', impact } | { type: 'gait', gait }.
// cfg.airJumps (a town upgrade, sim/town.js avatarUpgrades) lets it jump again in the air: s.airJumps counts them.
import { clamp, lerp, angDiff } from './math.js';

export const AVATAR_HZ = 60, AVATAR_DT = 1 / AVATAR_HZ;

export function newAvatar(kind = 'beast', { x = 0, y = 0, z = 0, heading = 0 } = {}) {
  return { kind, x, y, z, vx: 0, vy: 0, vz: 0, heading, yawRate: 0, speed: 0, accel: 0, ground: true, rising: false,
    sinceGround: 0, jumpBuf: 0, held: false, gait: 'stand', t: 0, air: 0, airJumps: 0 };
}

// speedScale multiplies every ground speed; the curve, gait thresholds and accel numbers are written at scale 1
export const speedScale = cfg => cfg.speedScale ?? 1;
export const topSpeed = cfg => cfg.maxSpeed * speedScale(cfg);

// stick deflection (0..1) -> target ground speed, from the avatar's speed curve
export function speedForStick(cfg, m) {
  const c = cfg.speedCurve, k = speedScale(cfg);
  if (m < c[0][0]) return 0;
  for (let i = 1; i < c.length; i++) if (m <= c[i][0]) { const [a, sa] = c[i - 1], [b, sb] = c[i]; return k * (sa + (sb - sa) * (m - a) / (b - a)); }
  return k * c[c.length - 1][1];
}

// gait id for a speed; with prev given, a small hysteresis keeps the gait from flickering at a boundary
const HYST = 0.15;
export function gaitFor(cfg, speed, prev) {
  const G = cfg.gaits; let i = 0; speed /= speedScale(cfg);
  for (let k = 0; k < G.length; k++) if (G[k].from <= speed) i = k;
  const p = G.findIndex(g => g.id === prev);
  if (p >= 0 && i !== p) {
    if (i > p && speed < G[p + 1].from + HYST) i = p;
    else if (i < p && speed > G[p].from - HYST) i = p;
  }
  return G[i].id;
}

const approach = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);
// gravity right now, in the air: lighter in the apex band of a held jump (a short hang), heavier falling, and heavier
// rising once the button is let go (a short hop; not before cutAfter, so a quick tap still clears something)
export function gravityNow(cfg, s, held) {
  const g = cfg.gravity, band = cfg.apexBand || 0, fall = cfg.fallGravity ?? 1;
  if (band && held && Math.abs(s.vy) < band) {   // the top of a held jump: eases in, then ramps into the fall
    const ag = cfg.apexGravity ?? 1;
    return g * (s.vy >= 0 ? ag : lerp(ag, fall, -s.vy / band));
  }
  if (s.vy < 0) return g * fall;
  return held || (s.air || 0) < (cfg.cutAfter || 0) ? g : g * (cfg.cutGravity ?? 1);
}
// take-off speed that peaks at height h with the button held (the apex band's lighter gravity included)
export function launchSpeed(cfg, h) {
  const g = cfg.gravity, b = cfg.apexBand || 0, ag = cfg.apexGravity ?? 1, hb = b ? b * b / (2 * g * ag) : 0;
  return hb >= h ? Math.sqrt(2 * g * ag * h) : Math.sqrt(2 * g * (h - hb) + b * b);
}
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// advance one step; mutates s and returns events. groundAt(x, z) gives the ground height (flat 0 if left out).
export function stepAvatar(s, cfg, input = {}, dt = AVATAR_DT, groundAt = null) {
  const ev = [];
  let wx = +input.x || 0, wz = +input.z || 0, m = Math.hypot(wx, wz);
  if (m > 1) { wx /= m; wz /= m; m = 1; }
  const held = !!input.jump;
  if (held && !s.held) s.jumpBuf = cfg.jumpBuffer;
  s.held = held;
  const k = speedScale(cfg), sp01 = clamp(s.speed / (cfg.maxSpeed * k), 0, 1), prevSpeed = s.speed;

  // steering: turn toward the stick, quick when slow and wide at a gallop; ease off while facing away
  let target = speedForStick(cfg, m), wantYaw = 0;
  if (target > 0) {
    const d = angDiff(s.heading, Math.atan2(wx, wz));
    const maxTurn = lerp(cfg.turnSlow, cfg.turnFast, sp01 ** 0.8) * (s.ground ? 1 : cfg.airTurn);
    wantYaw = clamp(d * cfg.turnGain, -maxTurn, maxTurn);
    target *= lerp(cfg.reverseSlow, 1, (1 + Math.cos(d)) / 2);
  }
  const yawStep = cfg.yawAccel * dt;
  s.yawRate += clamp(wantYaw - s.yawRate, -yawStep, yawStep);
  s.heading = wrapAngle(s.heading + s.yawRate * dt);
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);

  // speed: builds slowly toward a gallop, and a galloping beast takes a while to stop
  const rate = k * (target > s.speed ? lerp(cfg.accel, cfg.accelTop, sp01) : lerp(cfg.brake, cfg.brakeTop, sp01));
  if (s.ground) {
    s.speed = approach(s.speed, target, rate * dt);
    // grip pulls the velocity onto the heading; a little drift is left at speed
    const g = 1 - Math.exp(-dt * lerp(cfg.gripSlow, cfg.gripFast, sp01));
    s.vx += (fx * s.speed - s.vx) * g; s.vz += (fz * s.speed - s.vz) * g;
  } else {
    // in the air momentum is kept: only a little air control toward the wished velocity
    const dx = fx * target - s.vx, dz = fz * target - s.vz, dl = Math.hypot(dx, dz), step = rate * cfg.airControl * dt;
    if (dl > step) { s.vx += dx / dl * step; s.vz += dz / dl * step; } else { s.vx += dx; s.vz += dz; }
    s.speed = Math.max(0, s.vx * fx + s.vz * fz);
  }

  // jump: buffered presses and a little coyote time; a running jump goes higher and further
  s.sinceGround = s.ground ? 0 : s.sinceGround + dt;
  if (s.jumpBuf > 0 && !s.rising && (s.ground || s.sinceGround < cfg.coyote)) {
    s.vy = launchSpeed(cfg, lerp(cfg.jumpHeight, cfg.jumpHeightRun, sp01)) + cfg.gravity * dt * 0.5;   // (half a step of gravity: the fixed step peaks where the sum says)
    const boost = k * cfg.leapBoost * sp01; s.vx += fx * boost; s.vz += fz * boost; s.speed += boost;
    s.ground = false; s.rising = true; s.jumpBuf = 0; s.sinceGround = cfg.coyote; s.air = 0;
    ev.push({ type: 'jump', power: sp01, n: 0 });
  } else if (s.jumpBuf > 0 && !s.ground && s.sinceGround >= cfg.coyote && (s.airJumps || 0) < (cfg.airJumps || 0)) {
    // an air jump: up again from here, turning part of the way toward the stick
    s.airJumps = (s.airJumps || 0) + 1;
    s.vy = launchSpeed(cfg, cfg.airJumpHeight ?? cfg.jumpHeight) + cfg.gravity * dt * 0.5;
    if (m > 0.05) {
      const h = Math.hypot(s.vx, s.vz), want = Math.max(h, target), k = cfg.airJumpSteer ?? 0.5;
      s.vx += (wx / m * want - s.vx) * k; s.vz += (wz / m * want - s.vz) * k;
      s.heading = wrapAngle(s.heading + angDiff(s.heading, Math.atan2(wx, wz)) * k); s.yawRate = 0;
    }
    s.rising = true; s.jumpBuf = 0; s.air = 0;
    ev.push({ type: 'jump', power: sp01, n: s.airJumps });
  }
  s.jumpBuf = Math.max(0, s.jumpBuf - dt);
  if (!s.ground) {
    s.air = (s.air || 0) + dt;
    s.vy -= gravityNow(cfg, s, held) * dt;
    if (cfg.maxFall && s.vy < -cfg.maxFall) s.vy = -cfg.maxFall;
    if (s.vy <= 0) s.rising = false;
  }

  s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;
  const gy = groundAt ? groundAt(s.x, s.z) : 0;
  if (s.y <= gy) {
    if (!s.ground) {
      const impact = -s.vy, k = 1 - cfg.landSlow * clamp(impact / 25, 0, 1);
      s.speed *= k; s.vx *= k; s.vz *= k;
      ev.push({ type: 'land', impact });
    }
    s.y = gy; s.vy = 0; s.ground = true; s.rising = false; s.air = 0; s.airJumps = 0;
  } else if (s.ground) {
    // stay on the ground down gentle slopes; leave it off a ledge
    if (s.y - gy < 0.3) s.y = gy; else s.ground = false;
  }

  s.accel = (s.speed - prevSpeed) / dt;
  const gait = gaitFor(cfg, s.speed, s.gait);
  if (gait !== s.gait) { s.gait = gait; ev.push({ type: 'gait', gait }); }
  s.t += dt;
  return ev;
}
