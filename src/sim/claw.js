// The Bird's claw (Moss, 2026-12-23: "Claw lowering to retrieve towers and disarm traps and pick up/put down other
// players to help transport them (high level upgrade)"). A press lowers it on its cable to the nearest thing under the
// Bird that it can work on, and reels it back up:
//
//   tower   one of your own towers: it comes back as a seed, ready to drop again (sim/towers.js pickUp)
//   trap    a spotted boobytrap that isn't laid for the Bird: it grips it for a moment and pulls it up (sim/traps.js)
//   player  someone out on foot, once you have the Carry upgrade (content/levels.js): they ride along in the claws.
//           Another press sets them down; they can hop off themselves with Jump.
//
//   av.claw = { what, id, t, T, grip, st: 'down' | 'grip' | 'up' }   while the claw is out: what it is after, seconds
//             into this part, seconds to lower it (longer from higher up). what 'put': setting down whom it carries
//   av.carry = pid      on the Bird: who is in its claws
//   av.lift  = { by, j } on that player's avatar: whose claws, and j: Jump was still held when they were picked up
//
// Command: claw {}. Events: clawOut { pid, what }, clawNo { pid } (nothing under it), lifted { pid, who }, setDown { pid, who }.
// Pure: plain data in, plain data out, no three.js or DOM.
import { angDiff, clamp } from './math.js';
import { isBird, birds } from './bird.js';
import { rankOf } from './levels.js';
import { pickUp } from './towers.js';
import { trapsOf, trapLive, trapCatches, trapCenter, clearTrap } from './traps.js';

const K = world => world.content.balance.claw;
export const canCarry = (S, pid) => rankOf(S, pid, 'carry') > 0;

// what p's claw would go for right now: { what, id, x, y, z }, or null (the client shows the button for it)
export function clawTarget(S, world, p) {
  if (!isBird(p)) return null;
  const av = p.av, C = K(world);
  if (av.perch || av.trap || av.claw || av.daze) return null;
  if (av.carry) return { what: 'put', id: av.carry, x: av.x, y: world.hgt(av.x, av.z), z: av.z };
  let best = null, bd = C.reach;
  const near = (what, id, x, y, z, pad = 0) => { const d = Math.hypot(x - av.x, z - av.z) - pad; if (d < bd && y < av.y + 1.5) { bd = d; best = { what, id, x, y, z }; } };
  for (const t of S.towers || []) if (t.by === p.id && !(t.fall > 0)) near('tower', t.id, t.x, t.y, t.z, 0.4);   // (a tower first, when two are as near)
  trapsOf(world).forEach((c, k) => { if (trapLive(S, k) && S.traps[k].s && trapCatches(world, k) !== 'overseer') near('trap', k, c.x, c.y, c.z); });
  if (canCarry(S, p.id)) for (const q of Object.values(S.players)) if (q !== p && liftable(q)) near('player', q.id, q.av.x, q.av.y, q.av.z);
  return best;
}
const liftable = q => q.mode === 'exit' && q.av && q.av.kind !== 'overseer' && !q.av.lift && !q.av.trap && !q.av.climb && !q.av.ride && !q.av.pounce;

export function clawCommand(S, world, p, ev) {
  if (!isBird(p) || p.av.claw) return;
  const t = clawTarget(S, world, p); if (!t) { ev.push({ type: 'clawNo', pid: p.id }); return; }
  const C = K(world);
  p.av.claw = { what: t.what, id: t.id, st: 'down', t: 0, T: +clamp(C.lower[0] + (p.av.y - t.y) * C.perUnit, ...C.lower).toFixed(3) };
  ev.push({ type: 'clawOut', pid: p.id, what: t.what });
}

const find = (S, world, c) => c.what === 'tower' ? S.towers.find(t => t.id === c.id) : c.what === 'trap' ? (trapLive(S, c.id) ? trapsOf(world)[c.id] : null) : S.players[c.id]?.av;

