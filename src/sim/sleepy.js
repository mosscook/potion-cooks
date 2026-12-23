// The Bird's potion drop, its basic ability (Moss, 2026-12-23: "Potion drop is their primary/basic ability, make potion
// dropping more interesting and challenging"; before that, 2026-12-18: "Drop soothing sleepy white potion brews to stun
// patrons"). The Bird carries a few bottles of soothing white brew; a press lets one go, and it is a bombing run:
//
//   lead     the bottle keeps all the speed the Bird had, so it lands ahead of a Bird that flies fast; diving throws it
//            down flatter and quicker, climbing lobs it. dropAim() says where it would land (the ring in the view)
//   height   from higher up the splash is wider, but it takes longer to land and patrons don't stand still
//   splash   every patron in it dozes off: it stays put, its wants and patience wait for it, and a dozing feral neither
//            chases nor bites. Waking up, it shrugs off another dose for a few seconds. Shadow spirits in the brambles are
//            stunned (as by a Waiter's hit), a boss is slowed for a moment, and a tower is mended and filled (sim/towers.js)
//   bullseye right on a patron: that is a drink, `hits` white-brew hits, and the bottle comes straight back
//   streak   splashes in a row that catch somebody widen the next one, a step each; one that catches nobody ends it
//
// The bottles brew again one at a time, outside or in, and quicker on the cafe's perch. Numbers in balance.sleepy.
//
//   S.sleepy   { drops: [{ id, x, y, z, vx, vy, vz, by, h (the height it fell from) }], next,
//                carry: { pid: { n, t, s } } }: bottles falling, and each player's bottles (n in hand, t seconds until
//              the next one is brewed, s their streak)
//   s.sleep    on a patron: seconds of sleep left (sim.js holds a sleeping patron still); s.wake: seconds it can't be
//              put to sleep again
//
// Command: sleepyDrop {} (the Bird only). Events: sleepyDrop { id, pid, x, y, z }, sleepyNo { pid } (no bottle in
// hand), sleepySplash { id, by, x, y, z, r (its size), n (patrons put to sleep), eye (the patron it hit square on, or
// null), streak }, sleepyWake { sid }.
// Pure: plain data in, plain data out, no three.js or DOM.
import { stunShadow, shadowAwake } from './brambles.js';
import { clamp } from './math.js';
import { flying } from './patrons.js';
import { isBird } from './bird.js';
import { soakTower } from './towers.js';
import { statBonus } from './levels.js';
const TICK = 1 / 30;   // the sim's tick (sim.js TICK; features never import sim.js)

const K = world => world.content.balance.sleepy;
// p's bottles: how many in hand, how long until the next is brewed, and their streak
export function sleepyCarry(S, world, pid) {
  const c = S.sleepy?.carry[pid]; return c ? { n: c.n, t: c.t, s: c.s || 0 } : { n: K(world).carry, t: 0, s: 0 };
}
// can patron s be put to sleep right now?
export const canSleep = s => !s.decor && s.state !== 'content' && s.state !== 'leave' && !(s.wake > 0);

// how wide a bottle splashes that fell h, on a streak of n
export function splashRadius(C, h, n = 0) {
  const [r0, r1] = C.radius, [h0, h1] = C.heights;
  return r0 + (r1 - r0) * clamp((h - h0) / (h1 - h0), 0, 1) + Math.min(n, C.streak.max) * C.streak.wider;
}
const bottleFrom = av => ({ x: av.x, y: av.y - 0.2, z: av.z, vx: av.vx || 0, vy: av.vy || 0, vz: av.vz || 0 });
function fall(C, d, dt) { d.vy -= C.gravity * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; }
// where a bottle let go right now would land: { x, y, z, t (seconds), h (how far it falls) }
export function dropAim(world, av) {
  const C = K(world), d = bottleFrom(av), y0 = d.y; let t = 0;
  for (let i = 0; i < 180; i++) { fall(C, d, TICK); t += TICK; if (d.y <= world.hgt(d.x, d.z)) break; }
  const y = world.hgt(d.x, d.z); return { x: d.x, y, z: d.z, t, h: Math.max(0, y0 - y) };
}

