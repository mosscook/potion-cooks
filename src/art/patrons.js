// Patron types (content/patrons.js): the base ink spirit (art/ink.js) adapted to each one's nature. Every patron is
// one or more ink spirits (legless, mounted) plus a rig of stick lines that walks, hops, floats or flies them about.
// The augmented ones wear a line-frame suit, like the player's Beast avatar: a pillbug shell, a moth mount, a stump.
// No eyes anywhere (the orb is the mind eye) and no feet on any leg (Moss, 2026-12-15).
//
//   const p = makePatron('hopper', { seed });  scene.add(p.root);
//   each frame: p.drive(vx, vz)   (wanted velocity in root space, spirit units a second; 0, 0 to stand)
//               p.tick(t, dt, camera)
//   p.act('move') does the kind's signature move (drift up, pounce, stand tall, rear up, curl and roll, dive, stomp);
//   p.setMood('crave' | 'content' | 'feral') recolours and calms or riles the flame.
// In the game the sim moves patrons: each frame p.place(x, z, vx, vz, { face, hop, curl, alt }) puts it where the
// sim says (root-space units) and the rig only animates (gait from the velocity, hop / curl / flight from the extras).
// The root stays put; the patron walks about inside it (p.pos, p.heading). Lines are drawn in two buffers: one that
// rides the body (frames, tucked legs) and one in root space (planted legs, shadows, shock rings).
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { DRINKS, WHITE, FERAL } from '../content/drinks.js';
import { PATRONS } from '../content/patrons.js';
import { LOOKS } from '../content/looks.js';
import { PAPER, paperMat } from './paper.js';
import { ClayBuf } from './claymesh.js';

export const DRINK_COLORS = { ...Object.fromEntries(DRINKS.map(d => [d.id, d.color])), white: WHITE.color };
// the favourite: the first drink with the highest taste weight; it sets the outline colour
export const favouriteOf = def => Object.entries(def.tastes).reduce((a, b) => (b[1] > a[1] ? b : a))[0];

// each kind's ink shape over INK_DEFAULTS (Moss's saved defaults), and its frame colour for the augmented ones
export const PATRON_LOOKS = {
  drifter:  { ink: { height: 1, width: 0.8, taper: 1.5, lean: 0.15, hook: 0.75, licks: 0, goo: 0.06, blobs: 0.8, blobSize: 0.8, blobRise: 2.4 } },
  hopper:   { ink: { height: 0.25, width: 1.15, licks: 6, lickSize: 0.6, lickLow: 0.6, around: 1, flicker: 2.5, blobs: 1.3, blobSize: 1 } },
  strider:  { ink: { height: 0.6, width: 0.72, taper: 1.6, hook: 0.35, licks: 2, lickSize: 0.4, blobs: 0.4, blobSize: 0.8 } },
  inchling: { ink: { height: 0.18, width: 0.8, licks: 2, lickSize: 0.45, blobs: 0.25, blobSize: 0.7 } },
  pillbug:  { ink: { height: 0.4, width: 0.9, lean: 0.4, hook: 0.8, licks: 2, lickSize: 0.45, blobs: 0.6 }, frame: 0x9fb3c8 },
  duskwing: { ink: { height: 0.5, width: 0.85, lean: -0.5, hook: -0.5, licks: 3, lickSize: 0.45, blobs: 0.6 }, frame: 0xe8d8b0 },
  hollow:   { ink: { height: 1.1, width: 1.1, licks: 5, lickSize: 0.6, around: 1, blobs: 2, blobSize: 1.2 }, frame: 0xb08a5a, moss: 0x8be36b },
  thornback: { ink: { height: 0.55, width: 1, licks: 5, lickSize: 0.55, around: 1, blobs: 0.8 }, frame: 0x7a6a44, thorn: 0xff5a8a, warm: 0xffd98a },
  matriarch: { ink: { height: 0.5, width: 0.85, lean: -0.5, hook: -0.5, licks: 3, lickSize: 0.45, blobs: 0.6 }, frame: 0xf0e2bc, lantern: 0xffc45a, size: 2.4 },
};
// the signature move's button label in the viewer
export const PATRON_MOVES = { drifter: 'Drift up', hopper: 'Pounce', strider: 'Stand tall', inchling: 'Rear up', pillbug: 'Curl and roll', duskwing: 'Dive', hollow: 'Stomp', thornback: 'Rear up', matriarch: 'Dive' };

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function seeded(seed) { let s = Math.floor(Math.abs(seed) * 7919 + 13) % 233280 || 1; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

// growable coloured line segments
class Lines {
  constructor(n = 512) { this.g = new THREE.BufferGeometry(); this.obj = new THREE.LineSegments(this.g, new THREE.LineBasicMaterial({ vertexColors: true })); this.obj.frustumCulled = false; this.cap = 0; this.n = 0; this.grow(n); }
  grow(v) { const cap = Math.max(v, this.cap * 2), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3); if (this.P) { P.set(this.P.subarray(0, this.n * 3)); C.set(this.C.subarray(0, this.n * 3)); }
    this.P = P; this.C = C; this.cap = cap; this.g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage)); }
  begin() { this.n = 0; }
  v(x, y, z, c, k = 1) { if (this.n >= this.cap) this.grow(this.n + 1); const i = this.n * 3; this.P[i] = x; this.P[i + 1] = y; this.P[i + 2] = z; this.C[i] = c.r * k; this.C[i + 1] = c.g * k; this.C[i + 2] = c.b * k; this.n++; }
  seg(a, b, c, k = 1, kb = k) { this.v(a.x, a.y, a.z, c, k); this.v(b.x, b.y, b.z, c, kb); }
  // pts: Vector3 list
  poly(pts, c, closed = false, k = 1) { const n = pts.length; for (let i = 0; i < (closed ? n : n - 1); i++) this.seg(pts[i], pts[(i + 1) % n], c, k); }
  end() { this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; this.g.setDrawRange(0, this.n); }
}

// Paper look: the same drawing calls make solid paper instead of lines. A line becomes a thin three-sided stick (stick
// legs stay sticks); the rigs add real surfaces where a suit has them (shell plates, wings, a stump) with the calls
// below. One mesh per buffer, as before.
const _sc = new THREE.Color();
class Solid {
  constructor() { this.buf = new ClayBuf(768); this.obj = this.buf.mesh; this.solid = true; this.r = 0.016; this.pv = null; }
  begin() { this.buf.begin(); this.pv = null; }
  end() { this.buf.end(); }
  col(c, k = 1, glow = 0) { this.buf.flat(_sc.copy(c).multiplyScalar(k), glow); return this; }
  v(x, y, z, c, k = 1) { const p = this.pv; if (!p) { this.pv = [x, y, z]; return; } this.pv = null; this.col(c, k); this.buf.stick(p, [x, y, z], this.r * (0.6 + 0.4 * Math.min(1, k))); }
  seg(a, b, c, k = 1, kb = k) { this.col(c, (k + kb) / 2); this.buf.stick([a.x, a.y, a.z], [b.x, b.y, b.z], this.r * (0.6 + 0.4 * Math.min(1, k)), this.r * (0.6 + 0.4 * Math.min(1, kb))); }
  poly(pts, c, closed = false, k = 1) { const n = pts.length; for (let i = 0; i < (closed ? n : n - 1); i++) this.seg(pts[i], pts[(i + 1) % n], c, k); }
  // ---- surfaces (Vector3 lists)
  // a tapering pipe through points: radius number, [r0, r1] or s => r
  tube(pts, radius, c, k = 1, sides = 4, glow = 0) { this.col(c, k, glow); this.buf.tube(pts.map(p => [p.x, p.y, p.z]), radius, sides, 'point'); }
  // a flat polygon (a wing, a lid): a fan from its first point
  fan(pts, c, k = 1, glow = 0) { this.col(c, k, glow); const b = this.buf, a = pts[0]; for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; b.v(a.x, a.y, a.z); b.v(p.x, p.y, p.z); b.v(q.x, q.y, q.z); } }
  // a band of facets between two rows of points (rows the same length); closed: the rows are rings
  band(A, B, c, k = 1, closed = false, glow = 0) { this.col(c, k, glow); const b = this.buf, n = A.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a0 = A[i], a1 = A[(i + 1) % n], b0 = B[i], b1 = B[(i + 1) % n]; b.v(a0.x, a0.y, a0.z); b.v(a1.x, a1.y, a1.z); b.v(b0.x, b0.y, b0.z); b.v(a1.x, a1.y, a1.z); b.v(b1.x, b1.y, b1.z); b.v(b0.x, b0.y, b0.z); } }
  // a cone from a ring of points to one point (a tail, a cap)
  cone(R, tip, c, k = 1, glow = 0) { this.col(c, k, glow); const b = this.buf, n = R.length; for (let i = 0; i < n; i++) { const p = R[i], q = R[(i + 1) % n]; b.v(p.x, p.y, p.z); b.v(q.x, q.y, q.z); b.v(tip.x, tip.y, tip.z); } }
  // a cut-paper shadow on the ground
  disc(x, z, r, c, k = 1, y = 0.02, n = 9) { this.col(c, k); const b = this.buf; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; b.v(x, y, z); b.v(x + Math.cos(a0) * r, y, z + Math.sin(a0) * r); b.v(x + Math.cos(a1) * r, y, z + Math.sin(a1) * r); } }
}

