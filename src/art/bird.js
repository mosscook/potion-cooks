// The Bird (Moss, 2026-12-23: "Change to owl shape, still ultra low poly, very minimal impressionistic"; it was the
// Overseer, then the UFO, and its id is still 'overseer'): a small round owl, the player's spirit riding as its head in
// front of a pale face disc with two ear tufts, four big feather panels a wing, and one long streamer of a tail feather
// that trails, waves and twirls behind it. One clay mesh (ClayBuf) rebuilt each frame, one draw call, plus the spirit.
//
// How the wings work (Moss: "a simple, economic implementation ... so that it looks cool and kind of realistic"). A wing
// is one arm bone and four panels, all driven by ONE clock. What makes it read as a wing is the order things move in:
//   lag      the shoulder leads; each panel further out follows a little later, and each panel's tip later still, so
//            the beat rolls out along the wing and the tips bend the other way from the stroke
//   stroke   the way down is broad, a little longer, with the panels pressed together; on the way up the wing folds in
//            and the panels turn open like blinds and let the air through
//   when     it beats to climb, to pick up speed and to hover; cruising, it glides on spread wings with a few beats now
//            and then; diving and twirling, it tucks them in
//   wind     a small flutter on every tip, more the faster it goes
//   steering it banks into a turn, the inner wing drawn in and the tips twisted against each other
//   hover    the body swings up, the head stays level and looks ahead, and the wings tread slowly up and down
// The tail is a chain of points in the world pulled along by its root (verlet, a dozen of them), drawn as a ribbon.
//
// A player's own Bird is drawn in full. The others get `lite` (Moss: "a simpler model/physics that other players see"):
// fewer facets, fewer points a feather, a tail that only follows, and a mesh rebuilt 20 times a second.
//
// Everything here is visual: it reads the Bird's sim state (sim/bird.js, sim/claw.js) and never changes it.
//
//   const o = makeBird({ spirit: inkOpts }, AVATARS.overseer, { lite });   scene.add(o.root);
//   each frame: o.update(view, dt, t, camera, groundY)
//      view: { x, y, z, vx, vy, vz, heading, speed, yawRate, accel, twirl, perch, claw, carry, daze }   y: its feet
//   o.head -> the ink spirit (name tags); o.lite (settable); o.body: where its middle is, in the world; o.dispose()
//   o.pose: the blends being drawn { hover, tuck, perch, pitch, beat }, for tests and the viewer
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { ClayBuf, PAL } from './claymesh.js';
import { clawDrop } from '../sim/claw.js';

export const BIRD_DEFAULTS = {
  size: 0.88,       // everything
  girth: 0.36,      // the body's radius (it is about 3 of these long)
  span: 1.32,       // feather length
  wide: 0.47,       // feather width
  tail: 3.4,        // the streamer's length
  head: 0.62,       // the spirit's height
  back: 0xa99dd8, belly: 0xf6f0ff,                      // the body, along the back and the breast
  quill: 0x9186c4, vane: 0xe9e2fb, pale: 0xfffbff,      // a feather from its root outward (its tip takes the spirit's colour)
  disc: 0xf3e4d2, discDeep: 0x7d72ae, foot: PAL.trim, claw: 0xfff1cc,
  spirit: { color: 0x9ff5e6 },
};

const TAU = Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// the beat: 1 at the top of the stroke, -1 at the bottom; the way down (c from 0 to pi) takes a little longer
const wave = c => Math.cos(c - 0.32 * Math.sin(c));

