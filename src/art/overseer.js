// The Overseer (Moss, 2026-12-16): a little hot air balloon. The player's spirit rides in a thimble carriage and its
// flame is what fills and lifts the big orb balloon above it, glowing through the envelope in the spirit's colour.
// Under the thimble hangs a single-line pincher claw on its cable: it lowers to the ground to place a tower, pour
// brew in (repair, upgrade) or pluck one back up (salvage), then reels back in.
// The carriage swings a little behind the balloon as it drifts, and the whole balloon breathes and bobs. Straight
// below, a ring on the ground marks where the claw would reach, so a player looking down always knows the spot.
// Everything here is visual: it reads the Overseer's sim state (src/sim/overseer.js).
//
//   const o = makeOverseer({ spirit: inkOpts }, AVATARS.overseer);   scene.add(o.root);
//   each frame: o.update(view, dt, t, camera, groundY)     view: { x, y, z, vx, vz, heading, speed, yawRate }
//   o.reach() lowers the claw once; o.head -> the ink spirit (name tags); o.setRing(color, on); o.dispose()
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { halo } from './assets.js';
import { makeBatch } from './batch.js';

export const OVERSEER_DEFAULTS = {
  balloon: 1.25,    // envelope radius
  lift: 2.35,       // envelope centre above the thimble
  gores: 10,        // vertical seams round the envelope
  thimble: 0.32,    // carriage radius at the rim
  head: 0.5,        // spirit height in the thimble
  cable: 0.9,       // claw cable when reeled in
  color: 0xfff1cc,  // ropes, rim and claw
  metal: 0x9ab4bc,  // the thimble
  spirit: { color: 0x9ff5e6 },
};

const TAU = Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
// a line buffer rebuilt each frame: begin(), v(x, y, z) pairs, end()
function lineBuf(max, color, opacity = 1) {
  const P = new Float32Array(max * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })); obj.frustumCulled = false;
  let n = 0;
  return { obj, begin() { n = 0; }, v(x, y, z) { if (n < max) { P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; n++; } }, end() { g.setDrawRange(0, n); g.attributes.position.needsUpdate = true; } };
}