// two-bone leg: knee between hip H and end F with bone lengths a, b, bent toward pole
const _d = new V3(), _pp = new V3();
function ik(H, F, a, b, pole, out) {
  _d.subVectors(F, H); const L = _d.length(); if (L < 1e-5) return out.copy(H);
  _d.divideScalar(L); const Lc = Math.min(L, a + b - 1e-4), x = (a * a - b * b + Lc * Lc) / (2 * Lc), y = Math.sqrt(Math.max(0, a * a - x * x));
  _pp.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_pp.lengthSq() < 1e-8) _pp.set(0, 1, 0); _pp.normalize();
  return out.copy(H).addScaledVector(_d, x).addScaledVector(_pp, y);
}

// planted feet that step in two alternating groups (tripods, diagonal pairs) when they fall behind their targets
class Feet {
  constructor(groups) { this.L = groups.map(g => ({ p: new V3(), from: new V3(), to: new V3(), s: 1, g, init: false })); this.last = 1; this.T = new V3(); }
  // target(i, out) writes leg i's resting spot in root space; returns true on the frame a group lands
  update(dt, target, { stride, dur, lift }) {
    const L = this.L, T = this.T; let landed = false;
    for (const l of L) {
      if (!l.init) { target(L.indexOf(l), l.p); l.init = true; }
      if (l.s < 1) { l.s = Math.min(1, l.s + dt / dur); l.p.lerpVectors(l.from, l.to, ease(l.s)); l.p.y = l.to.y + Math.sin(Math.PI * l.s) * lift; if (l.s >= 1) landed = true; }
    }
    if (L.some(l => l.s < 1)) return landed;
    for (const g of [1 - this.last, this.last]) {
      let need = false; L.forEach((l, i) => { if (l.g !== g) return; target(i, T); if (Math.hypot(T.x - l.p.x, T.z - l.p.z) > stride) need = true; });
      if (!need) continue;
      L.forEach((l, i) => { if (l.g !== g) return; target(i, l.to); l.from.copy(l.p); l.s = 0; });
      this.last = g; break;
    }
    return landed;
  }
}
// a ground ring (shadows, shock waves) in root space
function ring(lines, x, z, r, c, k = 1, n = 12, y = 0.006) {
  if (lines.solid && c === SHADOW) { lines.disc(x, z, r, PAPER_SHADOW, 1); return; }
  for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; lines.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, c, k); lines.v(x + Math.cos(b) * r, y, z + Math.sin(b) * r, c, k); }
}
const SHADOW = new THREE.Color(0x2a3a44), PAPER_SHADOW = new THREE.Color(0x1a3a4a);

