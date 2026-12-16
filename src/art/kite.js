// The Kite (Moss, 2026-12-16): the player's spirit flying as a little diamond kite on a string tied to the cafe's back.
// The kite lies nearly flat, nose a little up (Moss, 2026-12-16), and the spirit rides upright on top where the two
// spars cross. It dips its nose as it speeds up, lifts it as it slows, and banks into a drift or a turn. A short bridle
// under it meets the string, a tail of bows streams out behind, and a small halo in the spirit's colour is all the light
// it makes. The string sags while there is slack and pulls straight at full length.
// Everything here is visual: it reads the Kite's sim state (src/sim/kite.js).
//
//   const k = makeKite({ spirit: inkOpts });   scene.add(k.root);
//   each frame: k.update(view, dt, t, camera, anchor)    view: { x, y, z, vx, vz, yawRate, taut }, anchor: { x, y, z }
//   k.head -> the ink spirit (name tags); k.dispose()
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { halo } from './assets.js';
import { makeBatch } from './batch.js';

export const KITE_DEFAULTS = {
  size: 1.0,          // the diamond's height from the cross to its tip below, about (the whole kite is ~1.7 tall)
  tilt: 0.22,         // the sail's nose-up tilt at rest, from flat (radians)
  pitch: 0.05,        // nose down per unit of forward speed (and up when it slows: accel)
  bank: 0.07,         // roll per unit of sideways drift (and into turns)
  head: 0.5,          // the spirit's height at the cross
  tail: 7,            // bows on the tail
  frame: 0xfff1cc,    // spars, rim, bridle and string
  string: 0xd8c8a0,
  sail: 0x07080b,     // the dark sail between the lines (so the far side hides)
  light: 2.6,         // the halo round the spirit: its little light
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

export function makeKite(opts = {}) {
  const o = { ...KITE_DEFAULTS, ...opts, spirit: { ...KITE_DEFAULTS.spirit, ...(opts.spirit || {}) } };
  const s = o.size, col = new THREE.Color(o.spirit.color ?? 0x9ff5e6);
  const root = new THREE.Group(); root.name = 'kite';
  // rig: turned the way the kite faces (+z forward), pitched and banked by its motion. sail: the diamond laid nearly flat
  // in it, nose (TOP) forward and a little up, its +y side (where the seams are) facing the sky.
  const rig = new THREE.Group(); root.add(rig);
  const sailGroup = new THREE.Group(); sailGroup.rotation.set(Math.PI / 2 - o.tilt, Math.PI, 0); rig.add(sailGroup); sailGroup.updateMatrix();
  const inRig = (p, out = new THREE.Vector3()) => out.set(...p).applyMatrix4(sailGroup.matrix);   // a sail point in rig space
  const TOP = [0, 0.7 * s, 0], BOT = [0, -1.0 * s, 0], L = [-0.5 * s, 0.12 * s, 0], R = [0.5 * s, 0.12 * s, 0], X = [0, 0.12 * s, 0];
  {
    const B = makeBatch();
    B.line([TOP, R, BOT, L], o.frame, { loop: true });          // the rim
    B.line([TOP, BOT], o.frame).line([L, R], o.frame);          // the two spars, crossing where the spirit rides
    // the sail's panels, a shade of the spirit's colour picked out along the seams
    const seam = col.clone().multiplyScalar(0.55).getHex();
    for (const [a, b] of [[TOP, R], [R, BOT], [BOT, L], [L, TOP]]) B.line([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.004], [X[0], X[1], -0.004]], seam);
    const sail = new THREE.BufferGeometry(), sailG = sailGroup;
    sail.setAttribute('position', new THREE.Float32BufferAttribute([...TOP, ...L, ...X, ...TOP, ...X, ...R, ...X, ...L, ...BOT, ...X, ...BOT, ...R].map((v, i) => i % 3 === 2 ? 0.01 : v), 3));   // just under the frame
    B.fill(sail, o.sail);
    sailG.add(B.build());
  }
  const cross = inRig(X);
  const glow = halo(col, o.light, 0.5); glow.position.set(cross.x, cross.y + o.head * 0.6, cross.z); rig.add(glow);   // its little light
  // the spirit upright on the cross
  const ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true, eye: true });
  const inkTop = Math.max(0.2, ink.body.F.tip?.[1] || 0.5), headMount = new THREE.Group();
  headMount.scale.setScalar(o.head / inkTop); headMount.position.set(cross.x, cross.y + 0.02, cross.z); headMount.add(ink.root); rig.add(headMount);
  // bridle (rig space: under the sail), string and tail (root space: unrotated, so world offsets from the kite)
  const bridle = lineBuf(6, o.frame, 0.9); rig.add(bridle.obj);
  const KNOT = [cross.x, cross.y - 0.55 * s, cross.z - 0.05 * s];
  bridle.begin(); for (const p of [TOP, BOT, X]) { const q = inRig(p); bridle.v(q.x, q.y, q.z); bridle.v(...KNOT); } bridle.end();
  const SEG = 28, string = lineBuf(SEG * 2, o.string, 0.85); root.add(string.obj);
  const tail = lineBuf(o.tail * 6 + 2, o.frame, 0.9), bows = lineBuf(o.tail * 4, col.getHex()); root.add(tail.obj, bows.obj);

  const knot = new THREE.Vector3(), bot = new THREE.Vector3(), tmp = new THREE.Vector3();
  let roll = 0, pitch = 0;
  const api = { root, head: ink, opts: o };
  api.update = (v, dt, t, cam, anchor) => {
    root.position.set(v.x, v.y, v.z);
    // face the way it faces; nose down into forward speed (up as it slows), bank into a sideways drift or a turn,
    // and wobble a little on the breeze
    const h = v.heading || 0, sh = Math.sin(h), ch = Math.cos(h), vx = v.vx || 0, vz = v.vz || 0;
    const fwd = vx * sh + vz * ch, side = vx * ch - vz * sh;   // along the heading, and toward the rig's +x
    const cl = (x, m) => Math.max(-m, Math.min(m, x));
    pitch += (cl(fwd * o.pitch + (v.accel || 0) * o.pitch * 0.6, 0.4) - pitch) * damp(3, dt);
    roll += (cl(-(side * o.bank + (v.yawRate || 0) * 0.2), 0.55) - roll) * damp(3, dt);
    rig.rotation.set(0, 0, 0); rig.rotateY(h); rig.rotateX(pitch + Math.sin(t * 1.3) * 0.04); rig.rotateZ(roll + Math.sin(t * 0.9 + 1) * 0.06);
    glow.material.opacity = 0.42 + Math.sin(t * 4.7) * 0.05 + Math.sin(t * 10.3) * 0.03;
    ink.drive(0, 0); ink.tick(t, dt, cam);
    rig.updateMatrix();
    // the string: from the bridle's knot down to the cafe, sagging while slack, straight at full length
    knot.set(...KNOT).applyMatrix4(rig.matrix);
    const ex = anchor.x - v.x, ey = anchor.y - v.y, ez = anchor.z - v.z, len = Math.hypot(ex - knot.x, ey - knot.y, ez - knot.z);
    const taut = Math.max(0, Math.min(1, v.taut ?? 0)), sag = (1 - taut * taut) * len * 0.12 + len * 0.01;
    string.begin();
    let px = knot.x, py = knot.y, pz = knot.z;
    for (let i = 1; i <= SEG; i++) {
      const u = i / SEG, x = knot.x + (ex - knot.x) * u, z = knot.z + (ez - knot.z) * u;
      const y = knot.y + (ey - knot.y) * u - sag * 4 * u * (1 - u) + Math.sin(t * 2.2 + u * 9) * 0.04 * (1 - taut) * Math.sin(u * Math.PI);
      string.v(px, py, pz); string.v(x, y, z); px = x; py = y; pz = z;
    }
    string.end();
    // the tail: streams away from the string and droops, waving; a bow tied on every link
    inRig(BOT, bot).applyMatrix4(rig.matrix);
    const dx = -sh, dz = -ch, wx = -dz, wz = dx;   // out behind it, and across
    tail.begin(); bows.begin();
    let qx = bot.x, qy = bot.y, qz = bot.z;
    for (let i = 1; i <= o.tail; i++) {
      const u = i / o.tail, w = Math.sin(t * 3.1 - i * 0.9) * 0.22 * u;
      const x = bot.x + dx * u * 2.1 * s + wx * w, y = bot.y - u * 0.8 * s - u * u * 0.4 * s, z = bot.z + dz * u * 2.1 * s + wz * w;
      tail.v(qx, qy, qz); tail.v(x, y, z);
      const b = 0.09 * s; tmp.set(wx * b, 0, wz * b);   // a bow: a little X across the tail
      bows.v(x - tmp.x, y - b, z - tmp.z); bows.v(x + tmp.x, y + b, z + tmp.z);
      bows.v(x - tmp.x, y + b, z - tmp.z); bows.v(x + tmp.x, y - b, z + tmp.z);
      qx = x; qy = y; qz = z;
    }
    tail.end(); bows.end();
  };
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}