export function makeOverseer(opts = {}, cfg = {}) {
  const o = { ...OVERSEER_DEFAULTS, ...opts, spirit: { ...OVERSEER_DEFAULTS.spirit, ...(opts.spirit || {}) } };
  const K = cfg.scale ?? 1, spiritCol = new THREE.Color(o.spirit.color ?? 0x9ff5e6);
  const root = new THREE.Group(); root.name = 'overseer';
  const rig = new THREE.Group(); root.add(rig); rig.scale.setScalar(K);   // leans with the drift; the ring stays flat
  // ---- the balloon: an orb of seams round a soft glow from the flame below
  const env = new THREE.Group(); env.position.y = o.lift; rig.add(env);
  {
    const B = makeBatch(), R = o.balloon, mouth = 0.28;
    const at = (a, v) => { const lat = -Math.PI / 2 + v * Math.PI, r = R * Math.cos(lat) * (v < 0.25 ? 0.75 + v : 1), y = R * Math.sin(lat); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let i = 0; i < o.gores; i++) {   // seams, from the mouth up over the crown
      const a = i / o.gores * TAU, pts = [];
      for (let k = 0; k <= 12; k++) { const v = 0.12 + k / 12 * 0.88; pts.push(at(a, v)); }
      B.line(pts, o.color);
    }
    for (const v of [0.3, 0.55, 0.8]) { const pts = []; for (let i = 0; i < 20; i++) pts.push(at(i / 20 * TAU, v)); B.line(pts, o.color, { loop: true }); }   // hoops
    const ring = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ring.push([Math.cos(a) * mouth, -R * 0.93, Math.sin(a) * mouth]); } B.line(ring, o.color, { loop: true });   // the mouth
    B.wire(new THREE.IcosahedronGeometry(R * 0.985, 1), 0x000000, 0x05070a, { s: [1, 1, 1] });   // a dark skin so the far seams hide
    env.add(B.build());
  }
  const inner = halo(spiritCol, o.balloon * 3.2, 0.32); env.add(inner);   // the flame's light inside the envelope
  const flameUp = halo(spiritCol, 0.9, 0.7); flameUp.position.y = 1.05; rig.add(flameUp);   // the flame licking up into the mouth
  // ---- ropes from the mouth to the thimble rim, and the thimble itself (a little dimpled cup)
  const ropes = lineBuf(16, o.color, 0.8); rig.add(ropes.obj);
  {
    const B = makeBatch(), T = o.thimble;
    const cup = new THREE.CylinderGeometry(T, T * 0.82, T * 1.25, 10, 2, true); cup.translate(0, -T * 0.55, 0);
    B.wire(cup, o.metal, 0x05070a);
    const base = new THREE.CircleGeometry(T * 0.82, 10); base.rotateX(Math.PI / 2); base.translate(0, -T * 1.17, 0); B.wire(base, o.metal, 0x05070a);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) {   // the dimples of a thimble
      const a = (i + (r % 2) * 0.5) / 10 * TAU, y = -T * (0.25 + r * 0.32), rr = T * (1 - r * 0.06) + 0.004;
      B.line([[Math.cos(a) * rr, y + 0.025, Math.sin(a) * rr], [Math.cos(a + 0.12) * rr, y - 0.025, Math.sin(a + 0.12) * rr]], o.metal);
    }
    rig.add(B.build());
  }
  // the spirit sits in the thimble, its flame rising toward the balloon's mouth
  const ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true, eye: true });
  const inkTop = Math.max(0.2, ink.body.F.tip?.[1] || 0.5), headMount = new THREE.Group();
  headMount.scale.setScalar(o.head / inkTop); headMount.position.y = -o.thimble * 0.35; headMount.add(ink.root); rig.add(headMount);
  // ---- the claw: one cable line and a two-tine pincher, lowered in world space straight down
  const claw = lineBuf(24, o.color); root.add(claw.obj);
  // ---- the ground ring under it
  const ringPts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU; ringPts.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b)); }
  const ringGeo = new THREE.BufferGeometry(); ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const ring = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: spiritCol, transparent: true, opacity: 0.85 })); root.add(ring);
  const ringIn = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: spiritCol, transparent: true, opacity: 0.4 })); ringIn.scale.setScalar(0.35); root.add(ringIn);

  let swayX = 0, swayZ = 0, reachT = -1;
  const api = { root, head: ink, opts: o };
  api.reach = () => { reachT = 0; };
  api.update = (v, dt, t, cam, groundY = 0) => {
    root.position.set(v.x, v.y, v.z);
    // the carriage trails the balloon a little as it drifts (and swings back when it stops)
    const h = v.heading || 0, ch = Math.cos(h), sh = Math.sin(h);
    const fwd = (v.vx || 0) * sh + (v.vz || 0) * ch, side = (v.vx || 0) * ch - (v.vz || 0) * sh;
    swayX += (Math.max(-0.3, Math.min(0.3, fwd * 0.045)) - swayX) * damp(2.5, dt);
    swayZ += (Math.max(-0.3, Math.min(0.3, -side * 0.045 + (v.yawRate || 0) * 0.05)) - swayZ) * damp(2.5, dt);
    rig.rotation.set(0, 0, 0); rig.rotateY(h); rig.rotateX(swayX + Math.sin(t * 0.9) * 0.025); rig.rotateZ(swayZ + Math.sin(t * 0.7 + 1) * 0.025);
    const breathe = 1 + Math.sin(t * 1.4) * 0.02; env.scale.set(breathe, 1 / breathe, breathe);
    inner.material.opacity = 0.26 + Math.sin(t * 5.3) * 0.05 + Math.sin(t * 11.7) * 0.03;
    flameUp.scale.setScalar(0.8 + Math.sin(t * 9) * 0.12); flameUp.position.y = 0.95 + Math.sin(t * 6) * 0.05;
    ink.drive(0, 0); ink.tick(t, dt, cam);
    // ropes: four lines from the thimble rim up to the balloon's mouth
    ropes.begin();
    const T = o.thimble, mouthY = o.lift - o.balloon * 0.93;
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4; ropes.v(Math.cos(a) * T, 0.02, Math.sin(a) * T); ropes.v(Math.cos(a) * 0.28, mouthY, Math.sin(a) * 0.28); }
    ropes.end();
    // claw: reeled in, or lowering to the ground, gripping, and reeling back up
    const gy = groundY - v.y + 0.05, top = -o.thimble * 1.17 * K, rest = top - o.cable * K;
    let tipY = rest, open = 0.5 + Math.sin(t * 1.2) * 0.1;
    if (reachT >= 0) {
      reachT += dt;
      const down = 0.45, hold = 0.25, up = 0.6, k = reachT < down ? reachT / down : reachT < down + hold ? 1 : 1 - (reachT - down - hold) / up;
      const e = k * k * (3 - 2 * k); tipY = rest + (gy + 0.55 - rest) * e;
      open = reachT < down ? 0.9 : reachT < down + hold ? 0.1 : 0.25;
      if (reachT > down + hold + up) reachT = -1;
    }
    claw.begin();
    claw.v(0, top, 0); claw.v(0, tipY, 0);
    const L = 0.32 * K;
    for (const s of [-1, 1]) {   // two tines: out, then hooked back in
      const kx = s * (0.08 + open * 0.16) * K, ky = tipY - L * 0.55, ex = s * (0.03 + open * 0.06) * K, ey = tipY - L;
      claw.v(0, tipY, 0); claw.v(kx, ky, 0); claw.v(kx, ky, 0); claw.v(ex, ey, 0);
    }
    claw.v(-0.06 * K, tipY + 0.04, 0); claw.v(0.06 * K, tipY + 0.04, 0);   // the knuckle
    claw.end();
    ring.position.y = ringIn.position.y = gy;
    ring.rotation.y = t * 0.6; ringIn.rotation.y = -t * 0.9; ring.scale.setScalar(0.9 + Math.sin(t * 3) * 0.06);
  };
  api.setRing = (color, on = true) => { ring.visible = ringIn.visible = on; if (color != null) { ring.material.color.set(color); ringIn.material.color.set(color); } };
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}