export function sleepyDrop(S, world, p, ev) {
  if (!isBird(p) || p.av.perch) return;
  const C = K(world), X = S.sleepy, c = X.carry[p.id] ||= { n: C.carry, t: 0, s: 0 };
  if (c.n < 1) { ev.push({ type: 'sleepyNo', pid: p.id }); return; }
  c.n--; if (c.t <= 0) c.t = C.refill;
  const d = { id: X.next++, by: p.id }, b = bottleFrom(p.av); for (const k in b) d[k] = +b[k].toFixed(3);
  d.h = +Math.max(0, d.y - world.hgt(d.x, d.z)).toFixed(2);
  X.drops.push(d);
  ev.push({ type: 'sleepyDrop', id: d.id, pid: p.id, x: d.x, y: d.y, z: d.z });
}

// a bottle bursts at (x, z), having fallen h: everyone in the splash dozes off
export function sleepySplash(S, world, x, z, by, ev, id = 0, h = 0, api = null) {
  const C = K(world), c = S.sleepy?.carry[by], R = splashRadius(C, h, c?.s || 0); let n = 0, any = false, eye = null, ed = C.bullseye.r;
  for (const s of S.spirits) {
    if (s.decor || s.state === 'content' || s.state === 'leave' || Math.abs(s.x - x) > R || Math.abs(s.z - z) > R) continue;
    const d = Math.hypot(s.x - x, s.z - z); if (d > R) continue;
    if (d < ed && !flying(s)) { ed = d; eye = s; }
    if (!canSleep(s)) continue;
    s.sleep = +(C.sleep * (C.sleepK?.[s.kind] ?? 1)).toFixed(2); s.vx = 0; s.vz = 0; n++;
  }
  for (const P of S.brambles || []) for (const sh of P.shadows) {
    if (shadowAwake(sh) && sh.st !== 'stun' && Math.hypot(sh.x - x, sh.z - z) < R) { stunShadow(S, world, sh.id, by, ev); any = true; }
  }
  for (const b of S.bosses?.list || []) if (Math.hypot(b.x - x, b.z - z) < R + 2) { b.stun = Math.max(b.stun || 0, C.boss); any = true; }
  for (const t of S.towers || []) if (Math.hypot(t.x - x, t.z - z) < R && soakTower(S, world, t, ev, by)) any = true;
  if (c) {
    c.s = n || eye ? Math.min(C.streak.max, (c.s || 0) + 1) : any ? c.s || 0 : 0;   // (mending a tower keeps a streak without adding to it)
    if (eye) c.n = Math.min(C.carry, c.n + 1);
  }
  ev.push({ type: 'sleepySplash', id, by, x: +x.toFixed(2), y: +world.hgt(x, z).toFixed(2), z: +z.toFixed(2), r: +R.toFixed(2), n, eye: eye ? eye.id : null, streak: c?.s || 0 });
  if (eye && api) for (let k = 0; k < C.bullseye.hits && eye.state !== 'content'; k++) api.whiteHit(S, world, eye, by, ev);
  return n;
}

export function stepSleepy(S, world, dt, ev, api) {
  const X = S.sleepy; if (!X) return;
  const C = K(world);
  // brew the next bottle, one at a time (Spark, and sitting on the perch, make it quicker)
  for (const [pid, c] of Object.entries(X.carry)) {
    if (c.n >= C.carry) { c.t = 0; continue; }
    c.t -= dt * (1 + statBonus(S, world, pid, 'spark')) * (S.players[pid]?.av?.perch ? C.perch : 1);
    if (c.t <= 0) { c.n++; c.t = c.n < C.carry ? C.refill : 0; }
  }
  // bottles falling
  for (let i = X.drops.length - 1; i >= 0; i--) {
    const d = X.drops[i]; fall(C, d, dt);
    if (d.y <= world.hgt(d.x, d.z)) { X.drops.splice(i, 1); sleepySplash(S, world, d.x, d.z, d.by, ev, d.id, d.h, api); }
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
  id: 'sleepy', version: 2, order: 32, live: true,
  init: () => ({ drops: [], next: 1, carry: {} }),
  step: (S, world, dt, ev, api) => stepSleepy(S, world, dt, ev, api),
  commands: { sleepyDrop: { doc: '{}: the Bird lets a bottle of soothing white brew fall', run: (S, world, p, c, ev) => sleepyDrop(S, world, p, ev) } },
};