// ---------------------------------------------------------------- the rigs, one per kind
const RIGS = {
  // Drifter: floats on its own smoke, no legs; three curls trail beneath and stream back when it moves
  drifter(c) {
    const { S, body, bl, rl } = c, sp = c.mk({}, 1); let act = 0;
    return {
      act() { if (!act) act = 1; },
      tick(t, dt) {
        c.steer(dt, 2.5, 2.5); const k = Math.min(1.5, S.speed / Math.max(0.1, c.def.move.speed));
        let rise = 0, spin = 0; if (act > 0) { act = Math.max(0, act - dt / 2.6); const p = 1 - act; rise = Math.sin(Math.PI * p) * 1.1; spin = ease(p) * TAU; if (p > 0.25 && p < 0.27) sp.e.act('flare'); }
        const hover = 0.42 + 0.07 * Math.sin(t * 1.7 + S.seed) + rise;
        body.position.set(S.pos.x, 0, S.pos.z); body.rotation.set(Math.min(0.35, k * 0.25), S.heading + spin, clamp(-S.turn * 0.1, -0.3, 0.3));
        sp.g.position.y = hover;
        const col = sp.e.body.pal.outer, P = [];
        // three smoke curls from under the belly: they spread, wave and stream back with speed
        for (let i = 0; i < 3; i++) { P.length = 0; const sd = i - 1;
          for (let j = 0; j <= 8; j++) { const s = j / 8, wv = Math.sin(t * 2.6 - j * 0.9 + i * 2.1);
            P.push(new V3(sd * (0.06 + 0.16 * s) + 0.09 * s * wv, hover + 0.1 - s * (hover - 0.05) * (1 - k * 0.45), -s * (0.12 + k * 0.75) + 0.06 * s * Math.cos(t * 1.9 + j * 0.7 + i))); }
          if (bl.solid) bl.tube(P, s => 0.05 * (1 - s) + 0.008, col, 0.95, 4, 0.2);   // paper: curls of smoke, thick at the belly and thinning away
          else for (let j = 0; j < 8; j++) bl.seg(P[j], P[j + 1], col, 1 - j / 8 * 0.85, 1 - (j + 1) / 8 * 0.85); }
        ring(rl, S.pos.x, S.pos.z, 0.2 / (1 + hover * 0.6), SHADOW, 0.7, 10);
      },
    };
  },

  // Hopper: crouches, springs and lands; big folded cricket hind legs, two short front legs. Only moves in hops.
  hopper(c) {
    const { S, body, bl, def } = c, sp = c.mk({}, 1), rnd = seeded(S.seed + 5);
    const H = { ph: 'sit', k: 0.3, tw: 1 + rnd() * 2, big: 1, T: 0.5, at: 0, v: 0, vy: 0, g: 9, y: 0, ext: 0, cr: 0, air: 0, dir: 0, pounce: false };
    const hip = new V3(), knee = new V3(), foot = new V3(), A = new V3(), B = new V3();
    return {
      act() { if (H.ph === 'sit') { H.pounce = true; H.k = 0; } },
      tick(t, dt) {
        const wx = S.want.x, wz = S.want.y, wsp = Math.hypot(wx, wz), feral = S.mood === 'feral';
        if (wsp > 0.05) H.dir = Math.atan2(wx, wz);
        if (S.ext) {   // the sim hops it: o.hop = -1 crouching, 0..1 through the air, undefined sitting
          c.steer(dt, 3, 4); const hk = S.o.hop; H.T = 0.45; H.big = 1;
          if (hk === undefined || hk === null) { if (H.ph === 'air') H.cr = 0.8; H.ph = 'sit'; H.y = 0; }
          else if (hk < 0) { H.ph = 'crouch'; H.y = 0; }
          else { if (H.ph !== 'air') sp.e.jump(0.5); H.ph = 'air'; H.at = hk * H.T; H.y = 4 * 0.5 * hk * (1 - hk); }
        } else {
        if (H.ph === 'sit') { H.k -= dt; H.tw -= dt * (feral ? 3 : 1);
          if (H.k <= 0 && (wsp > 0.1 || H.pounce)) { H.ph = 'crouch'; H.k = H.pounce ? 0.4 : 0.2; H.big = H.pounce ? 2 : Math.min(1.3, 0.6 + wsp / def.move.speed * 0.6); }
          else if (H.tw <= 0 && S.mood !== 'content') { H.ph = 'crouch'; H.k = 0.12; H.big = 0.3; H.tw = 1.2 + rnd() * 3; } }
        if (H.ph === 'crouch') { H.k -= dt; S.heading += angDiff(S.heading, H.dir) * Math.min(1, dt * 12);
          if (H.k <= 0) { const move = H.big >= 0.5 || wsp > 0.1, hgt = 0.5 * H.big; H.T = 0.42 + 0.14 * H.big; H.g = 8 * hgt / (H.T * H.T); H.vy = 4 * hgt / H.T;
            H.v = move ? def.move.hop * H.big / H.T : 0; H.ph = 'air'; H.at = 0; H.pounce = false; sp.e.jump(0.35 + 0.3 * H.big); if (H.big > 1.5) sp.e.act('flare'); } }
        if (H.ph === 'air') { H.at += dt; H.y = Math.max(0, H.vy * H.at - 0.5 * H.g * H.at * H.at);
          S.pos.x += Math.sin(S.heading) * H.v * dt; S.pos.z += Math.cos(S.heading) * H.v * dt; S.vel.set(Math.sin(S.heading) * H.v, Math.cos(S.heading) * H.v);
          if (H.at >= H.T) { H.ph = 'sit'; H.y = 0; H.k = 0.14; H.cr = 0.8; S.vel.set(0, 0); } }
        else S.vel.set(0, 0);
        S.speed = S.vel.length();
        }
        // leg poses: crouch folds them tighter, take-off kicks the hind legs out straight, the air folds them back
        const cT = H.ph === 'crouch' ? 1 : 0; H.cr += (cT - H.cr) * Math.min(1, dt * (cT ? 16 : 7));
        const ext = H.ph === 'air' ? (H.at < 0.1 ? H.at / 0.1 : clamp(1 - (H.at - 0.1) / (H.T * 0.55))) : 0; H.ext = ext;
        H.air += ((H.ph === 'air' ? 1 : 0) - H.air) * Math.min(1, dt * 10);
        const yb = 0.4 - 0.14 * H.cr, prog = H.ph === 'air' ? H.at / H.T : 0.5;
        body.position.set(S.pos.x, H.y, S.pos.z); body.rotation.set(H.ph === 'air' ? -0.3 * ext + (prog - 0.5) * 0.5 : 0.08 * H.cr, S.heading, 0);
        sp.g.position.set(0, yb, 0);
        const col = sp.e.body.pal.outer;
        for (const sx of [1, -1]) {
          // hind: femur up and back to a high knee, shin down to the ground behind the hip
          hip.set(sx * 0.2, yb + 0.06, -0.1);
          A.set(sx * 0.3, yb + 0.36 + 0.12 * H.cr, -0.4 + 0.04 * H.cr); B.set(sx * 0.26, yb - 0.16, -0.45); knee.lerpVectors(A, B, ext);
          A.set(sx * 0.27, H.air * (yb - 0.2) * 0.5, -0.16); B.set(sx * 0.22, yb - 0.6, -0.92); foot.lerpVectors(A, B, ext);
          bl.seg(hip, knee, col); bl.seg(knee, foot, col);
          // front: short, reaching forward in the air
          hip.set(sx * 0.12, yb + 0.04, 0.15); A.set(sx * 0.19, yb * 0.55 + 0.04, 0.28); B.set(sx * 0.16, yb * 0.7, 0.36); knee.lerpVectors(A, B, H.air);
          A.set(sx * 0.16, 0, 0.36); B.set(sx * 0.14, yb * 0.45, 0.5); foot.lerpVectors(A, B, H.air);
          bl.seg(hip, knee, col); bl.seg(knee, foot, col);
        }
      },
    };
  },

  // Strider: a small flame carried high on six long legs, knees above the body, feet stepping in tripods
  strider(c) {
    const { S, body, rl } = c, sp = c.mk({}, 0.9), ANG = [0.6, -0.6, 1.57, -1.57, 2.45, -2.45], feet = new Feet([0, 1, 1, 0, 0, 1]);
    const loc = new V3(), H = new V3(), K = new V3(), pole = new V3(); let act = 0, sway = 0;
    return {
      act() { if (!act) act = 1; },
      tick(t, dt) {
        c.steer(dt, 2, 2.5);
        let raise = 0; if (act > 0) { act = Math.max(0, act - dt / 2.6); raise = Math.sin(Math.PI * (1 - act)) * 0.55; }
        const bh = 1.2 + raise + 0.03 * Math.sin(t * 2.2 + S.seed);
        sway += (Math.sin(t * 7) * 0.04 * Math.min(1, S.speed) - sway) * Math.min(1, dt * 4);
        body.position.set(S.pos.x, 0, S.pos.z); body.rotation.set(0, S.heading, sway); body.updateMatrix();
        sp.g.position.set(0, bh, 0);
        const lead = clamp(0.3 - S.speed * 0.015, 0.15, 0.3) * 0.9;
        feet.update(dt, (i, out) => out.set(Math.sin(ANG[i]) * 1.3, 0, Math.cos(ANG[i]) * 1.4).applyMatrix4(body.matrix).add(loc.set(S.vel.x * lead, 0, S.vel.y * lead)).setY(0),
          { stride: S.speed > 0.05 ? Math.max(0.42, S.speed * 0.22) : 0.12, dur: clamp(0.3 - S.speed * 0.015, 0.15, 0.3), lift: 0.3 });
        const col = sp.e.body.pal.outer;
        feet.L.forEach((f, i) => { H.set(Math.sin(ANG[i]) * 0.14, bh + 0.08, Math.cos(ANG[i]) * 0.14).applyMatrix4(body.matrix);
          pole.set(f.p.x - H.x, 0, f.p.z - H.z).normalize().multiplyScalar(0.4); pole.y = 1;
          ik(H, f.p, 0.75, 1.65, pole, K); rl.seg(H, K, col); rl.seg(K, f.p, col); });
      },
    };
  },

  // Inchling: four flames in a row; an arch rolls from tail to head as it inches along. Only the head has the orb.
  inchling(c) {
    const { S, def, rl } = c, n = def.move.segments || 4, K = [1, 0.86, 0.74, 0.62, 0.55, 0.5], GAP = 0.34;
    const segs = Array.from({ length: n }, (_, i) => ({ r: c.mk({ eye: i === 0 }, K[i] || 0.5, c.root), x: 0, z: 0, h: 0, y: 0 }));
    const trail = []; let ph = 0, act = 0;
    const A = new V3(), B = new V3();
    return {
      act() { if (!act) act = 1; },
      tick(t, dt) {
        // inching: the head surges while the arch flattens out, and waits while the next arch gathers
        c.steer(dt, 1.5, 2, true);
        const k = S.speed / def.move.speed; ph += dt * (1.2 + 5 * k);
        const pulse = 0.25 + 1.5 * Math.max(0, Math.sin(ph)) ** 2;
        if (!S.ext) { S.pos.x += S.vel.x * dt * pulse; S.pos.z += S.vel.y * dt * pulse; }
        const last = trail[0]; if (!last || Math.hypot(last[0] - S.pos.x, last[1] - S.pos.z) > 0.03) { trail.unshift([S.pos.x, S.pos.z]); if (trail.length > 160) trail.pop(); }
        let rear = 0; if (act > 0) { act = Math.max(0, act - dt / 2); rear = Math.sin(Math.PI * (1 - act)); }
        // place segments along the trail at GAP spacing (straight back along the heading past its end)
        let ti = 0, acc = 0, px = S.pos.x, pz = S.pos.z;
        segs.forEach((s, i) => {
          let want = i * GAP;
          while (want > acc && ti < trail.length) { const [qx, qz] = trail[ti], d = Math.hypot(qx - px, qz - pz); if (acc + d >= want && d > 1e-6) { const f = (want - acc) / d; px += (qx - px) * f; pz += (qz - pz) * f; acc = want; break; } acc += d; px = qx; pz = qz; ti++; }
          if (want > acc) { px -= Math.sin(S.heading) * (want - acc); pz -= Math.cos(S.heading) * (want - acc); acc = want; }
          s.x = px; s.z = pz;
        });
        segs.forEach((s, i) => {
          const nx = i ? segs[i - 1].x - s.x : Math.sin(S.heading), nz = i ? segs[i - 1].z - s.z : Math.cos(S.heading); if (Math.hypot(nx, nz) > 1e-4) s.h = Math.atan2(nx, nz);
          const arch = 0.17 * Math.max(0, Math.sin(ph - i * 1.25)) * (0.25 + 0.75 * Math.min(1, k * 2));
          s.y = 0.1 + arch + (i === 0 ? rear * 0.5 : i === 1 ? rear * 0.2 : 0);
          s.r.g.position.set(s.x, s.y, s.z); s.r.g.rotation.set(i === 0 ? -rear * 0.4 : 0, s.h, 0);
          // stubby prolegs, lifting off the ground under the arch
          const col = s.r.e.body.pal.outer, cx = Math.cos(s.h), sx_ = -Math.sin(s.h), w = 0.1 * (K[i] || 0.5);
          for (const sd of [1, -1]) { A.set(s.x + cx * sd * w, s.y + 0.03, s.z + sx_ * sd * w); B.set(s.x + cx * sd * w * 1.5, Math.max(0, s.y - 0.12), s.z + sx_ * sd * w * 1.5); rl.seg(A, B, col); }
        });
        c.body.position.set(S.pos.x, 0, S.pos.z); c.body.rotation.set(0, S.heading, 0);
      },
      spiritVel(r) { const s = segs.find(q => q.r === r); return s ? s.h : S.heading; },
    };
  },

  // Pillbug knight: a banded shell with the flame poking out the front; curls into a ball and rolls
  pillbug(c) {
    const { S, body, bl, frame, def } = c, sp = c.mk({}, 0.72), N = 7, Ls = 0.95, ARC = 9;
    let cu = 0, rho = 0, rollT = 0, walk = 0;
    const P = new V3(), U = new V3(), X = new V3(1, 0, 0), pts = Array.from({ length: N }, () => Array.from({ length: ARC }, () => new V3()));
    const hip = new V3(), knee = new V3(), foot = new V3(), tmp = new V3();
    return {
      act() { if (rollT <= 0) rollT = 3; },
      tick(t, dt) {
        let target = 0, rolling = false;
        if (S.ext) { c.steer(dt, 3, 3); target = S.o.curl ? 1 : 0; }
        else if (rollT > 0) { rollT -= dt; if (rollT > 2.6) target = 1; else if (rollT > 0.45) { target = 1; rolling = true; } else target = 0; }
        cu += (target - cu) * Math.min(1, dt * (target ? 9 : 5));
        if (rolling) { const w = Math.hypot(S.want.x, S.want.y); if (w > 0.05) S.heading += angDiff(S.heading, Math.atan2(S.want.x, S.want.y)) * Math.min(1, dt * 1.5);
          const v = def.move.rollSpeed * Math.min(1, (2.6 - rollT) * 3); S.vel.set(Math.sin(S.heading) * v, Math.cos(S.heading) * v); S.pos.x += S.vel.x * dt; S.pos.z += S.vel.y * dt; S.speed = v; }
        else if (S.ext) { /* placed */ } else if (cu < 0.3) c.steer(dt, 3, 3); else { S.vel.multiplyScalar(Math.max(0, 1 - dt * 6)); S.speed = S.vel.length(); }
        // roll the ball; while uncurling, ease the roll back to upright
        if (cu > 0.7) rho += S.speed / 0.6 * dt; else rho += (Math.round(rho / TAU) * TAU - rho) * Math.min(1, dt * 10);
        walk += dt * S.speed * 9 * (1 - cu);
        body.position.set(S.pos.x, 0, S.pos.z); body.rotation.set(0, S.heading, 0);
        // the spine bends into a circle as it curls; each plate is an arch across it
        const phi = cu * 1.75 * Math.PI, r = phi > 1e-3 ? Ls / phi : 1e6, ytop = 0.2 + cu * cu * (2 * Math.min(r, 2) + 0.44 - 0.2), cy = ytop - r, zc = -0.12;
        const rr = rho * clamp((cu - 0.75) / 0.25), cr = Math.cos(rr), sr = Math.sin(rr);
        const spin = v => { const y = v.y - cy, z = v.z - zc; v.y = cy + y * cr - z * sr; v.z = zc + y * sr + z * cr; return v; };
        for (let i = 0; i < N; i++) {
          const s = i / (N - 1), u = (s - 0.5) * Ls, a = u / Math.min(r, 1e5), sa = Math.sin(a / 2);
          P.set(0, ytop - 2 * r * sa * sa, zc + (r < 1e5 ? r * Math.sin(a) : u)); U.set(0, Math.cos(a), Math.sin(a));
          const w = (0.33 + 0.1 * Math.sin(Math.PI * s)) * (1 + 0.25 * cu), h = (0.26 + 0.12 * Math.sin(Math.PI * s)) * (1 + 0.3 * cu), dip = 1 - 0.85 * cu;
          for (let j = 0; j < ARC; j++) { const q = j / (ARC - 1) * Math.PI; pts[i][j].copy(P).addScaledVector(X, Math.cos(q) * w).addScaledVector(U, Math.sin(q) * h - 0.08 * dip * (1 - Math.sin(q))); spin(pts[i][j]); }
        }
        const fc = frame, dim = 0.55;
        if (bl.solid) {   // paper: banded plates, each a step lighter than the next, closed at the brow and the tail
          for (let i = 0; i < N - 1; i++) bl.band(pts[i], pts[i + 1], fc, i % 2 ? 1.08 : 0.86);
          bl.fan(pts[0], fc, 0.7); bl.fan(pts[N - 1], fc, 0.7);
        } else {
        for (let i = 0; i < N; i++) bl.poly(pts[i], fc, false, i === N - 1 ? 1 : 0.9);
        for (const j of [0, 2, 4, 6, 8]) for (let i = 0; i < N - 1; i++) bl.seg(pts[i][j], pts[i + 1][j], fc, j === 4 ? 0.8 : dim);
        }
        // head: out the front, tucked into the middle of the ball when curled
        const k = ease(cu); S.drag = 1 - k; sp.g.position.set(0, lerp(0.06, cy - 0.17, k), lerp(zc + Ls / 2 + 0.16, zc, k)); sp.g.scale.setScalar(lerp(0.72, 0.5, k));
        // three pairs of short legs under the plates, rippling front to back; they fold away as it curls
        for (let p = 0; p < 3; p++) for (const sx of [1, -1]) {
          const z = zc + (0.28 - p * 0.28), ph = walk + p * 2.1 + (sx > 0 ? 0 : Math.PI), sw = Math.sin(ph) * 0.07 * Math.min(1, S.speed * 2), up = Math.max(0, Math.cos(ph)) * 0.05 * Math.min(1, S.speed * 2);
          hip.set(sx * 0.2, 0.12, z); foot.set(sx * 0.38, up, z + sw); foot.lerp(hip, k); tmp.set(sx, 0.6, 0); ik(hip, foot, 0.15, 0.16, tmp, knee);
          if (k < 0.95) { bl.seg(hip, knee, fc, dim); bl.seg(knee, foot, fc, dim); }
        }
      },
    };
  },

  // Duskwing rider: the spirit rides a line-frame moth that flaps, banks into turns and swoops low
  duskwing(c) {
    const { S, body, bl, rl, frame, def } = c, sp = c.mk({}, 0.7);
    const FORE = [[0, 0.22], [0.38, 0.36], [0.92, 0.2], [1.02, -0.02], [0.6, -0.18], [0.05, -0.08]], HIND = [[0.02, -0.05], [0.42, -0.18], [0.62, -0.42], [0.38, -0.62], [0.08, -0.32]];
    const FV = [[0.04, 0.05, 0.9, 0.2], [0.04, 0.03, 0.96, 0], [0.04, 0.01, 0.58, -0.15]], HV = [[0.05, -0.1, 0.55, -0.42], [0.05, -0.12, 0.36, -0.58]];
    const RINGS = [[0.22, 0.08], [0.05, 0.12], [-0.15, 0.12], [-0.35, 0.1], [-0.55, 0.075], [-0.72, 0.045]];
    let fl = 0, diveT = 0, alt = def.move.altitude;
    const A = new V3(), B = new V3(), hex = Array.from({ length: RINGS.length }, () => Array.from({ length: 6 }, () => new V3()));
    const wingPt = (x, z, sx, beta, out) => out.set(sx * (0.06 + x * Math.cos(beta)), 0.04 + x * Math.sin(beta), z);
    return {
      act() { if (diveT <= 0) diveT = 1.8; },
      tick(t, dt) {
        c.steer(dt, 2.2, 2.2);
        let p = 1, swoop = 0; if (diveT > 0) { diveT -= dt; p = 1 - diveT / 1.8; swoop = Math.sin(Math.PI * clamp(p)); if (!S.ext) { S.pos.x += Math.sin(S.heading) * 1.4 * swoop * dt; S.pos.z += Math.cos(S.heading) * 1.4 * swoop * dt; } }
        const top = S.ext ? lerp(0.32, S.o.altitude ?? def.move.altitude, S.o.alt ?? 1) : def.move.altitude;
        alt = top - (top - 0.32) * swoop ** 1.4;
        const k = Math.min(1.5, S.speed / def.move.speed); fl += dt * (8 + 3 * k) * (swoop > 0.4 ? 0.3 : 1);
        const beta = swoop > 0.4 ? lerp(0.15 + 0.85 * Math.sin(fl), 0.55, (swoop - 0.4) / 0.6) : 0.15 + 0.85 * Math.sin(fl), beta2 = swoop > 0.4 ? beta : 0.15 + 0.8 * Math.sin(fl - 0.6);
        const bob = -0.06 * Math.sin(fl);
        body.position.set(S.pos.x, alt + bob, S.pos.z);
        body.rotation.set(-0.08 + (diveT > 0 ? (p < 0.5 ? 0.45 : -0.35) * swoop : 0) + k * 0.12, S.heading, clamp(-S.turn * 0.45, -0.7, 0.7));
        sp.g.position.set(0, 0.07, 0.06);
        const fc = frame;
        // wings: outline plus a few veins, hind wings lag the fore wings
        for (const sx of [1, -1]) {
          for (const [W, V, bt] of [[FORE, FV, beta], [HIND, HV, beta2]]) {
            if (bl.solid) { bl.fan(W.map(a => wingPt(a[0], a[1], sx, bt, new V3())), fc, W === FORE ? 1 : 0.8); continue; }   // paper: the wing is a cut sheet
            for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; wingPt(a[0], a[1], sx, bt, A); wingPt(b[0], b[1], sx, bt, B); bl.seg(A, B, fc); }
            for (const v of V) { wingPt(v[0], v[1], sx, bt, A); wingPt(v[2], v[3], sx, bt, B); bl.seg(A, B, fc, 0.45); }
          }
          // feathered antennae
          let px = sx * 0.04, py = 0.06, pz = 0.24;
          for (let j = 1; j <= 4; j++) { const s = j / 4, x = sx * (0.04 + 0.22 * s), y = 0.06 + 0.28 * Math.sin(s * 1.4) + 0.02 * Math.sin(t * 6 + sx), z = 0.24 + 0.32 * s;
            A.set(px, py, pz); B.set(x, y, z); bl.seg(A, B, fc, 0.85); for (const d of [1, -1]) { A.set(x + d * 0.035 * (1 - s * 0.5), y + 0.02, z - 0.04); bl.seg(B, A, fc, 0.5); } px = x; py = y; pz = z; }
          // dangling legs, swept back with speed
          for (const z of [0.15, 0.05, -0.05]) { A.set(sx * 0.05, -0.06, z); B.set(sx * 0.16, -0.13, z); bl.seg(A, B, fc, 0.6); A.set(sx * 0.13, -0.3, z - 0.05 - 0.12 * k); bl.seg(B, A, fc, 0.6); }
        }
        // body: thorax and a segmented abdomen that sways a little
        RINGS.forEach(([z, r], i) => { const ox = i > 1 ? 0.05 * Math.sin(t * 3 - i * 0.7) * (i - 1) / 4 : 0;
          for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; hex[i][j].set(ox + Math.cos(a) * r, Math.sin(a) * r * 0.9, z); } if (!bl.solid) bl.poly(hex[i], fc, true, 0.8); });
        const tail = hex[RINGS.length - 1]; A.set(tail[0].x * 0.3, 0, -0.85);
        if (bl.solid) {   // paper: a furry thorax and a banded abdomen, pointed at the tail
          for (let i = 0; i < RINGS.length - 1; i++) bl.band(hex[i], hex[i + 1], fc, i < 2 ? 0.95 : i % 2 ? 0.62 : 0.78, true);
          bl.cone(tail, A, fc, 0.6); B.set(0, 0, 0.32); bl.cone(hex[0], B, fc, 0.9);
        } else {
        for (const j of [0, 1.5, 3, 4.5]) for (let i = 0; i < RINGS.length - 1; i++) { const a = hex[i][Math.floor(j)], b = hex[i + 1][Math.floor(j)]; bl.seg(a, b, fc, 0.6); }
        for (const j of [0, 3]) bl.seg(tail[j], A, fc, 0.6);
        }
        // fuzzy collar
        for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; A.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.24); B.set(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.27); bl.seg(A, B, fc, 0.5); }
        ring(rl, S.pos.x, S.pos.z, 0.5 / (1 + alt * 0.5), SHADOW, 1, 12);
      },
    };
  },

  // Old Hollow: a hollow stump on four root legs, moss and twigs on the crown, the flame rising out of the top
  hollow(c) {
    const { S, body, bl, rl, frame, look } = c, rnd = seeded(S.seed + 11), N = 7, Y0 = 0.5;
    const R = Array.from({ length: N }, () => 0.52 + rnd() * 0.1), TOP = Array.from({ length: N * 2 }, (_, i) => Y0 + (i % 2 ? 0.88 + rnd() * 0.1 : 0.98 + rnd() * 0.18));
    const vx = i => Math.sin((i + 0.5) / N * TAU) * R[i % N], vz = i => Math.cos((i + 0.5) / N * TAU) * R[i % N];   // a flat face looks forward
    // the walls are solid black so the stump hides the spirit's lower half
    { const pos = []; for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = [vx(i), Y0, vz(i)], b = [vx(j), Y0, vz(j)], ta = [vx(i), TOP[i * 2], vz(i)], tb = [vx(j), TOP[j * 2], vz(j)], m = [(vx(i) + vx(j)) / 2, TOP[i * 2 + 1], (vz(i) + vz(j)) / 2];
        pos.push(...a, ...b, ...tb, ...a, ...tb, ...m, ...a, ...m, ...ta); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      body.add(new THREE.Mesh(g, PAPER.on ? paperMat({ color: new THREE.Color(look.frame).multiplyScalar(0.62) })   // paper: bark
        : new THREE.MeshBasicMaterial({ color: 0x050403, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))); }
    const sp = c.mk({}, 1.1), moss = new THREE.Color(look.moss), ANG = [0.785, -0.785, 2.356, -2.356], feet = new Feet([0, 1, 1, 0]);
    const rim = i => new V3((i % 2 ? (vx(i >> 1) + vx(((i >> 1) + 1) % N)) / 2 : vx(i >> 1)), TOP[i], (i % 2 ? (vz(i >> 1) + vz(((i >> 1) + 1) % N)) / 2 : vz(i >> 1)));
    const RIM = Array.from({ length: N * 2 }, (_, i) => rim(i)), BOT = Array.from({ length: N }, (_, i) => new V3(vx(i), Y0, vz(i)));
    const INNER = RIM.map(p => new V3(p.x * 0.8, p.y - 0.07, p.z * 0.8));
    const TWIGS = [[3, 0.5, 0.55, 0.15], [9, -0.35, 0.7, -0.2]].map(([i, ox, up, oz]) => { const b = RIM[i], m = new V3(b.x * 1.15 + ox * 0.3, b.y + up * 0.55, b.z * 1.15 + oz * 0.3); return [b, m, new V3(m.x + ox * 0.35, m.y + up * 0.5, m.z + oz * 0.3), new V3(m.x - ox * 0.15, m.y + up * 0.35, m.z + 0.12)]; });
    const H = new V3(), K = new V3(), pole = new V3(), off = new V3(), A = new V3(), B = new V3(), loc = new V3();
    let stT = 0, bob = 0, roll = 0; const waves = [];
    return {
      act() { if (stT <= 0) stT = 1.2; },
      tick(t, dt) {
        c.steer(dt, 1.2, 1.2);
        let lift = 0; if (stT > 0) { const was = stT; stT -= dt; const p = 1 - stT / 1.2;
          lift = p < 0.45 ? ease(p / 0.45) * 0.35 : p < 0.53 ? lerp(0.35, -0.08, (p - 0.45) / 0.08) : lerp(-0.08, 0, ease((p - 0.53) / 0.47));
          if (1 - was / 1.2 < 0.53 && p >= 0.53) { waves.push(0); sp.e.act('flare'); sp.e.act('startle'); } }
        bob += (0 - bob) * Math.min(1, dt * 6); roll += (0 - roll) * Math.min(1, dt * 3);
        body.position.set(S.pos.x, bob + lift, S.pos.z); body.rotation.set(0, S.heading, roll); body.updateMatrix();
        sp.g.position.set(0, 1.22, 0);
        const landed = feet.update(dt, (i, out) => out.set(Math.sin(ANG[i]) * 1.05, 0, Math.cos(ANG[i]) * 1.05).applyMatrix4(body.matrix).add(loc.set(S.vel.x * 0.4, 0, S.vel.y * 0.4)).setY(0),
          { stride: S.speed > 0.04 ? Math.max(0.38, S.speed * 0.3) : 0.1, dur: clamp(0.55 - S.speed * 0.05, 0.25, 0.55), lift: 0.28 });
        if (landed) { bob = -0.05; roll = (feet.last ? 1 : -1) * 0.05; }
        const fc = frame;
        // stump: bottom ring, jagged rim, inner rim, bark lines, a knot and two cracks
        if (bl.solid) bl.band(RIM, INNER, fc, 1.05, true);   // paper: the pale cut wood of the rim
        else { bl.poly(BOT, fc, true, 0.8); bl.poly(RIM, fc, true); bl.poly(INNER, fc, true, 0.45);
        for (let i = 0; i < N; i++) { bl.seg(BOT[i], RIM[i * 2], fc, 0.85); bl.seg(RIM[i * 2], INNER[i * 2], fc, 0.45); } }
        for (const i of [1, 4]) { const a = BOT[i], b = BOT[(i + 1) % N], ra = RIM[i * 2 + 1]; A.set((a.x + b.x) / 2, Y0 + 0.05, (a.z + b.z) / 2);
          for (let j = 1; j <= 4; j++) { B.set(lerp(A.x, ra.x, j / 4) + (j % 2 ? 0.04 : -0.04) * Math.cos(i), Y0 + (ra.y - Y0) * j / 4.6, lerp(A.z, ra.z, j / 4)); bl.seg(A, B, fc, 0.5); A.copy(B); } }
        for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, b = (j + 1) / 8 * TAU, fz = (R[0] + R[N - 1]) / 2 * Math.cos(Math.PI / N) + 0.01; A.set(Math.cos(a) * 0.07, 0.85 + Math.sin(a) * 0.1, fz); B.set(Math.cos(b) * 0.07, 0.85 + Math.sin(b) * 0.1, fz); bl.seg(A, B, fc, 0.6); }
        // moss tufts on the teeth, twigs with a leaf
        for (const i of [0, 2, 6, 10, 12]) { const p = RIM[i]; for (let j = -2; j <= 2; j++) { A.set(p.x + j * 0.04, p.y, p.z); B.set(p.x + j * 0.04 + 0.02, p.y + 0.05 + 0.03 * Math.sin(t * 2 + j + i), p.z); bl.seg(A, B, moss, 0.8); } }
        for (const [b, m, e1, e2] of TWIGS) { bl.seg(b, m, fc); bl.seg(m, e1, fc); bl.seg(m, e2, fc, 0.8);
          const lf = e1, sw = 0.03 * Math.sin(t * 1.5); A.set(lf.x + 0.08, lf.y + 0.1 + sw, lf.z); B.set(lf.x + 0.18, lf.y + 0.05 + sw, lf.z + 0.02); bl.seg(lf, A, moss); bl.seg(A, B, moss); bl.seg(lf, B, moss); bl.seg(lf, A.lerp(B, 0.5), moss, 0.5); }
        // root legs: doubled lines for a thicker, rooty look
        feet.L.forEach((f, i) => { H.set(Math.sin(ANG[i]) * 0.45, Y0 + 0.08, Math.cos(ANG[i]) * 0.45).applyMatrix4(body.matrix);
          pole.set(f.p.x - H.x, 0, f.p.z - H.z).normalize(); pole.y = 0.8; ik(H, f.p, 0.55, 0.78, pole, K);
          off.set(-(f.p.z - H.z), 0, f.p.x - H.x).normalize().multiplyScalar(0.035);
          if (rl.solid) { rl.tube([H, K, f.p], [0.075, 0.02], fc, 0.7, 5); return; }   // paper: one thick root
          for (const s of [1, -1]) { A.copy(H).addScaledVector(off, s); B.copy(K).addScaledVector(off, s * 0.7); rl.seg(A, B, fc); A.copy(f.p).addScaledVector(off, s * 0.3); rl.seg(B, A, fc, 0.85); } });
        // stomp shock rings
        for (let i = waves.length - 1; i >= 0; i--) { waves[i] += dt / 0.9; const w = waves[i]; if (w >= 1) { waves.splice(i, 1); continue; }
          ring(rl, S.pos.x, S.pos.z, 0.6 + w * 2.8, fc, 1 - w, 24); if (w > 0.15) ring(rl, S.pos.x, S.pos.z, 0.6 + (w - 0.15) * 2.8, fc, (1 - w) * 0.5, 24); }
      },
    };
  },
  // Thornback (a boss): a giant centipede of bramble segments. The head wears a crown of thorns and snapping
  // pincers; every segment is a flame in a collar of thorns on two pairs of legs, strung on a thorny vine. In the
  // game the sim places every segment (place(..., { segs: [{ x, z, y, col, ok, trim }] }), root space); on its own
  // the segments trail the head. A served segment's thorns fold down and its flame warms.
  thornback(c) {
    const { S, root, body, bl, rl, frame, look, def } = c, N = def.move.segments || 6, GAP = 1.05;
    const thorn = new THREE.Color(look.thorn), warm = new THREE.Color(look.warm), FALLBACK = [DRINK_COLORS.ember, DRINK_COLORS.dew, DRINK_COLORS.moss];
    const head = c.mk({}, 1);
    const segs = Array.from({ length: N }, (_, i) => {
      const g = new THREE.Group(); root.add(g);
      const sp = c.mk({ color: FALLBACK[i % 3] }, 0.72, g);
      return { g, sp, x: S.pos.x - Math.sin(S.heading) * GAP * (i + 1), z: S.pos.z - Math.cos(S.heading) * GAP * (i + 1), y: 0, ok: false, trim: false, col: FALLBACK[i % 3], ph: i * 1.3, nx: 0, nz: 1 };
    });
    const A = new V3(), B = new V3(), C = new V3(), P = new V3(), Q = new V3();
    let walk = 0, rear = 0;
    const setCol = (s, hex) => { if (s.shown === hex) return; s.shown = hex; s.sp.base.color = hex; if (S.mood !== 'feral') s.sp.e.set({ color: hex }); };
    // a leg from (x, y, z) out along the side normal (nx, nz), knee up, foot on the ground, swinging by phase ph
    const leg = (x, y, z, nx, nz, fx, fz, side, ph, len, k = 1) => {
      const sw = Math.sin(ph) * 0.22 * len, up = Math.max(0, Math.cos(ph)) * 0.12;
      A.set(x + nx * side * 0.2 * len, y, z + nz * side * 0.2 * len);
      C.set(x + nx * side * 0.95 * len + fx * sw, up, z + nz * side * 0.95 * len + fz * sw);
      B.set((A.x + C.x) / 2 + nx * side * 0.05, y + 0.32 * len, (A.z + C.z) / 2 + nz * side * 0.05);
      rl.seg(A, B, frame, k); rl.seg(B, C, frame, k * 0.85);
    };
    return {
      act() { if (rear <= 0) rear = 1.4; },
      tick(t, dt) {
        c.steer(dt, 2, 2);
        const ext = S.ext && S.o.segs;
        if (ext) S.o.segs.forEach((o, i) => { const s = segs[i]; if (!s) return; s.x = o.x; s.z = o.z; s.y = o.y || 0; s.ok = !!o.ok; s.trim = !!o.trim; if (o.col !== undefined) s.col = o.col; });
        else { let px = S.pos.x, pz = S.pos.z; for (const s of segs) { const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz) || 1; if (d > GAP) { s.x = px + dx / d * GAP; s.z = pz + dz / d * GAP; } px = s.x; pz = s.z; } }
        walk += dt * (2 + S.speed * 5);
        let lift = 0; if (rear > 0) { rear = Math.max(0, rear - dt); lift = Math.sin(Math.PI * (1 - rear / 1.4)) * 0.5; }
        const bob = Math.sin(walk * 2) * 0.03;
        body.position.set(S.pos.x, 0.62 + lift + bob, S.pos.z); body.rotation.set(-lift * 0.5, S.heading, 0);
        head.g.position.set(0, 0.2, 0.02);
        // head: collar, crown of thorns, pincers and antennae (body space)
        for (let j = 0; j < 7; j++) {
          const a = j / 7 * TAU, b = (j + 1) / 7 * TAU;
          A.set(Math.sin(a) * 0.42, 0.05, Math.cos(a) * 0.42); B.set(Math.sin(b) * 0.42, 0.05, Math.cos(b) * 0.42); bl.seg(A, B, frame);
          A.set(Math.sin(a) * 0.34, 0.42, Math.cos(a) * 0.34); B.set(Math.sin(a) * 0.52, 0.86 + 0.06 * Math.sin(t * 3 + j), Math.cos(a) * 0.52); bl.seg(A, B, thorn);
          C.set(Math.sin(a + 0.45) * 0.36, 0.48, Math.cos(a + 0.45) * 0.36); bl.seg(B, C, thorn, 0.6);
        }
        const snap = 0.18 + 0.12 * Math.max(0, Math.sin(t * 4.5));
        for (const sx of [1, -1]) {
          A.set(sx * 0.16, -0.05, 0.36); B.set(sx * (0.16 + snap), -0.1, 0.62); C.set(sx * 0.06, -0.12, 0.82); bl.seg(A, B, frame); bl.seg(B, C, frame);
          A.set(sx * 0.12, 0.35, 0.3); B.set(sx * 0.38, 0.85, 0.62 + 0.05 * Math.sin(t * 2 + sx)); C.set(sx * 0.62, 1.05, 0.55 + 0.08 * Math.sin(t * 2.6 + sx)); bl.seg(A, B, frame, 0.8); bl.seg(B, C, frame, 0.6);
        }
        // head legs (root space)
        const hx = Math.sin(S.heading), hz = Math.cos(S.heading);
        for (const sd of [1, -1]) leg(S.pos.x, 0.42, S.pos.z, hz, -hx, hx, hz, sd, walk + (sd > 0 ? 0 : Math.PI), 1.05);
        // the vine and the segments
        let px = S.pos.x, py = 0.5 + lift * 0.6, pz = S.pos.z;
        segs.forEach((s, i) => {
          const y = 0.5 + s.y, dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d, nx = fz, nz = -fx;
          s.nx = nx; s.nz = nz;
          // the vine sags between parts, with a thorn on its back
          P.set(px, py, pz); Q.set((px + s.x) / 2, Math.min(py, y) - 0.08 - Math.min(0.35, d * 0.04), (pz + s.z) / 2); A.set(s.x, y, s.z);
          rl.seg(P, Q, frame, 0.85); rl.seg(Q, A, frame, 0.85); B.set(Q.x + nx * 0.05, Q.y + 0.3, Q.z + nz * 0.05); rl.seg(Q, B, thorn, 0.7);
          // collar: a heptagon round the flame, thorns out and up (folded down once served, fewer when trimmed)
          const col = s.ok ? warm : frame;
          for (let j = 0; j < 7; j++) { const a = j / 7 * TAU, b = (j + 1) / 7 * TAU;
            A.set(s.x + Math.sin(a) * 0.34, y, s.z + Math.cos(a) * 0.34); B.set(s.x + Math.sin(b) * 0.34, y, s.z + Math.cos(b) * 0.34); rl.seg(A, B, col, 0.9);
            if (s.trim && j % 2) continue;
            const up = s.ok ? -0.12 : 0.42 + 0.05 * Math.sin(t * 2.5 + j + i), out = s.ok ? 0.46 : 0.5;
            B.set(s.x + Math.sin(a) * out, y + up, s.z + Math.cos(a) * out); rl.seg(A, B, s.ok ? warm : thorn, s.ok ? 0.5 : 1); }
          for (const sd of [1, -1]) for (const o of [0.18, -0.18]) leg(s.x + fx * o, y - 0.05, s.z + fz * o, nx, nz, fx, fz, sd, walk + s.ph + (o > 0 ? 0 : Math.PI) + (sd > 0 ? 0 : Math.PI / 2), 0.85, 0.85);
          s.g.position.set(s.x, y + 0.02, s.z);
          setCol(s, s.ok ? look.warm : s.col);
          ring(rl, s.x, s.z, 0.55, SHADOW, 1, 10);
          px = s.x; py = y; pz = s.z;
        });
        ring(rl, S.pos.x, S.pos.z, 0.7, SHADOW, 1, 12);
      },
    };
  },

  // Lantern Matriarch (a boss): a huge moth (the Duskwing's frame, much bigger) with her spirit riding high on her
  // back and a lantern hive hanging under her body, a warm flame glowing in its cells
  matriarch(c) {
    const { body, bl, look } = c, base = RIGS.duskwing(c), lamp = new THREE.Color(look.lantern);
    body.scale.setScalar(look.size || 2.4);
    const glow = c.mk({ color: look.lantern, height: 0.5, width: 0.9, licks: 3 }, 0.3);
    const A = new V3(), B = new V3(), top = Array.from({ length: 6 }, () => new V3()), mid = Array.from({ length: 6 }, () => new V3()), bot = Array.from({ length: 6 }, () => new V3());
    return {
      act: () => base.act(),
      tick(t, dt) {
        base.tick(t, dt);
        // the hive hangs from the thorax on a short thread and swings a little
        const sw = Math.sin(t * 1.7) * 0.05;
        A.set(0, -0.08, 0.05); B.set(sw, -0.26, 0.05); bl.seg(A, B, lamp, 0.7);
        for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + 0.3;
          top[j].set(sw + Math.cos(a) * 0.1, -0.28, 0.05 + Math.sin(a) * 0.1);
          mid[j].set(sw * 1.3 + Math.cos(a) * 0.19, -0.46, 0.05 + Math.sin(a) * 0.19);
          bot[j].set(sw * 1.6 + Math.cos(a) * 0.12, -0.66, 0.05 + Math.sin(a) * 0.12); }
        A.set(sw * 1.7, -0.76, 0.05);
        if (bl.solid) { B.set(sw, -0.24, 0.05); bl.cone(top, B, lamp, 0.7); bl.band(top, mid, lamp, 0.95, true, 0.45); bl.band(mid, bot, lamp, 0.8, true, 0.6); bl.cone(bot, A, lamp, 0.65, 0.3); }   // paper: a glowing paper lantern
        else { bl.poly(top, lamp, true, 0.9); bl.poly(mid, lamp, true); bl.poly(bot, lamp, true, 0.9);
        for (let j = 0; j < 6; j++) { bl.seg(top[j], mid[j], lamp, 0.8); bl.seg(mid[j], bot[j], lamp, 0.8); bl.seg(top[j], mid[(j + 1) % 6], lamp, 0.35); }
        for (let j = 0; j < 6; j += 2) bl.seg(bot[j], A, lamp, 0.6); }
        glow.g.position.set(sw * 1.3, -0.56, 0.05);
      },
    };
  },
};

