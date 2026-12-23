// The Bird (Moss, 2026-12-23: "Change name to Bird ... Consolidate tower/action mode into just bird"): the family's
// strategic defender and scout, an owl your spirit rides as the head of. It was the Overseer, then the UFO, and its id
// is still 'overseer' everywhere in the state and the commands.
//
// One way of flying: the wish is a direction in the air, { x, y, z } with length 0..1, and it flies there, any way at
// all, up and down too, between a floor over the ground and a ceiling. Letting go it glides on and slows to a hover.
//   dive     flying down it gathers speed, climbing it loses some (cfg.dive)
//   twirl    a corkscrew dash (Moss: "Twirl speed boost ability with cooldown"): cfg.twirl.time seconds at boost x its
//            speed, then cfg.twirl.cooldown before the next. It also shakes off a mine's daze.
//   perch    on the cafe's perch post (Moss: "Button to perch on cafe"): it rides along with the cafe, its bottles
//            brew quicker (sim/sleepy.js), and Leave works from there. Push the stick, or press again, to take off.
//   loaded   with the claw down, or someone in its claws (sim/claw.js), it flies slower
//
//   const b = newBird({ x, y, z, heading });
//   stepBird(b, cfg, { x, y, z, twirlN }, dt, groundAt)       in the air
//   stepPerched(b, cfg, input, dt, at)                        on the perch, at = { x, y, z, h } of the perch post
//   perchSpot(S, world) -> { x, y, z, h }                     where the perch post is now
//   nearPerch(S, world, p)                                    close enough for the Perch button?
//   steps, twirl presses: like the Beast's pounce, twirlN counts presses, so a quick tap is never lost between sends
//
// Fields the views read: x, y, z, vx, vy, vz, heading, speed, yawRate, accel (shared with the other avatars), ground,
//   twirl { t (seconds left), x, y, z (its direction) } while twirling, twirlCD (seconds until the next one),
//   perch (1: just landed or landing, 2: settled) while perched, claw and carry (sim/claw.js).
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp, angDiff } from './math.js';
import { statBonus } from './levels.js';

export function newBird({ x = 0, y = 0, z = 0, heading = 0 } = {}) {
  return { kind: 'overseer', x, y: y + 2, z, vx: 0, vy: 0, vz: 0, heading, speed: 0, yawRate: 0, accel: 0, ground: false, t: 0, twirlCD: 0 };
}
export const isBird = p => p?.mode === 'exit' && p.av?.kind === 'overseer';
export const birds = S => Object.values(S.players).filter(isBird);

// a new press of Twirl since the last step? (the first count seen after stepping out is not a press)
function pressed(b, n) {
  if (n == null) return false;
  if (b.twirlN === undefined) { b.twirlN = n; return false; }
  if (n === b.twirlN) return false;
  b.twirlN = n; return true;
}

export function stepBird(b, cfg, inp, dt, groundAt) {
  let wx = +inp.x || 0, wy = +inp.y || 0, wz = +inp.z || 0; const l = Math.hypot(wx, wy, wz); if (l > 1) { wx /= l; wy /= l; wz /= l; }
  const T = cfg.twirl, load = b.claw || b.carry ? cfg.loaded : 1, ovx = b.vx, ovz = b.vz, oy = b.y;
  b.t = (b.t || 0) + dt; b.twirlCD = Math.max(0, (b.twirlCD || 0) - dt);
  if (pressed(b, inp.twirlN) && b.twirlCD <= 0 && !b.trap && !b.claw) {
    const go = l > 0.2, h = b.heading;   // off where the stick points, or straight ahead
    b.twirl = { t: T.time, x: go ? wx / Math.min(1, l) : Math.sin(h), y: go ? wy / Math.min(1, l) : 0, z: go ? wz / Math.min(1, l) : Math.cos(h) };
    b.twirlCD = T.cooldown; delete b.daze;
  }
  let max = cfg.maxSpeed * load, k;
  if (b.twirl) {   // the dash: it holds its line, bending a little toward the stick
    const D = b.twirl, turn = 1 - Math.exp(-T.steer * dt); D.t -= dt;
    if (l > 0.2) { D.x += (wx - D.x) * turn; D.y += (wy - D.y) * turn; D.z += (wz - D.z) * turn; const d = Math.hypot(D.x, D.y, D.z) || 1; D.x /= d; D.y /= d; D.z /= d; }
    wx = D.x; wy = D.y; wz = D.z; max *= T.boost; k = 1 - Math.exp(-T.kick * dt);
    if (D.t <= 0) delete b.twirl;
  } else {
    max *= 1 - clamp(wy, -1, 1) * cfg.dive;   // gathers speed going down, loses it going up
    k = 1 - Math.exp(-(l > 0.05 ? cfg.accel : cfg.drag) * dt);
  }
  b.vx += (wx * max - b.vx) * k; b.vz += (wz * max - b.vz) * k; b.vy = (b.vy || 0) + (wy * max * cfg.climb - (b.vy || 0)) * Math.min(1, k * 1.5);
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.speed = Math.hypot(b.vx, b.vz);
  b.accel = dt > 0 ? (b.speed - Math.hypot(ovx, ovz)) / dt : 0;
  // it faces where it flies, swinging round as it banks into the turn (yawRate); hovering, it keeps facing the same way
  const oh = b.heading;
  if (b.speed > 0.5) b.heading += clamp(angDiff(b.heading, Math.atan2(b.vx, b.vz)), -cfg.turn * dt, cfg.turn * dt);
  b.yawRate = dt > 0 ? angDiff(oh, b.heading) / dt : 0;
  // between its floor and its ceiling over the ground, easing off as it nears either
  const gy = groundAt(b.x, b.z), lo = gy + cfg.floor + (b.carry ? cfg.carryFloor : 0), hi = gy + cfg.ceiling;
  if (b.y < lo) b.y += (lo - b.y) * (1 - Math.exp(-10 * dt)); else if (b.y > hi) b.y = hi;
  if (b.y < gy + 0.4) b.y = gy + 0.4;
  if (dt > 0) b.vy = (b.y - oy) / dt;
  return b;
}

