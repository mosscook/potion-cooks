// The UFO (the Overseer until Moss renamed it, 2026-12-18), in two forms that morph into each other (Moss: "Glider/
// bird/blimp thing for flying/traveling around", "Ufo/cloud thing for tower/action mode"):
//
//   glide  a plump little blimp of a bird: a spindle body, the player's spirit riding on its back, white feathered
//          wings that flap when it climbs or hovers and spread flat when it glides, a two-feather tail and a cream beak.
//   tower  a cloud UFO: the same body flattened into a saucer, the spirit sitting in its hatch on top inside a cream
//          collar, a ring of cloud puffs round the rim, a row of warm lights underneath, and the single-line pincher
//          claw hanging on its cable. Straight below, a ring on the ground marks where the claw would reach.
//
// The morph is one shape: the body's rings slide from spindle to saucer, each wing and tail feather swells and slides
// round to become one of the rim's cloud puffs (the beak becomes the front puff), the spirit slides back to the middle,
// and the lights, top puffs and claw grow in as the wings go. One clay mesh (ClayBuf) rebuilt each frame, one draw.
// Everything here is visual: it reads the UFO's sim state (src/sim/overseer.js): morph 0 = glider .. 1 = UFO.
//
//   const o = makeOverseer({ spirit: inkOpts }, AVATARS.overseer);   scene.add(o.root);
//   each frame: o.update(view, dt, t, camera, groundY)     view: { x, y, z, vx, vy, vz, heading, speed, yawRate, morph }
//   o.reach() lowers the claw once; o.head -> the ink spirit (name tags); o.setRing(color, on); o.dispose()
//   o.root.userData.morph: the shape being drawn (0..1), for tests
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { halo } from './assets.js';
import { ClayBuf, PAL } from './claymesh.js';

export const OVERSEER_DEFAULTS = {
  saucer: 1.3,      // the UFO's radius
  thick: 0.42,      // the UFO's body, top to bottom
  length: 2.5,      // the glider's body, tail to nose
  girth: 0.44,      // the glider's body radius
  span: 1.0,        // feather spacing along each wing (the wings reach about girth + 3 x 0.5 x span)
  head: 0.55,       // spirit height
  cable: 0.9,       // claw cable when reeled in
  body: 0xd3cbf2, bodyLow: 0x5a5290,   // the body, top and underside
  cloud: 0xfbf8ff, cloudLow: 0xbdb6dc, // wings and cloud puffs
  trim: PAL.trim, light: PAL.window,  // collar and beak; the UFO's underside lights
  color: 0xfff1cc,  // the claw and its cable
  spirit: { color: 0x9ff5e6 },
};

const TAU = Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// a line buffer rebuilt each frame: begin(), v(x, y, z) pairs, end() (paper look: drawn as strips, art/strips.js)
function lineBuf(max, color, opacity = 1) {
  const P = new Float32Array(max * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })); obj.frustumCulled = false;
  let n = 0;
  return { obj, begin() { n = 0; }, v(x, y, z) { if (n < max) { P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; n++; } }, end() { g.setDrawRange(0, n); g.attributes.position.needsUpdate = true; } };
}

// The feathers <-> puffs: where each sits as the glider (x, y, z, radii; flap: how much a wing beat lifts it) and the
// angle round the UFO's rim it slides to (0 = the front). Wings: 3 a side, inner to tip; then the tail; then the beak.
function featherPlan(o) {
  const out = [], g = o.girth, L = o.length, w = 0.5 * o.span;
  for (const s of [1, -1]) for (let j = 0; j < 3; j++)
    out.push({ g: [s * (g * 0.8 + 0.32 + j * w), 0.02, L * 0.0 - 0.1 - j * 0.16], r: [0.3 - j * 0.03, 0.06, 0.24 - j * 0.04], flap: (j + 1) / 3, a: s * (50 + j * 40) * Math.PI / 180, kind: 'wing' });
  for (const s of [1, -1]) out.push({ g: [s * 0.17, 0.14, -L * 0.56], r: [0.17, 0.05, 0.34], flap: 0, a: s * 165 * Math.PI / 180, kind: 'tail' });
  out.push({ g: [0, -0.04, L * 0.47], r: [0.1, 0.09, 0.16], flap: 0, a: 0, kind: 'beak' });
  return out;
}