// the four panels of a wing, inner to outer: at: where along the arm; out / in: which way it points spread and folded
// (radians round from straight out toward the tail); len and wide: shares of span and wide
const PANELS = [
  { at: 0.12, out: 1.5, in: 1.56, len: 0.72, wide: 1.12 },
  { at: 0.62, out: 1.06, in: 1.5, len: 0.94, wide: 1.1 },
  { at: 1, out: 0.6, in: 1.44, len: 1.12, wide: 1 },
  { at: 1, out: 0.1, in: 1.36, len: 1.08, wide: 0.8 },
];
// a feather's outline: how far along, and half its width there. The last is its point
const FEATHER = { full: [[0, 0.3], [0.38, 0.5], [0.8, 0.46], [1, 0]], lite: [[0, 0.34], [0.7, 0.5], [1, 0]] };
// the body from tail to neck: how far along (girths), radius (girths)
const EGG = { full: [[-1.75, 0], [-1.35, 0.4], [-0.7, 0.82], [0, 1], [0.7, 0.93], [1.2, 0.62], [1.35, 0.4]], lite: [[-1.7, 0], [-0.8, 0.8], [0.2, 1], [1.05, 0.72], [1.35, 0.4]] };

export function makeBird(opts = {}, cfg = {}, { lite = false } = {}) {
  const o = { ...BIRD_DEFAULTS, ...opts, spirit: { ...BIRD_DEFAULTS.spirit, ...(opts.spirit || {}) } };
  const K = (cfg.scale ?? 1) * o.size, g = o.girth, spiritCol = new THREE.Color(o.spirit.color ?? 0x9ff5e6);
  const root = new THREE.Group(); root.name = 'bird';
  const cb = new ClayBuf(1200); root.add(cb.mesh);
  const rgb = (hex, mixTo = null, k = 0) => { const c = new THREE.Color(hex); if (mixTo) c.lerp(new THREE.Color(mixTo), k); return [c.r, c.g, c.b]; };
  const C = { quill: rgb(o.quill), vane: rgb(o.vane), pale: rgb(o.pale), tip: rgb(o.pale, spiritCol, 0.78), eye: rgb(spiritCol, 0xffffff, 0.15), disc: rgb(o.disc), deep: rgb(o.discDeep, spiritCol, 0.25) };

  // the spirit is the head
  const headMount = new THREE.Group(); root.add(headMount);
  const ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true, eye: true });
  const inkTop = Math.max(0.2, ink.body.F.tip?.[1] || 0.5), hs = o.head / inkTop, rB = ink.body.F.rB || 0.1, rH = Math.max(0.14, rB * hs);
  headMount.scale.setScalar(hs * K); headMount.add(ink.root); ink.root.position.set(0, -rB, 0);

  // ---- the pose, eased from frame to frame
  const A = { hover: 1, tuck: 0, perch: 0, pitch: 0.9, bank: 0, amp: 0.5, clock: 0, roll: 0, brake: 0, steer: 0, look: 0, feet: 1, glide: 0, rest: 0, spun: -1 };
  const rig = new THREE.Matrix4(), bodyM = new THREE.Matrix4(), wingM = new THREE.Matrix4(), M1 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const v3 = new THREE.Vector3(), neck = new THREE.Vector3(), rump = new THREE.Vector3(), eN = new THREE.Vector3();
  // ---- the body: an egg along z, tail to neck, dark along the back
  function egg(L) {
    const S = L ? 5 : 7;
    cb.grad(-g * 0.5, o.belly, g * 0.75, o.back); cb.open(S);
    for (const [z, r] of L ? EGG.lite : EGG.full) cb.ring(0, r * g * 0.06, z * g, 1, 0, 0, 0, 1, 0, r * g, r * g * 0.96, Math.PI / 2);
  }
  // ---- the face disc behind the head: a shallow dish, notched at the brow, with a tuft over each side
  function disc(L) {
    const n = L ? 8 : 12, R = Math.max(g * 0.8, rH * 1.42), z = -rH * 0.6, pt = a => { const up = Math.cos(a), r = R * (1 + 0.1 * Math.abs(Math.sin(a)) - 0.16 * Math.pow(Math.max(0, up), 10)); return [Math.sin(a) * r, up * r * 0.96, z + R * 0.16]; };
    for (let i = 0; i < n; i++) {
      const a = pt(i / n * TAU), b = pt((i + 1) / n * TAU);
      cb.rgb(C.deep); cb.v(0, 0, z - R * 0.12); cb.rgb(C.disc, i % 2 ? 1 : 0.92); cb.v(a[0], a[1], a[2]); cb.v(b[0], b[1], b[2]);
    }
    for (const s of [1, -1]) {   // the tufts, leaning back a little as it flies
      const p = pt(s * 0.24), q = pt(s * 0.86), lean = 0.1 + A.glide * 0.16;
      cb.rgb(C.disc); cb.v(p[0], p[1] - 0.02, p[2]); cb.v(q[0], q[1] - 0.02, q[2]); cb.rgb(C.tip); cb.v(s * R * 0.78, R * 1.52, z - lean * R);
      cb.rgb(C.deep, 1.1); cb.v(q[0], q[1] - 0.02, q[2]); cb.rgb(C.disc); cb.v(p[0] * 0.9, p[1] * 0.7, p[2] - R * 0.34); cb.rgb(C.tip); cb.v(s * R * 0.78, R * 1.52, z - lean * R);
    }
  }

  // ---- a wing, in its own frame: x out to the side s, y up, z ahead, from the shoulder
  function wing(s, t, L) {
    const c = A.clock, fold0 = Math.max(A.tuck * 0.86, A.perch), amp = A.amp * (1 - fold0);
    const up = Math.max(0, -Math.sin(c - 0.35)) * amp;                      // on the way up
    const inner = clamp(A.steer * s, 0, 1);                                 // the wing on the inside of the turn draws in
    const fold = clamp(fold0 + up * 0.36 + inner * 0.22 * (1 - A.hover), 0, 1);
    const D = lerp(lerp(0.16, 0.1, A.hover) + A.brake * 0.28, -1.12, A.perch) - A.tuck * 0.32;   // how it is held: a shallow V; tucked, along the body; perched, hung down the sides
    const flapAt = lag => D + amp * (0.72 * wave(c - lag) + 0.06);
    const f0 = flapAt(0), sweep = lerp(-0.34, 0.95, fold), arm = o.span * 0.46 * (1 - fold * 0.42);
    // the arm: a slim taper from the shoulder to the wrist
    const wx = s * Math.cos(f0) * Math.cos(sweep) * arm, wy = Math.sin(f0) * Math.cos(sweep) * arm, wz = -Math.sin(sweep) * arm;
    cb.grad(-0.1, o.vane, 0.12, o.back); cb.capsule(0, 0, 0, g * 0.34, wx, wy, wz, g * 0.17, L ? 3 : 4, false, true, 0.2);
    const F = L ? FEATHER.lite : FEATHER.full, wind = 0.02 + 0.055 * A.glide + A.brake * 0.07;
    PANELS.forEach((p, i) => {
      const lag = 0.2 + i * 0.27, f = flapAt(lag), a = lerp(p.out - A.brake * 0.12 * (i > 1 ? 1 : 0) - A.hover * 0.08 * i, p.in, fold), ca = Math.cos(a), sa = Math.sin(a), cf = Math.cos(f), sf = Math.sin(f);
      const len = o.span * p.len * lerp(1, 0.86, fold) * lerp(1, 0.74, A.perch), w = o.wide * p.wide * lerp(1, 0.8, fold);
      // d: along the feather, e: across it (toward the front), n: out of the wing's top
      const nx = -s * sf, ny = cf;
      // the blinds: shut on the way down, open on the way up; steering twists the tips against each other; treading
      // water, the blade leans into each stroke
      const tw = up * 0.75 * (0.4 + i * 0.2) + A.steer * s * 0.22 * (i / 3) * (1 - fold0) + A.hover * amp * 0.3 * Math.sin(c - lag) + A.brake * 0.35 * (1 - fold0) + 0.05 * i;
      const ct = Math.cos(tw), st = Math.sin(tw);
      const dx = s * cf * ca, dy = sf * ca, dz = -sa, ex = s * cf * sa * ct + nx * st, ey = sf * sa * ct + ny * st, ez = ca * ct;
      // its tip trails the stroke, hangs a little, and flutters
      const bend = amp * 0.42 * Math.sin(c - lag - 0.35) - 0.05 + wind * Math.sin(t * (9 + i * 1.7) + i * 2.1 + s) + 0.03 * Math.sin(t * 1.7 + i + s * 2);
      const rx = wx * p.at, ry = wy * p.at + 0.004 * i, rz = wz * p.at, shade = 1 - 0.07 * (i % 2);
      let lx = 0, ly = 0, lz = 0, qx = 0, qy = 0, qz = 0, lc = null;
      F.forEach(([k, h], j) => {
        const b = bend * k * k * len, mx = rx + dx * len * k + nx * b, my = ry + dy * len * k + ny * b, mz = rz + dz * len * k, hw = h * w;
        const ax = mx + ex * hw * 0.9, ay = my + ey * hw * 0.9, az = mz + ez * hw * 0.9, bx = mx - ex * hw * 1.1, by = my - ey * hw * 1.1, bz = mz - ez * hw * 1.1;
        const col = j === 0 ? C.quill : j === F.length - 1 ? C.tip : j === 1 && !L ? C.vane : C.pale;
        if (j) {
          cb.rgb(lc, shade); cb.v(lx, ly, lz); cb.v(qx, qy, qz); cb.rgb(col, shade); cb.v(ax, ay, az);
          if (h > 0) { cb.rgb(lc, shade); cb.v(qx, qy, qz); cb.rgb(col, shade); cb.v(bx, by, bz); cb.v(ax, ay, az); }
        }
        lx = ax; ly = ay; lz = az; qx = bx; qy = by; qz = bz; lc = col;
      });
    });
  }

  // ---- feet: tucked back in flight, let down to hover, perch, grab and carry
  function feet() {
    const d = A.feet; cb.flat(o.foot);
    for (const s of [1, -1]) {
      const hx = s * g * 0.42, hy = lerp(0.36, 0.26, d) * 1, hz = lerp(-g * 0.9, -0.02, d), fx = s * g * 0.42, fy = lerp(0.3, 0, d), fz = lerp(-g * 1.7, 0.04, d);
      cb.stick([hx, hy + 0.06, hz], [fx, fy, fz], 0.03, 0.022);
      for (const [ax, az] of [[-0.05, 0.12], [0.06, 0.11], [0, -0.09]]) cb.stick([fx, fy, fz], [fx + ax, fy - 0.02 * d - 0.03 * (1 - d), fz + lerp(az * 0.6 - 0.05, az, d)], 0.022, 0.012);
    }
  }

  // ---- the claw: a cord from between its feet with a pincher on the end (sim/claw.js says how far down)
  function claw(v, groundY, t) {
    if (!v.claw) return;
    const drop = clawDrop(v, groundY, 0.12), tip = -drop + 0.34, grip = v.claw.st === 'down' ? 0.9 : 0.2, sway = Math.sin(t * 2.2) * 0.05 * Math.min(1, drop / 4);
    cb.flat(o.claw, 0.35); cb.stick([0, 0.3, 0], [sway, tip, 0], 0.018);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5, x = Math.sin(a), z = Math.cos(a), r = 0.1 + grip * 0.16, e = 0.03 + grip * 0.1; cb.stick([sway, tip, 0], [sway + x * r, tip - 0.17, z * r], 0.024); cb.stick([sway + x * r, tip - 0.17, z * r], [sway + x * e, tip - 0.34, z * e], 0.024, 0.012); }
  }

  // ---- the streamer: points in the world, dragged along by the rump
  const NT = 13, TP = Array.from({ length: NT }, () => new THREE.Vector3()), TQ = Array.from({ length: NT }, () => new THREE.Vector3()), last = new THREE.Vector3(), now = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3();
  let tailOn = false;
  // rootAt: where it is tied on, in the world; away: which way it leaves the body
  function streamer(rootAt, away, dt, t, groundY, L) {
    const n = L ? 7 : NT, seg = o.tail * K / (n - 1);
    if (!tailOn || last.distanceTo(rootAt) > 6 || streamer.n !== n) { for (let i = 0; i < n; i++) { TP[i].copy(rootAt).addScaledVector(away, i * seg); TQ[i].copy(TP[i]); } last.copy(rootAt); tailOn = true; streamer.n = n; }
    const twirl = A.roll ? 1 : 0, H = 1 / 60, steps = L ? 1 : clamp(Math.round(dt / H), 1, 4), h = L ? Math.min(dt, 0.05) : dt / steps;
    for (let k = 1; k <= steps; k++) {
      now.lerpVectors(last, rootAt, k / steps); TP[0].copy(now); TQ[0].copy(now);
      TP[1].copy(now).addScaledVector(away, seg); TQ[1].copy(TP[1]);   // its quill sticks straight out
      for (let i = 2; i < n; i++) {
        const p = TP[i], q = TQ[i], u = i / (n - 1), ph = t * (2 + twirl * 9) - i * (L ? 1.1 : 0.55);
        if (!L) {   // it keeps some of its own motion, sinks slowly, and a slow corkscrew runs down it
          const keep = Math.pow(0.03, h); const mx = (p.x - q.x) * keep, my = (p.y - q.y) * keep, mz = (p.z - q.z) * keep; q.copy(p); p.x += mx; p.y += my; p.z += mz;
        }
        dir.subVectors(TP[i - 1], TP[i - 2]).normalize(); side.set(-dir.z, 0, dir.x); if (side.lengthSq() < 0.04) side.set(1, 0, 0); side.normalize(); lift.crossVectors(side, dir);
        const amp = (0.6 + twirl * 1.6) * u * h * (L ? 2.2 : 1);
        p.addScaledVector(side, Math.cos(ph) * amp).addScaledVector(lift, Math.sin(ph) * amp); p.y -= (0.28 + A.hover * 0.5) * h;
        const fl = groundY + 0.08; if (p.y < fl) p.y = fl;
      }
      for (let r = 0; r < (L ? 1 : 2); r++) for (let i = 2; i < n; i++) {   // each point stays a link's length from the one before
        dir.subVectors(TP[i], TP[i - 1]); const d = dir.length() || 1; dir.multiplyScalar(1 / d);
        side.subVectors(TP[i - 1], TP[i - 2]).normalize(); dir.addScaledVector(side, 0.3 - 0.16 * i / n).normalize();   // (springy near the body, loose at the end)
        TP[i].copy(TP[i - 1]).addScaledVector(dir, seg);
      }
    }
    last.copy(rootAt);
    // the ribbon: broad where it leaves the body, slim, then a leaf-shaped eye in the spirit's colour at its end
    let lc = null; const P0 = v3, W = eN, pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0]; side.set(1, 0, 0).applyMatrix4(M1.extractRotation(rig));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); dir.subVectors(TP[Math.min(n - 1, i + 1)], TP[Math.max(0, i - 1)]).normalize();
      side.addScaledVector(dir, -side.dot(dir)); if (side.lengthSq() < 1e-4) side.set(1, 0, 0).addScaledVector(dir, -dir.x); side.normalize(); lift.crossVectors(dir, side);
      const tw = u * (0.9 * Math.sin(t * 1.3 - u * 5) + A.roll * 1.5 + 0.5), hw = K * (i === n - 1 ? 0 : 0.055 + 0.1 * Math.pow(1 - u, 2.2) + 0.13 * smooth((u - 0.7) / 0.2)), glow = smooth((u - 0.72) / 0.12);
      W.copy(side).multiplyScalar(Math.cos(tw) * hw).addScaledVector(lift, Math.sin(tw) * hw); P0.copy(TP[i]).sub(root.position);
      const col = u > 0.78 ? C.eye : u > 0.55 ? C.tip : i < 2 ? C.vane : C.pale;
      // creased along its middle, so it shows from the side as well
      const cr = hw * 0.55, a = [P0.x + W.x, P0.y + W.y, P0.z + W.z], b = [P0.x - W.x, P0.y - W.y, P0.z - W.z], c = [P0.x, P0.y, P0.z];
      if (hw > 0) { W.cross(dir).multiplyScalar(cr / hw); c[0] += W.x; c[1] += W.y; c[2] += W.z; }
      if (i) {
        cb.g0 = cb.g1 = glow * 0.6;
        for (const [p, q] of [[pa, a], [pb, b]]) {
          cb.rgb(lc); cb.v(...p); cb.v(...pc); cb.rgb(col); cb.v(...c);
          if (hw > 0) { cb.rgb(lc); cb.v(...p); cb.rgb(col); cb.v(...c); cb.v(...q); }
        }
      }
      lc = col; for (let k = 0; k < 3; k++) { pa[k] = a[k]; pb[k] = b[k]; pc[k] = c[k]; }
    }
  }

  const api = { root, head: ink, opts: o, lite, body: new THREE.Vector3(), pose: A };
  let since = 1, held = 0;
  api.update = (v, dt, t, cam, groundY = 0) => {
    const L = api.lite; since += dt; held += dt;
    root.position.set(v.x, v.y, v.z);
    const sp = v.speed || Math.hypot(v.vx || 0, v.vz || 0), all = Math.hypot(sp, v.vy || 0), e = Math.min(dt, 0.1);
    // ---- which way of flying, eased
    const perched = v.perch ? 1 : 0, dive = clamp((-(v.vy || 0) - 2.5) / 4, 0, 1), rise = clamp((v.vy || 0) / 4, 0, 1), rolling = !!v.twirl || (A.spun >= 0 && A.spun < 1);
    A.perch += (perched - A.perch) * damp(perched ? 5 : 8, e);
    A.hover += ((perched ? 1 : 1 - smooth((all - 1.2) / 4)) - A.hover) * damp(3.2, e);
    A.glide += (smooth((all - 3) / 7) - A.glide) * damp(4, e);
    A.tuck += (Math.max(rolling ? 1 : 0, dive * 0.72) - A.tuck) * damp(rolling ? 12 : 5, e);
    A.brake += (clamp(-(v.accel || 0) / 9 - 0.12, 0, 1) * (rolling || perched ? 0 : 1) - A.brake) * damp(5, e);
    A.steer += (clamp((v.yawRate || 0) / 2.4, -1, 1) - A.steer) * damp(5, e);
    A.feet += (Math.max(perched, A.hover * 0.8, v.carry || v.claw ? 1 : 0) - A.feet) * damp(5, e);
    // the body: along the way it flies; hovering or braking, it swings up
    const path = Math.atan2(v.vy || 0, Math.max(2.5, sp)) * 0.85;
    A.pitch += (lerp(clamp(path + 0.1 + A.brake * 0.6, -1.05, 0.9), perched ? 1.18 : 1.02, A.hover) - A.pitch) * damp(4.5, e);
    A.bank += (clamp(-(v.yawRate || 0) * 0.36, -0.75, 0.75) * (1 - A.hover * 0.6) - A.bank) * damp(4, e);
    // ---- the beat: how deep and how fast. Cruising it glides, with a few beats every few seconds
    A.rest += e; const bout = smooth((Math.sin(A.rest * 1.15) - 0.45) / 0.3) * (1 - dive);
    const push = clamp((v.accel || 0) / 7, 0, 1), want = perched ? 0 : Math.max(lerp(0.06, 0.85, A.hover), rise * 0.95, push * 0.9, bout * 0.62, v.carry ? 0.9 : 0);
    A.amp += (want - A.amp) * damp(3.6, e);
    A.clock = (A.clock + e * lerp(lerp(6.2, 8.2, Math.max(rise, push)), 4.3, A.hover) * (v.daze ? 1.8 : 1)) % (TAU * 8);
    // the twirl: two whole turns about the way it flies, quick in and slow out
    // (on its own clock: online, other players' twirls arrive only ten times a second)
    if (rolling && A.spun < 0) A.spun = 0; else if (!rolling && A.spun >= 1) A.spun = -1;
    if (A.spun >= 0) { A.spun = Math.min(1, A.spun + e / (cfg.twirl?.time || 0.85)); A.roll = TAU * 2 * (1 - (1 - A.spun) ** 2); if (A.spun >= 1) A.roll = 0; }
    // ---- where everything is
    const beat = wave(A.clock), bob = -0.075 * A.amp * beat * (1 - A.perch), high = lerp(0.52, 0.5, A.hover);
    E.set(0, v.heading || 0, 0); rig.makeRotationFromEuler(E);
    E.set((v.daze ? Math.sin(t * 9) * 0.25 : 0) + Math.sin(t * 0.9) * 0.02 * (1 - A.perch), 0, A.bank + A.roll + (v.daze ? Math.sin(t * 7.3) * 0.5 : 0) + Math.sin(t * 0.7 + 1) * 0.025 * (1 - A.perch));
    M1.makeRotationFromEuler(E); M1.setPosition(0, high + bob, 0); rig.multiply(M1); rig.multiply(M1.makeTranslation(0, -high, 0)); rig.scale(v3.setScalar(K));   // it rolls about its own middle, not its feet
    bodyM.makeRotationX(-A.pitch).setPosition(0, high, 0);
    neck.set(0, g * 0.06, g * 1.22).applyMatrix4(bodyM); rump.set(0, g * 0.1, -g * 1.45).applyMatrix4(bodyM);
    // ---- the head: level whatever the body does (it leads, and it stays steady); hovering, it tips down to look ahead
    A.look += (lerp(clamp(-path * 0.5, -0.35, 0.45), perched ? 0.1 : 0.2, A.hover) - A.look) * damp(5, e);
    v3.set(0, rH * lerp(0.35, 0.5, A.hover), rH * lerp(1, 0.6, A.hover)).add(neck).applyMatrix4(rig); headMount.position.copy(v3);
    E.set(A.look, 0, 0); M1.makeRotationFromEuler(E); Q.setFromRotationMatrix(M1.premultiply(wingM.extractRotation(rig))); headMount.quaternion.copy(Q);
    api.body.set(0, high, 0).applyMatrix4(rig).add(root.position);
    { const k = 0.1 / Math.max(0.3, hs * K), h = v.heading || 0, lx = (v.vx || 0) * Math.cos(h) - (v.vz || 0) * Math.sin(h), lz = (v.vx || 0) * Math.sin(h) + (v.vz || 0) * Math.cos(h);
      ink.drive(clamp(-lx * k, -2, 2), clamp(lz * k, -2, 2)); }
    ink.tick(t, dt, cam);
    if (L && since < 0.05) return;   // the light one's mesh is rebuilt 20 times a second (it still moves every frame)
    since = 0; const hdt = held; held = 0;
    // ---- the clay
    cb.begin();
    let from = 0; egg(L); cb.moved(from, bodyM);
    from = cb.n; disc(L); E.set(A.look * 0.6 - 0.12, 0, 0); M1.makeRotationFromEuler(E).setPosition(0, neck.y + rH * lerp(0.35, 0.5, A.hover) + rH * 0.35, neck.z + rH * lerp(1, 0.6, A.hover)); cb.moved(from, M1);
    // the wings hang from the shoulders but stay nearer level than the body does, until they fold
    const wp = A.pitch * lerp(lerp(0.55, 0.16, A.hover), 1, Math.max(A.perch, A.tuck));
    for (const s of [1, -1]) { from = cb.n; wing(s, t, L); v3.set(s * g * 0.72, g * 0.42, g * 0.55).applyMatrix4(bodyM); wingM.makeRotationX(-wp).setPosition(v3); cb.moved(from, wingM); }
    feet(); cb.moved(0, rig);
    claw(v, groundY, t);
    v3.set(0, lerp(0.05, -0.45, A.hover), -1).applyMatrix4(M1.extractRotation(rig)).normalize(); const away = lift.copy(v3).clone(); rump.applyMatrix4(rig).add(root.position);
    streamer(rump, away, Math.min(hdt, 0.1), t, groundY, L);
    cb.g0 = cb.g1 = 0; cb.end();
  };
  api.tris = () => cb.tris;
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}