// on the perch: it glides onto the post, then rides along. Letting go of the stick and pushing it again takes off
// (still holding it on landing doesn't), and so does a twirl
export function stepPerched(b, cfg, inp, dt, at) {
  const l = Math.hypot(+inp.x || 0, +inp.y || 0, +inp.z || 0), k = 1 - Math.exp(-(b.perch > 1 ? 30 : 6) * dt), ox = b.x, oy = b.y, oz = b.z, oh = b.heading;
  b.t = (b.t || 0) + dt; b.twirlCD = Math.max(0, (b.twirlCD || 0) - dt);
  if ((b.perch > 1 && l > 0.3) || pressed(b, inp.twirlN)) { takeOff(b, cfg); return b; }
  b.x += (at.x - b.x) * k; b.y += (at.y - b.y) * k; b.z += (at.z - b.z) * k; b.heading += angDiff(b.heading, at.h) * Math.min(1, k * 0.7);
  if (b.perch === 1 && l < 0.15 && Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) < 0.4) b.perch = 2;
  if (dt > 0) { b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt; b.vz = (b.z - oz) / dt; b.yawRate = angDiff(oh, b.heading) / dt; }
  b.speed = Math.hypot(b.vx, b.vz); b.accel = 0;
  return b;
}
function takeOff(b, cfg) { delete b.perch; b.vy = cfg.maxSpeed * 0.45; }

// the perch post, in the world: { x, y, z, h } (cfg.perch: beetle-local, by the cafe's body)
export function perchSpot(S, world) {
  const P = world.content.avatars.overseer.perch, B = S.beetle, body = world.content.stages?.[S.prog?.stage]?.body || 'beetle';
  const [lx, ly, lz] = P.at[body] || P.at.beetle, c = Math.cos(B.h), s = Math.sin(B.h);
  return { x: B.x + lx * c + lz * s, y: B.y + ly, z: B.z - lx * s + lz * c, h: B.h };   // as sim.js beetleToWorld
}
export function nearPerch(S, world, p) {
  if (!isBird(p) || p.av.perch || p.av.carry || p.av.claw || p.av.trap) return false;
  const at = perchSpot(S, world); return Math.hypot(p.av.x - at.x, p.av.y - at.y, p.av.z - at.z) < world.content.avatars.overseer.perch.reach;
}

// a player's Bird numbers with their level stats on (sim/levels.js levelCfg has done Swift): Spark twirls again sooner
export function birdCfg(S, world, p, cfg) {
  const sp = statBonus(S, world, p.id, 'spark');
  return sp ? { ...cfg, twirl: { ...cfg.twirl, cooldown: cfg.twirl.cooldown / (1 + sp) } } : cfg;
}

// ---------------------------------------------------------------- the feature (sim/features.js): the Perch button
export const feature = {
  id: 'bird', order: 63,
  commands: {
    perch: { doc: '{}: the Bird lands on the perch post on the cafe, when it is close by, or takes off from it', run(S, world, p, c, ev) {
      if (!isBird(p)) return;
      if (p.av.perch) { takeOff(p.av, world.content.avatars.overseer); ev.push({ type: 'perched', on: false, pid: p.id }); return; }
      if (!nearPerch(S, world, p)) return;
      p.av.perch = 1; delete p.av.twirl; ev.push({ type: 'perched', on: true, pid: p.id });
    } },
  },
};
