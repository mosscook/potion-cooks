// Vine climbing (Moss, 2026-12-17): the high places only the Beast can scramble up (sim/perches.js beastOnly) each have a
// patch of vines down one side, and the Waiter climbs them in its own way: walk or jump into the vines pushing toward
// the wall and it grabs on; the move stick toward the wall climbs, away climbs down, sideways shimmies along the patch.
// Near the top it pulls itself over the lip (the same scripted climb as the Beast's scramble, av.climb); Jump kicks off
// the wall, with its air jump still to come. Numbers in content/climb.js (balance.climb).
//
//   world.perches[i].vine   { a, half }: the patch's middle as an angle round the perch (heading from the perch's
//                           middle out to the wall, like sim/perches.js) and its half-width in radians. Set by addVines
//                           (static, the same on every machine). The patch faces the lower perch next to it (the
//                           natural way up a climb), else the cafe path.
//   waiter.cling            { i (perch), a (angle round it), y0 (height it grabbed at), jh (jump held), ph (hand-over-hand
//                           phase, for the animation), v (climbing speed, + up), s (sideways speed) } while on the vines
//   waiter.regrab           seconds before the vines catch it again after it lets go (absent when 0)
//
// climbBefore() runs before the Waiter's own step (src/sim/waiter.js) in sim.js: it grabs, climbs, kicks off or pulls
// over the lip. While the Waiter clings, its own step runs with the sticks and weapons let go (so the lock-on, arrows
// already in flight and the brew tank carry on), then after() pins the body back on the wall.
// Events: grab | mantle (the pull over the lip; 'climbed' follows when it stands on the top) | jump { kick: true } |
//   letGo (climbed down to the ground)
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp, angDiff } from './math.js';

// put a vine patch on every Beast-only perch. C = balance.climb
export function addVines(perches, C) {
  if (!C) return perches;
  for (const o of perches) {
    if (!o.beastOnly) continue;
    // the lower perch it touches that stands highest (the step before it on a climb), else face the path (toward x = 0)
    let low = null;
    for (const q of perches) if (q !== o && q.top < o.top && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + 0.5 && (!low || q.top > low.top)) low = q;
    const a = low ? Math.atan2(low.x - o.x, low.z - o.z) : Math.atan2(-o.x, 0.0001) + 0.75;   // beside the claw scratches
    o.vine = { a: +a.toFixed(4), half: +Math.min(C.maxHalf, C.width / 2 / o.r).toFixed(4) };
  }
  return perches;
}

// the inputs a clinging Waiter's own step runs with: sticks and weapons let go, the lock-on kept
const LET_GO = { x: 0, z: 0, jump: false, roll: false, attack: false, bow: false, bomb: false, bombTap: false, shotTap: false, bombYaw: null, bombDist: null };
const BUSY = new Set(['land', 'jump', 'gait', 'roll', 'swing', 'mode', 'lift', 'lob', 'empty']);

// the vine patch the Waiter w is pushing into (stick wish inp.x, inp.z), as the index of its perch, or -1
export function vineAt(world, w, inp, C, PC) {
  const perches = world.perches || [];
  for (let i = 0; i < perches.length; i++) {
    const o = perches[i], v = o.vine; if (!v) continue;
    if (w.y >= o.top - PC.stepUp || w.y < o.base - 1) continue;   // up on the top already, or far below
    const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz);
    if (d > o.r + PC.pad + C.touch || d < 1e-6) continue;
    if (Math.abs(angDiff(v.a, Math.atan2(dx, dz))) > v.half) continue;
    if (-(inp.x * dx + inp.z * dz) / d < C.push) continue;   // pushing in toward the wall
    return i;
  }
  return -1;
}