// ---------------------------------------------------------------- the patron
export function makePatron(kind = 'drifter', opts = {}) {
  const def = PATRONS.find(p => p.id === kind) || PATRONS[0], look = PATRON_LOOKS[def.id] || {}, fav = favouriteOf(def);
  const root = new THREE.Group(), body = new THREE.Group(); body.rotation.order = 'YXZ'; root.add(body); root.name = 'patron:' + def.id;
  const bl = PAPER.on ? new Solid() : new Lines(), rl = PAPER.on ? new Solid() : new Lines(); body.add(bl.obj); root.add(rl.obj);
  const S = { pos: new V3(opts.x || 0, 0, opts.z || 0), vel: new THREE.Vector2(), want: new THREE.Vector2(), heading: opts.heading || 0, speed: 0, turn: 0, mood: 'crave', seed: opts.seed ?? 1, drag: 1, ext: false, o: {} };
  const frame = new THREE.Color(look.frame ?? 0xffffff), spirits = [];
  const c = { def, look, S, root, body, bl, rl, frame,
    // a legless ink spirit in a group of its own (scale k), under the body unless another parent is given
    mk(over = {}, k = 1, parent = body) {
      const e = makeInkSpirit({ ...INK_DEFAULTS, ...LOOKS.patrons.ink, ...look.ink, color: opts.color ?? DRINK_COLORS[fav], seed: S.seed * 7 + spirits.length * 13, ...opts.ink, ...over, legs: false, mounted: true });
      const g = new THREE.Group(); g.scale.setScalar(k); g.add(e.root); parent.add(g); const r = { e, g, base: { ...e.opts } }; spirits.push(r); return r;
    },
    // ease velocity toward the wanted one and turn to face where it goes; noMove leaves the position to the rig
    steer(dt, accel = 3, turnRate = 3, noMove = false) {
      if (S.ext) {   // placed by the sim: only face the way it goes (or toward S.face when standing)
        S.speed = S.vel.length(); const h0 = S.heading;
        if (S.speed > 0.25) S.heading += angDiff(S.heading, Math.atan2(S.vel.x, S.vel.y)) * Math.min(1, dt * turnRate * 1.5);
        else if (S.face !== undefined) S.heading += angDiff(S.heading, S.face) * Math.min(1, dt * 2);
        S.turn = dt > 0 ? angDiff(h0, S.heading) / dt : 0; return;
      }
      const mul = S.mood === 'feral' ? 1.4 : S.mood === 'content' ? 0.7 : 1, max = def.move.speed * mul;
      let wx = S.want.x, wz = S.want.y; const wl = Math.hypot(wx, wz); if (wl > max) { wx *= max / wl; wz *= max / wl; }
      const k = Math.min(1, dt * accel); S.vel.x += (wx - S.vel.x) * k; S.vel.y += (wz - S.vel.y) * k; S.speed = S.vel.length();
      const h0 = S.heading; if (S.speed > 0.04) S.heading += angDiff(S.heading, Math.atan2(S.vel.x, S.vel.y)) * Math.min(1, dt * turnRate);
      S.turn = dt > 0 ? angDiff(h0, S.heading) / dt : 0;
      if (!noMove) { S.pos.x += S.vel.x * dt; S.pos.z += S.vel.y * dt; }
    },
  };
  const rig = RIGS[def.id](c);
  const wild = LOOKS.patrons.wild, calmKeys = ['flicker', 'sway', 'speed', 'fps', 'roil', 'climb', 'jitter', 'blobs', 'heat', 'color'];
  const p = {
    root, kind: def.id, def, fav, spirits,
    get pos() { return S.pos; }, get heading() { return S.heading; }, get mood() { return S.mood; }, get speed() { return def.move.speed; },
    drive(vx, vz) { S.want.set(vx, vz); S.ext = false; },
    place(x, z, vx, vz, o = {}) { S.ext = true; S.pos.x = x; S.pos.z = z; S.vel.set(vx, vz); S.face = o.face; S.o = o; },
    // recolour for the drink it wants now (kept through moods)
    setColor(hex) { for (const r of spirits) { r.base.color = hex; if (S.mood !== 'feral') r.e.set({ color: hex }); } },
    // 'move': the kind's own move (a pounce, a roll...); 'hop': its flames leap up, flaring; else each flame's act
    act(name = 'move') { if (name === 'move') rig.act && rig.act(); else if (name === 'hop') spirits.forEach(r => { r.e.jump(1); r.e.act('flare'); }); else spirits.forEach(r => r.e.act(name)); },
    setMood(m) {
      S.mood = m;
      for (const r of spirits) { const b = r.base, calm = Object.fromEntries(calmKeys.map(k => [k, b[k]]));
        if (m === 'feral') r.e.set({ ...calm, ...wild, color: FERAL });
        else if (m === 'content') r.e.set({ ...calm, flicker: b.flicker * 0.35, sway: b.sway * 0.5, speed: b.speed * 0.6, blobs: 0, heat: Math.min(1, b.heat + 0.25) });
        else r.e.set(calm); }
    },
    tick(t, dt = 1 / 60, camera = null) {
      dt = Math.min(dt, 0.05); bl.begin(); rl.begin();
      rig.tick(t, dt);
      root.updateMatrixWorld(true);
      for (const r of spirits) {
        // the velocity the flame feels, in its own facing (it streams back when the patron runs)
        const h = rig.spiritVel ? rig.spiritVel(r) : S.heading, c2 = Math.cos(h), s2 = Math.sin(h), k = S.drag / r.g.scale.x;
        r.e.drive((S.vel.x * c2 - S.vel.y * s2) * k, (S.vel.x * s2 + S.vel.y * c2) * k);
        r.e.tick(t, dt, camera);
      }
      bl.end(); rl.end();
    },
  };
  p.tick(0, 0);
  return p;
}