export function makeOverseer(opts = {}, cfg = {}) {
  const o = { ...OVERSEER_DEFAULTS, ...opts, spirit: { ...OVERSEER_DEFAULTS.spirit, ...(opts.spirit || {}) } };
  const K = cfg.scale ?? 1, spiritCol = new THREE.Color(o.spirit.color ?? 0x9ff5e6);
  const root = new THREE.Group(); root.name = 'overseer'; root.userData.morph = 1;
  const rig = new THREE.Group(); root.add(rig); rig.scale.setScalar(K);   // banks and leans; the ring and claw stay level
  const cb = new ClayBuf(1600); rig.add(cb.mesh);
  const plan = featherPlan(o);
  const col = { body: new THREE.Color(o.body), low: new THREE.Color(o.bodyLow), cloud: new THREE.Color(o.cloud), cloudLow: new THREE.Color(o.cloudLow), trim: new THREE.Color(o.trim), a: new THREE.Color(), b: new THREE.Color() };
  // glows: round the spirit, and the UFO's soft beam underneath
  const glow = halo(spiritCol, 1.1, 0.4); rig.add(glow);
  const beam = halo(spiritCol, o.saucer * 2.4, 0.3); rig.add(beam);
  // the spirit rides on the glider's back / sits in the UFO's hatch
  const ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true, eye: true });
  const inkTop = Math.max(0.2, ink.body.F.tip?.[1] || 0.5), headMount = new THREE.Group();
  headMount.scale.setScalar(o.head / inkTop); headMount.add(ink.root); rig.add(headMount);
  // ---- the claw: one cable line and a two-tine pincher, lowered in world space straight down
  const claw = lineBuf(24, o.color); root.add(claw.obj);
  // ---- the ground ring under it
  const ringPts = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = (i + 1) / 24 * TAU; ringPts.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b)); }
  const ringGeo = new THREE.BufferGeometry(); ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
  const ring = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: spiritCol, transparent: true, opacity: 0.85 })); root.add(ring);
  const ringIn = new THREE.LineSegments(ringGeo, new THREE.LineBasicMaterial({ color: spiritCol, transparent: true, opacity: 0.4 })); ringIn.scale.setScalar(0.35); root.add(ringIn);
  let ringOn = true;

  // the body: NR rings along the length, each a spindle section (glider) or a saucer slice (UFO)
  const NR = 11, SIDES = 10;
  function body(m, e) {
    const L = o.length, g = o.girth, R = o.saucer, T = o.thick;
    cb.grad(-T * 0.6, col.low, lerp(g, T * 0.5, e) * 0.8, col.body); cb.open(SIDES);
    for (let i = 0; i < NR; i++) {
      const t = i / (NR - 1), s = Math.sin(Math.PI * t);
      // glider: a spindle, fuller toward the nose, its tail end lifting a little
      const gz = lerp(-L * 0.55, L * 0.45, t), gr = g * Math.pow(s, 0.62) * (0.82 + 0.3 * t), gy = Math.pow(1 - t, 3) * 0.12;
      // UFO: a lens-shaped saucer (cosine spacing so the rim is round), domed a little on top
      const uz = -R * Math.cos(Math.PI * t), ur = R * s, uv = T * 0.5 * Math.pow(s, 0.85), uy = T * 0.12 * s * s;
      const z = lerp(gz, uz, e), ru = lerp(gr, ur, e), rv = lerp(gr * 0.94, uv, e), y = lerp(gy, uy, e);
      cb.ring(0, y, z, 1, 0, 0, 0, 1, 0, ru, rv, i % 2 ? Math.PI / SIDES : 0);
    }
  }
  const A = { flap: 0, amp: 0, bank: 0, pitch: 0, swayX: 0, swayZ: 0 };
  function feathers(m, e, beat) {
    const R = o.saucer * 0.95, T = o.thick;
    plan.forEach((f, k) => {
      const v = ((k * 37) % 7) / 6;   // puffs of different sizes, some higher on the rim than others
      const ux = Math.sin(f.a) * R, uz = Math.cos(f.a) * R, uy = (k % 3 - 1) * 0.06 - T * 0.02;
      const ur = 0.26 + v * 0.12;
      const lift = f.flap * beat * Math.abs(f.g[0]);
      const x = lerp(f.g[0], ux, e), y = lerp(f.g[1] + lift, uy, e), z = lerp(f.g[2], uz, e);
      const rx = lerp(f.r[0], ur, e), ry = lerp(f.r[1], ur * 0.72, e), rz = lerp(f.r[2], ur, e);
      if (f.kind === 'beak') { col.a.copy(col.trim).lerp(col.cloudLow, e); col.b.copy(col.trim).lerp(col.cloud, e); }
      else { col.a.copy(col.cloudLow); col.b.copy(col.cloud); }
      cb.grad(y - ry, col.a, y + ry, col.b);
      cb.ball(x, y, z, rx, 6, ry, rz, 3);
    });
    if (e > 0.05) {   // three puffs heaped on the UFO's top, between the rim and the hatch
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.6, r = o.saucer * 0.6, s = 0.22 * e * (1 + (k % 2) * 0.15), y = T * 0.25 + s * 0.3;
        cb.grad(y - s, col.cloudLow, y + s, col.cloud); cb.ball(Math.sin(a) * r, y, Math.cos(a) * r, s, 6, s * 0.7, s, 3);
      }
      cb.flat(o.light, 0.9);   // the warm lights round the underside
      for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * TAU, r = o.saucer * 0.62, s = 0.085 * e; cb.ball(Math.sin(a) * r, -T * 0.38, Math.cos(a) * r, s, 4, s * 0.7, s, 2); }
    }
  }
  // the glider's wings: a flat tapered loft from the shoulder out past the feathers (it folds away into the body as
  // the UFO grows); the feathers ride along its trailing edge
  function wings(g, beat) {
    if (g < 0.02) return;
    const G = o.girth, w = 0.5 * o.span, reach = G * 0.8 + 0.32 + 2.4 * w;
    for (const s of [1, -1]) {
      cb.grad(-0.05, col.cloudLow, 0.12, col.cloud); cb.open(6);
      for (let i = 0; i <= 4; i++) {
        const u = i / 4, x = lerp(G * 0.5, reach, u) * lerp(0.4, 1, g), lift = beat * (2 * u / 3) * Math.abs(x);   // matches the feathers' lift
        const chord = lerp(0.42, 0.1, u) * g, th = lerp(0.09, 0.03, u) * g;
        cb.ring(s * x, 0.06 + lift, 0.12 - u * 0.42, 0, 0, 1, 0, 1, 0, i === 4 ? 0 : chord, i === 4 ? 0 : th);
      }
    }
  }
  // the cream collar round the spirit's seat
  function collar(sx, sy, sz, e) {
    const r = lerp(0.24, 0.34, e), pts = [];
    for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; pts.push([sx + Math.sin(a) * r, sy, sz + Math.cos(a) * r]); }
    cb.flat(o.trim); cb.tube(pts, lerp(0.05, 0.07, e), 4, 'open');
  }

  let reachT = -1, lastM = 1;
  const api = { root, head: ink, opts: o };
  api.reach = () => { reachT = 0; };
  api.update = (v, dt, t, cam, groundY = 0) => {
    root.position.set(v.x, v.y, v.z);
    const m = clamp(v.morph ?? 1, 0, 1), e = smooth(m), g = 1 - e; lastM = m; root.userData.morph = m;
    const h = v.heading || 0, ch = Math.cos(h), sh = Math.sin(h), sp = v.speed || Math.hypot(v.vx || 0, v.vz || 0);
    const fwd = (v.vx || 0) * sh + (v.vz || 0) * ch, side = (v.vx || 0) * ch - (v.vz || 0) * sh;
    // the UFO trails a little as it drifts (and swings back when it stops)
    A.swayX += (clamp(fwd * 0.045, -0.3, 0.3) - A.swayX) * damp(2.5, dt);
    A.swayZ += (clamp(-side * 0.045 + (v.yawRate || 0) * 0.05, -0.3, 0.3) - A.swayZ) * damp(2.5, dt);
    // the glider pitches with its climb and banks into its turns
    A.pitch += (clamp(Math.atan2(v.vy || 0, Math.max(2, sp)) * 0.8, -0.5, 0.5) - A.pitch) * damp(4, dt);
    A.bank += (clamp(-(v.yawRate || 0) * 0.35, -0.6, 0.6) - A.bank) * damp(3, dt);
    rig.rotation.set(0, 0, 0); rig.rotateY(h);
    rig.rotateX(lerp(-A.pitch, A.swayX, e) + Math.sin(t * 0.9) * 0.025);
    rig.rotateZ(lerp(A.bank, A.swayZ, e) + Math.sin(t * 0.7 + 1) * 0.025);
    // wing beats: quick and deep climbing or hovering, slow and shallow gliding fast; none as the UFO
    const climb = clamp((v.vy || 0) / 3, 0, 1), slow = 1 - clamp(sp / 10, 0, 1);
    A.amp += (g * clamp(0.15 + climb * 0.7 + slow * 0.55, 0, 1) - A.amp) * damp(3, dt);
    A.flap += dt * lerp(2.2, 7.5, clamp(climb + slow * 0.6, 0, 1));
    const beat = Math.sin(A.flap) * 0.42 * A.amp;
    // the clay: body, feathers / puffs, collar
    cb.begin();
    body(m, e); wings(g, beat); feathers(m, e, beat);
    const sx = 0, sy = lerp(o.girth * 0.78, o.thick * 0.38, e), sz = lerp(o.length * 0.12, 0, e);
    collar(sx, sy - 0.02, sz, e);
    cb.end();
    headMount.position.set(sx, sy - 0.06, sz); headMount.scale.setScalar(o.head / inkTop * lerp(1, 1.3, e));   // a bigger spirit in the hatch, seen from far above
    glow.position.set(sx, sy + o.head * 0.45, sz); glow.material.opacity = 0.32 + Math.sin(t * 5.3) * 0.05;
    beam.position.set(0, -o.thick * 0.9, 0); beam.material.opacity = (0.22 + Math.sin(t * 3.1) * 0.05) * e;
    ink.drive(0, 0); ink.tick(t, dt, cam);
    // claw: reeled in, or lowering to the ground, gripping, and reeling back up (the UFO's; the glider tucks it away)
    const show = m > 0.6;
    claw.obj.visible = show;
    const gy = groundY - v.y + 0.05, top = -o.thick * 0.45 * K, rest = top - o.cable * K * (show ? (m - 0.6) / 0.4 : 0);
    if (show) {
      let tipY = rest, open = 0.5 + Math.sin(t * 1.2) * 0.1;
      if (reachT >= 0) {
        reachT += dt;
        const down = 0.45, hold = 0.25, up = 0.6, k = reachT < down ? reachT / down : reachT < down + hold ? 1 : 1 - (reachT - down - hold) / up;
        tipY = rest + (gy + 0.55 - rest) * smooth(clamp(k, 0, 1));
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
    } else reachT = -1;
    ring.visible = ringIn.visible = ringOn && m > 0.5;
    ring.position.y = ringIn.position.y = gy;
    ring.material.opacity = 0.85 * smooth(clamp((m - 0.5) * 2, 0, 1)); ringIn.material.opacity = ring.material.opacity * 0.47;
    ring.rotation.y = t * 0.6; ringIn.rotation.y = -t * 0.9; ring.scale.setScalar(0.9 + Math.sin(t * 3) * 0.06);
  };
  api.setRing = (color, on = true) => { ringOn = on; ring.visible = ringIn.visible = on && lastM > 0.5; if (color != null) { ring.material.color.set(color); ringIn.material.color.set(color); } };
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}