// one step before the Waiter's own: returns null when the vines play no part this step, else { inp, after(evs) }:
// the input to step it with and a function that finishes the step (pins it to the wall, adds the climb's events)
export function climbBefore(world, w, cfg, inp, dt) {
  const C = world.content.balance.climb, PC = world.content.balance.perch;
  if (!C || !PC || !world.perches?.length) return null;
  if (w.regrab) { w.regrab = Math.max(0, w.regrab - dt); if (!w.regrab) delete w.regrab; }
  const ev = [];
  let c = w.cling;
  if (!c) {
    if (w.climb || w.regrab || w.mode !== 'mace' || (w.bomb && w.bomb.phase !== 'none') || w.roll > 0 || (w.swing && w.swing.n >= 0) || w.swim === 'paddle' || w.swim === 'crawl') return null;
    const i = vineAt(world, w, inp, C, PC); if (i < 0) return null;
    const o = world.perches[i];
    c = w.cling = { i, a: +Math.atan2(w.x - o.x, w.z - o.z).toFixed(4), y0: +w.y.toFixed(3), jh: !!inp.jump, ph: 0, v: 0, s: 0 };
    w.airJumps = 0; w.airDashes = 0;
    ev.push({ type: 'grab', i });
  }
  const o = world.perches[c.i], R = o.r + PC.pad;
  // the stick, round the wall: toward it climbs, away climbs down, along it shimmies
  const ix = -Math.sin(c.a), iz = -Math.cos(c.a), tx = Math.cos(c.a), tz = -Math.sin(c.a);
  // (a mostly sideways push only shimmies, a mostly upward one only climbs: the stick need not be dead straight)
  const u0 = (+inp.x || 0) * ix + (+inp.z || 0) * iz, t0 = (+inp.x || 0) * tx + (+inp.z || 0) * tz;
  const u = Math.abs(u0) < Math.max(0.15, Math.abs(t0) * 0.5) ? 0 : u0, t = Math.abs(t0) < Math.max(0.15, Math.abs(u0) * 0.5) ? 0 : t0;
  const jumpP = !!inp.jump && !c.jh; c.jh = !!inp.jump;
  if (jumpP) {   // kick off the wall, out and up; the air jump is still to come
    delete w.cling; w.regrab = C.regrab;
    const out = C.kickOut;
    w.heading = Math.atan2(-ix, -iz); w.vx = -ix * out; w.vz = -iz * out; w.speed = out; w.vy = Math.sqrt(2 * cfg.gravity * C.kickUp);
    w.ground = false; w.rising = true; w.jumpBuf = 0; w.sinceGround = cfg.coyote; w.airJumps = 0; w.airDashes = 0;
    w.held.jump = true;   // this press is spent (no double jump on the same press)
    ev.push({ type: 'jump', n: 0, power: 0, kick: true });
    return { inp, after: evs => [...evs, ...ev] };
  }
  const y0 = w.y;
  let y = w.y + u * C.speed * dt;
  const a = clamp(c.a + t * C.shimmy / R * dt, o.vine.a - o.vine.half, o.vine.a + o.vine.half);
  const x = o.x + Math.sin(a) * R, z = o.z + Math.cos(a) * R;
  const floor = world.surfaceAt ? world.surfaceAt(x, z, y) : world.hgt(x, z);
  if (y <= floor + 1e-3 && u < 0) {   // climbed down to the ground (or the lower perch): let go and stand there
    delete w.cling; w.regrab = C.regrab;
    Object.assign(w, { x, z, y: floor, vx: 0, vy: 0, vz: 0, speed: 0, ground: true, rising: false, sinceGround: 0 });
    ev.push({ type: 'letGo' });
    return { inp, after: evs => [...evs, ...ev] };
  }
  y = Math.max(y, floor);
  c.ph = +((c.ph + (Math.abs(y - y0) + Math.abs(a - c.a) * R) / (2 * C.reach)) % 1).toFixed(4);
  c.v = +((y - y0) / dt).toFixed(3); c.s = +((a - c.a) * R / dt).toFixed(3); c.a = +a.toFixed(4);
  const pin = { x, y, z, heading: Math.atan2(ix, iz) };
  if (y >= o.top - C.lip) {   // the lip is in reach: pull over it onto the top
    const into = Math.min(0.5, o.r * 0.6);
    delete w.cling;
    w.climb = { t: 0, d: C.mantle, x0: x, y0: y, z0: z, x1: o.x + Math.sin(a) * (o.r - into), y1: o.top, z1: o.z + Math.cos(a) * (o.r - into) };
    ev.push({ type: 'mantle', i: c.i });
  }
  // the Waiter's own step runs with everything let go; then it is put back on the wall
  w.jumpBuf = 0; w.sinceGround = 1;
  return {
    inp: { ...inp, ...LET_GO },
    after(evs) {
      Object.assign(w, pin, { vx: 0, vy: 0, vz: 0, speed: 0, yawRate: 0, accel: 0, ground: false, rising: false, jumpBuf: 0 });
      return [...evs.filter(e => !BUSY.has(e.type)), ...ev];
    },
  };
}
