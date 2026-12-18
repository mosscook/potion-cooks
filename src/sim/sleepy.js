// Sleepy brew drops (Moss, 2026-12-18: "Drop soothing sleepy white potion brews to stun patrons"). The Overseer
// carries a few bottles of soothing white brew; a press lets one fall from its carriage. It drops straight down
// (carried on a little by the Overseer's drift) and splashes where it lands:
//
//   - every patron within the splash dozes off: it stays put, its wants and its patience wait for it, and a dozing
//     feral neither chases nor bites. Waking up, it shrugs off another dose for a few seconds.
//   - shadow spirits in the brambles are stunned (as by a Waiter's hit), and a boss is slowed for a moment
//
// The bottles brew again one at a time, outside or in. Numbers in balance.sleepy (content/sleepy.js).
//
//   S.sleepy   { drops: [{ id, x, y, z, vx, vy, vz, by }], next, carry: { pid: { n, t } } }: bottles falling, and each
//              player's bottles (n in hand, t seconds until the next one is brewed)
//   s.sleep    on a patron: seconds of sleep left (sim.js holds a sleeping patron still); s.wake: seconds it can't be
//              put to sleep again
//
// Command: sleepyDrop {} (the Overseer only). Events: sleepyDrop { id, pid, x, y, z }, sleepyNo { pid } (no bottle in
// hand), sleepySplash { id, by, x, y, z, n (patrons put to sleep) }, sleepyWake { sid }.
// Pure: plain data in, plain data out, no three.js or DOM.
import { stunShadow, shadowAwake } from './brambles.js';

const K = world => world.content.balance.sleepy;
// p's bottles: how many in hand, and how long until the next is brewed
export function sleepyCarry(S, world, pid) {
  const c = S.sleepy?.carry[pid]; return c ? { n: c.n, t: c.t } : { n: K(world).carry, t: 0 };
}
// can patron s be put to sleep right now?
export const canSleep = s => !s.decor && s.state !== 'content' && s.state !== 'leave' && !(s.wake > 0);

export function sleepyDrop(S, world, p, ev) {
  const av = p.av; if (p.mode !== 'exit' || !av || av.kind !== 'overseer') return;
  const C = K(world), X = S.sleepy, c = X.carry[p.id] ||= { n: C.carry, t: 0 };
  if (c.n < 1) { ev.push({ type: 'sleepyNo', pid: p.id }); return; }
  c.n--; if (c.t <= 0) c.t = C.refill;
  const d = { id: X.next++, x: +av.x.toFixed(3), y: +(av.y - 0.2).toFixed(3), z: +av.z.toFixed(3), vx: +((av.vx || 0) * 0.6).toFixed(3), vy: 0, vz: +((av.vz || 0) * 0.6).toFixed(3), by: p.id };
  X.drops.push(d);
  ev.push({ type: 'sleepyDrop', id: d.id, pid: p.id, x: d.x, y: d.y, z: d.z });
}

// a bottle bursts at (x, z): everyone in the splash dozes off
export function sleepySplash(S, world, x, z, by, ev, id = 0) {
  const C = K(world), R = C.radius; let n = 0;
  for (const s of S.spirits) {
    if (!canSleep(s) || Math.abs(s.x - x) > R || Math.abs(s.z - z) > R || Math.hypot(s.x - x, s.z - z) > R) continue;
    s.sleep = +(C.sleep * (C.sleepK?.[s.kind] ?? 1)).toFixed(2); s.vx = 0; s.vz = 0; n++;
  }
  for (const P of S.brambles || []) for (const sh of P.shadows) {
    if (shadowAwake(sh) && sh.st !== 'stun' && Math.hypot(sh.x - x, sh.z - z) < R) stunShadow(S, world, sh.id, by, ev);
  }
  for (const b of S.bosses?.list || []) if (Math.hypot(b.x - x, b.z - z) < R + 2) b.stun = Math.max(b.stun || 0, C.boss);
  ev.push({ type: 'sleepySplash', id, by, x: +x.toFixed(2), y: +world.hgt(x, z).toFixed(2), z: +z.toFixed(2), n });
  return n;
}

export function stepSleepy(S, world, dt, ev) {
  const X = S.sleepy; if (!X) return;
  const C = K(world);
  // brew the next bottle, one at a time
  for (const c of Object.values(X.carry)) {
    if (c.n >= C.carry) { c.t = 0; continue; }
    c.t -= dt; if (c.t <= 0) { c.n++; c.t = c.n < C.carry ? C.refill : 0; }
  }
  // bottles falling
  for (let i = X.drops.length - 1; i >= 0; i--) {
    const d = X.drops[i];
    d.vy -= C.gravity * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    const g = world.hgt(d.x, d.z);
    if (d.y <= g) { X.drops.splice(i, 1); sleepySplash(S, world, d.x, d.z, d.by, ev, d.id); }
  }
  // dozing and waking
  for (const s of S.spirits) {
    if (s.wake > 0) { s.wake = Math.max(0, s.wake - dt); if (!s.wake) delete s.wake; }
    if (s.sleep == null) continue;
    if (s.state === 'content' || s.state === 'leave') { delete s.sleep; continue; }
    s.sleep = Math.max(0, s.sleep - dt);
    if (s.sleep <= 0) { delete s.sleep; s.wake = C.resist; ev.push({ type: 'sleepyWake', sid: s.id }); }
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'sleepy', version: 1, order: 32, live: true,
  init: () => ({ drops: [], next: 1, carry: {} }),
  step: (S, world, dt, ev) => stepSleepy(S, world, dt, ev),
  commands: { sleepyDrop: { doc: '{}: the Overseer lets a bottle of sleepy brew fall from its carriage', run: (S, world, p, c, ev) => sleepyDrop(S, world, p, ev) } },
};
