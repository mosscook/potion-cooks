// The UFO (named the Overseer until Moss renamed it, 2026-12-18; its id stays 'overseer'): the tower-defense avatar.
// It has two forms that morph into each other (Moss, 2026-12-18):
//
//   glide  the travel form, a glider-bird-blimp: it flies anywhere in the air, up and down too, between a floor
//          over the ground and a ceiling (the vertical limit), faster, on the walkers' longer leash. The wish is 3D:
//          { x, y, z }, y = climb (+) or dive (-), from the view's pitch (game/overseer-out.js).
//   tower  the action form, a cloud UFO: it floats at a fixed altitude over the ground and glides in 2D, slow to
//          start and slow to stop, like a balloon on the breeze (what the Overseer always did). Only this form drops,
//          pours and salvages towers (sim/towers.js), each at the ground point straight under it.
//
// o.form is the form it is in or morphing into; o.morph runs 0 (glide) .. 1 (tower) over cfg.morph seconds and
// blends the two flights, so the change is smooth both in the air and on screen. It steps out of the hatch as a UFO.
// It never jumps or attacks.
//
//   const o = newOverseer({ x, y, z, heading });   stepOverseer(o, AVATARS.overseer, { x, y, z }, dt, groundAt)
//   setOverseerForm(o, 'glide' | 'tower')           the 'ufoForm' command (sim/ufo.js)
// Fields the views read: x, y, z, vx, vy, vz, heading, speed, yawRate, accel (shared with the other avatars), ground,
// form, morph.
import { clamp, angDiff } from './math.js';

export const UFO_FORMS = ['glide', 'tower'];

export function newOverseer({ x = 0, y = 0, z = 0, heading = 0 } = {}) {
  return { kind: 'overseer', x, y, z, vx: 0, vy: 0, vz: 0, heading, speed: 0, yawRate: 0, accel: 0, ground: false, t: 0, form: 'tower', morph: 1 };
}
// a state from before the forms (an old save or a peer on an older build) is a UFO
export const ufoMorph = o => o.morph ?? 1;
export const isGliding = o => (o.form ?? 'tower') === 'glide';

export function setOverseerForm(o, form) {
  if (!UFO_FORMS.includes(form) || (o.form ?? 'tower') === form) return false;
  o.form = form; o.morph = ufoMorph(o); return true;
}
// how far from the cafe it may ever fly (the travel form roams as far as the walkers); the UFO keeps to cfg.leash, and
// one morphed out past that drifts back in (sim.js stepOverseerOut)
export const overseerLeash = (o, cfg) => cfg.glide?.leash ?? cfg.leash;

const lerp = (a, b, t) => a + (b - a) * t;

// inp: { x, y, z } world-space wish (x, z length 0..1; y -1..1, only heard in the travel form). groundAt(x, z) -> ground height.
export function stepOverseer(o, cfg, inp, dt, groundAt) {
  const G = cfg.glide || {}, glide = isGliding(o);
  o.morph = clamp(ufoMorph(o) + (glide ? -1 : 1) * dt / (cfg.morph || 1), 0, 1);
  const m = o.morph, g = 1 - m;   // m: how much UFO, g: how much glider
  const maxSpeed = cfg.maxSpeed * lerp(G.speed ?? 1, 1, m), accel = cfg.accel * lerp(G.accel ?? 1, 1, m), drag = cfg.drag * lerp(G.drag ?? 1, 1, m), turn = cfg.turn * lerp(G.turn ?? 1, 1, m);
  let wx = +inp.x || 0, wz = +inp.z || 0; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  // glide: ease toward the wished velocity (slow to start), and drift to a stop when let go (slower still)
  const k = 1 - Math.exp(-(l > 0.05 ? accel : drag) * dt);
  const ovx = o.vx, ovz = o.vz;
  o.vx += (wx * maxSpeed - o.vx) * k; o.vz += (wz * maxSpeed - o.vz) * k;
  o.x += o.vx * dt; o.z += o.vz * dt;
  o.speed = Math.hypot(o.vx, o.vz);
  o.accel = dt > 0 ? (Math.hypot(o.vx, o.vz) - Math.hypot(ovx, ovz)) / dt : 0;
  // face where it drifts (it swings into the turn: yawRate)
  const oh = o.heading;
  if (o.speed > 0.3) o.heading += clamp(angDiff(o.heading, Math.atan2(o.vx, o.vz)), -turn * dt, turn * dt);
  o.yawRate = dt > 0 ? angDiff(oh, o.heading) / dt : 0;
  o.t = (o.t || 0) + dt;
  // height: the glider climbs and dives where it is steered, between its floor and its ceiling over the ground;
  // the UFO settles to its altitude with a slow breathing bob. Mid-morph, a blend of the two.
  const gy = groundAt(o.x, o.z), oy = o.y;
  if (g > 0) {
    const wy = clamp(+inp.y || 0, -1, 1), climb = (G.climb ?? 4) * g;
    const want = wy * climb, kv = 1 - Math.exp(-(Math.abs(wy) > 0.05 ? accel * 1.6 : drag * 2) * dt);
    o.vy = (o.vy || 0) + (want - (o.vy || 0)) * kv;
    o.y += o.vy * dt;
  }
  if (m > 0) {
    const want = gy + cfg.altitude + Math.sin(o.t * 1.3) * cfg.bob;
    o.y += (want - o.y) * (1 - Math.exp(-cfg.rise * m * dt));
  }
  const lo = gy + lerp(G.floor ?? 0, 0, m), hi = gy + (G.ceiling ?? cfg.altitude * 3);
  if (o.y < lo) o.y = lo; if (o.y > hi) o.y = hi;
  o.vy = dt > 0 ? (o.y - oy) / dt : 0;
  return o;
}

// ---------------------------------------------------------------- the feature (sim/features.js): the morph button
export const feature = {
  id: 'ufo', order: 63,
  commands: {
    ufoForm: { doc: "form: 'glide' | 'tower' (left out: the other one): the UFO morphs into its travel glider or back into the tower UFO", run(S, world, p, c, ev) {
      const av = p.av; if (p.mode !== 'exit' || av?.kind !== 'overseer') return;
      const form = c.form ?? (isGliding(av) ? 'tower' : 'glide');
      if (setOverseerForm(av, form)) ev.push({ type: 'ufoForm', form, pid: p.id });
    } },
  },
};