export function stepClaw(S, world, dt, ev, api) {
  const C = K(world);
  for (const p of birds(S)) {
    const av = p.av, c = av.claw;
    if (av.carry && S.players[av.carry]?.av?.lift?.by !== p.id) delete av.carry;   // hopped off, went in or left the game
    if (!c) continue;
    if (av.daze || av.trap) { if (c.what === 'trap' && S.traps?.[c.id]) S.traps[c.id].w = 0; delete av.claw; continue; }   // knocked about: it lets go
    c.t += dt;
    if (c.st === 'up') { if (c.t >= c.T * 0.8) delete av.claw; continue; }
    const at = find(S, world, c), far = !at || (c.what !== 'put' && Math.hypot(at.x - av.x, at.z - av.z) > C.reach + C.slack);
    if (far) { if (c.what === 'trap' && trapLive(S, c.id)) S.traps[c.id].w = 0; c.st = 'up'; c.t = 0; continue; }   // it moved off, or the Bird did
    if (c.st === 'down') {
      if (c.t < c.T) continue;
      if (c.what === 'trap') { c.st = 'grip'; c.t = 0; continue; }
      if (c.what === 'tower') pickUp(S, world, at, ev, p.id);
      else if (c.what === 'player') {
        const q = S.players[c.id];
        if (liftable(q) && canCarry(S, p.id)) { av.carry = q.id; q.av.lift = { by: p.id, j: 1 }; q.avTaps = []; ev.push({ type: 'lifted', pid: p.id, who: q.id }); }
      } else if (av.carry) setDown(S, world, p, ev);
      c.st = 'up'; c.t = 0; continue;
    }
    // gripping a trap, winding it up
    const st = S.traps[c.id]; st.w = Math.min(1, c.t / C.grip);
    if (c.t >= C.grip) { clearTrap(S, world, c.id, p, ev, api); c.st = 'up'; c.t = 0; }
  }
}
function setDown(S, world, p, ev) {
  const q = S.players[p.av.carry]; delete p.av.carry; if (!q?.av?.lift) return;
  delete q.av.lift; q.av.y = world.hgt(q.av.x, q.av.z); q.av.vx = q.av.vz = q.av.vy = 0;
  ev.push({ type: 'setDown', pid: p.id, who: q.id });
}
// how far under the Bird the claw's tip is (its feet's height counted as 0): 0 tucked away; at the ground, or whatever it reaches for
export function clawDrop(av, groundY, rest = 0) {
  const c = av.claw, full = Math.max(rest, av.y - groundY); if (!c) return rest;
  const k = c.st === 'down' ? c.t / c.T : c.st === 'grip' ? 1 : 1 - c.t / (c.T * 0.8);
  return rest + (full - rest) * clamp(k, 0, 1) ** 0.8;
}
// where someone in this Bird's claws hangs
export function carryPoint(world, av, C, out = {}) {
  out.x = av.x; out.z = av.z;
  out.y = av.claw?.what === 'put' && av.claw.st === 'down' ? av.y - clawDrop(av, world.hgt(av.x, av.z), C.hang) : av.y - C.hang;
  return out;
}

// p rides in the Bird's claws this tick (sim.js stepOutside, in place of its own running; also when predicting)
export function rideClaws(S, world, p, ev, predict = false) {
  const av = p.av, L = av.lift, b = S.players[L.by], taps = (p.avTaps || []).splice(0);
  if (!isBird(b) || (b.av.carry !== p.id && !predict)) { delete av.lift; return; }
  const h = p.avIn || {}, jump = !!h.jump, hop = (jump && !L.j) || taps.some(t => t.act === 'jump');
  if (!jump) L.j = 0;
  if (hop) {   // off it goes, with a little jump
    delete av.lift; av.ground = false; av.rising = false; av.vy = 4; av.vx = b.av.vx * 0.5; av.vz = b.av.vz * 0.5;
    if (!predict) { delete b.av.carry; ev.push({ type: 'setDown', pid: b.id, who: p.id, hop: true }); }
    return;
  }
  carryPoint(world, b.av, K(world), av);
  av.heading += angDiff(av.heading, b.av.heading) * 0.12;
  Object.assign(av, { vx: b.av.vx, vy: 0, vz: b.av.vz, speed: 0, yawRate: 0, accel: 0, ground: false });
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'claw', order: 64, live: true,
  step: (S, world, dt, ev, api) => stepClaw(S, world, dt, ev, api),
  commands: { claw: { doc: '{}: the Bird lowers its claw to the nearest thing under it: its own tower (back to a seed), a spotted trap (pulled up), a player on foot (with the Carry upgrade), or sets down whom it carries',
    run: (S, world, p, c, ev) => clawCommand(S, world, p, ev) } },
  leftOutside(S, world, p) {   // back in: whoever it carried is let go of (rideClaws sees to them), and off the claws yourself
    if (p.av?.carry) { const q = S.players[p.av.carry]; if (q?.av) delete q.av.lift; }
    if (p.av?.lift) { const b = S.players[p.av.lift.by]; if (b?.av) delete b.av.carry; }
  },
};
