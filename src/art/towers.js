// The Bird's towers and the winged seeds they come from (sim/towers.js; Moss, 2026-12-23: "Stone/fiber like the bots but
// sleek, aerodynamic, and ethereal not creepy/odd", "pupa look like maple style winged seeds with some key visual
// foreshadowing elements of their deployed form", "fit together more as a group and more simple geometry").
//
// One family: a smooth seed of grey violet stone with glowing runes on it (one a level), and long cream fibre blades like
// a maple key's. As a pupa it is a stone nut on one long blade, with a hint of what is inside; opened, the same nut and
// blades have unfolded into the tower. The shape in between is drawn by one number, m: 0 pupa .. 1 open.
//
//             the hint on the seed               opened
//   kettle    a stub of a spout                  a round pot with a spout that turns to whom it squirts, a blade arched
//                                                over it for a handle, and a white band that sinks as its tank empties
//   net       a blade cut into a lattice         a canopy of triangles in triangles on six low stakes, the seed its keystone
//   beacon    a crystal at its tip               a slim spire between two upright blades, a beam of light rising from the crystal
//   scout     a hoop round the nut               three blades spinning like a rotor round a glowing eye, in a soft halo
//
//   const t = makeTower(kind, { color });   scene.add(t.root);     color: its player's spirit (a beacon's beam, runes)
//   each frame: t.update(state, dt, time, { radius, tank, open }, y)   state: the sim's tower; y: where its foot is now
//   t.aim(x, z) turns the spout; t.hit() shakes it; t.shape(): 0 pupa .. 1 open, as drawn; t.dispose()
//
//   const s = makeSeeds({ color });   the pupae flying round one Bird, all in one mesh; scene.add(s.root)
//   each frame: s.update([{ kind, st, lvl }], at, vel, dt, time)    at: the Bird's middle, vel: its speed; st as in seedOf()
//
// Everything is clay (claymesh.js): one draw call a tower, one for all the seeds round a Bird, one for a beam.
import * as THREE from 'three';
import { halo } from './assets.js';
import { ClayBuf } from './claymesh.js';
import { BEND } from './paper.js';

export const TOWER_TINT = { kettle: 0xeaf6ff, net: 0x9ff0d0, beacon: 0xffd98a, scout: 0x9fc8ff };   // each kind's own light (the buttons wear it too)
const STONE_LOW = 0x5f5a86, STONE_TOP = 0xb9b2d6, FIBRE_ROOT = 0xc9bfa6, FIBRE = 0xfff3da, GREY = 0x6b6f80;
const TAU = Math.PI * 2, KINDS = Object.keys(TOWER_TINT);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rgb = (hex, to = null, k = 0) => { const c = new THREE.Color(hex); if (to != null) c.lerp(new THREE.Color(to), k); return [c.r, c.g, c.b]; };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const C = { root: rgb(FIBRE_ROOT), fibre: rgb(FIBRE), white: [1, 1, 1], tint: Object.fromEntries(KINDS.map(k => [k, rgb(TOWER_TINT[k])])), tip: Object.fromEntries(KINDS.map(k => [k, rgb(FIBRE, TOWER_TINT[k], 0.7)])) };

// a maple key's blade: a stiff front edge, a full trailing one. From b out along the bearing az, tilted up el, curling up
// by curl on the way, rolled about its own length; lattice leaves out every other facet
const LEAD = [0.1, 0.13, 0.15, 0.13, 0], TRAIL = [0.14, 0.62, 0.95, 0.8, 0], AT = [0, 0.28, 0.58, 0.84, 1];
function blade(cb, kind, b, az, el, curl, len, w, roll = 0, lattice = false) {
  if (len < 0.03) return;
  let [x, y, z] = b, s0 = 0, A = null, B = null, col = null; const sa = Math.sin(az), ca = Math.cos(az), cr = Math.cos(roll), sr = Math.sin(roll);
  for (let i = 0; i < AT.length; i++) {
    const e = el + curl * AT[i], ce = Math.cos(e), se = Math.sin(e), st = (AT[i] - s0) * len; s0 = AT[i];
    x += sa * ce * st; y += se * st; z += ca * ce * st;
    // across it: level at no roll, else turned toward its own upper side
    const ux = ca * cr - sa * se * sr, uy = ce * sr, uz = -sa * cr - ca * se * sr, f = LEAD[i] * w, g = -TRAIL[i] * w;
    const a = [x + ux * f, y + uy * f, z + uz * f], d = [x + ux * g, y + uy * g, z + uz * g], c = i === 0 ? C.root : i > 2 ? C.tip[kind] : C.fibre;
    if (i) {
      if (lattice && i < AT.length - 1) {   // three triangles standing on the edge, the ones between them left out
        const m0 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], m1 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2];
        cb.rgb(col).v(...A); cb.v(...m0); cb.rgb(c).v(...a); cb.rgb(col).v(...m0); cb.v(...B); cb.rgb(c).v(...m1); cb.rgb(col).v(...B); cb.rgb(c).v(...d); cb.v(...m1);
      } else { cb.rgb(col).v(...A); cb.v(...B); cb.rgb(c).v(...a); if (i < AT.length - 1) { cb.rgb(col).v(...B); cb.rgb(c).v(...d); cb.v(...a); } }
    }
    A = a; B = d; col = c;
  }
}
// a stone lathe: rings [y, radius] from the bottom up
function stone(cb, rings, sides = 6, x = 0, z = 0) {
  cb.grad(rings[0][0], STONE_LOW, rings.at(-1)[0], STONE_TOP, 0); cb.open(sides);
  rings.forEach(([y, r], i) => cb.ring(x, y, z, 1, 0, 0, 0, 0, 1, r, r, (i % 2) * Math.PI / sides));
}
// runes round the stone, one a level, facing outward at height y
function runes(cb, n, y, r, col, glow, s = 0.075) {
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.62, x = Math.sin(a), z = Math.cos(a), px = x * r, pz = z * r;
    cb.rgb(col, 1, glow); cb.quad([px, y + s * 1.5, pz], [px + z * s, y, pz - x * s], [px, y - s * 1.5, pz], [px - z * s, y, pz + x * s]); }
  cb.g0 = cb.g1 = 0;
}

// ---- each kind, from pupa (m 0) to open (m 1), standing on y 0 (a scout: round the origin)
//   o: { t, lvl, spin, yaw, tank (0..1), radius, live (0 broken .. 1), rune: [r, g, b], jolt }
const DRAW = {
  kettle(cb, m, o) {
    const e = smooth(m), big = lerp(0.62, 1, e), y0 = lerp(0, 0.1, e), P = [[0, 0.12], [0.16, 0.36], [0.44, 0.42], [0.72, 0.28], [0.88, 0.13], [0.98, 0]].map(([y, r]) => [y0 + y * big, r * big]);
    stone(cb, P);
    if (o.tank > 0.01) {   // the white brew showing through, as high as it stands in the tank
      const top = y0 + (0.14 + 0.5 * o.tank) * big, rAt = y => { for (let i = 1; i < P.length; i++) if (y <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return 0; };
      cb.rgb(C.white, 1, 0.55).open(6); for (const y of [y0 + 0.12 * big, (y0 + 0.12 * big + top) / 2, top]) cb.ring(0, y, 0, 1, 0, 0, 0, 0, 1, rAt(y) * 1.13 + 0.015, rAt(y) * 1.13 + 0.015); cb.g0 = cb.g1 = 0;
    }
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), k = lerp(0.42, 1, e) * big, at = (f, y) => [s * f, y0 + y * big, c * f];   // the spout
    cb.grad(0.3, STONE_LOW, 1.1, STONE_TOP); cb.tube([at(0.3 * k, 0.42), at(0.62 * k, 0.5), at(0.78 * k, 0.42 + 0.36 * k), at(0.95 * k, 0.42 + 0.56 * k)], [0.13 * big, 0.055 * big], 5, 'open');
    for (let i = 0; i < 3 && e > 0.05; i++) { const a = i / 3 * TAU + 0.5; cb.flat(STONE_LOW); cb.stick([Math.sin(a) * 0.22, 0.2, Math.cos(a) * 0.22], [Math.sin(a) * 0.42 * e, 0, Math.cos(a) * 0.42 * e], 0.05, 0.03); }
    blade(cb, 'kettle', [-s * lerp(0, 0.3, e), y0 + lerp(0.8, 0.55, e) * big, -c * lerp(0, 0.3, e)], o.yaw + Math.PI, lerp(0.3, 1.0, e), lerp(0.25, 2.1, e), lerp(1.7, 1.35, e), lerp(0.62, 0.4, e), lerp(0, 0.1, e));   // the wing, arched over for a handle
    runes(cb, o.lvl, y0 + 0.62 * big, 0.36 * big, o.rune, o.live * 0.9, 0.06);
  },
  net(cb, m, o) {
    const e = smooth(m), R = o.radius * e, H = lerp(0.1, (1.05 + o.radius * 0.16) * lerp(0.55, 1, o.live), e), s = lerp(0.62, 0.5, e), y = lerp(0, H - 0.18, e);
    stone(cb, [[0, 0], [0.16, 0.3], [0.42, 0.36], [0.68, 0.24], [0.86, 0]].map(([v, r]) => [y + v * s, r * s]));
    runes(cb, o.lvl, y + 0.46 * s, 0.38 * s, o.rune, o.live * 0.9, 0.05);
    blade(cb, 'net', [0, y + 0.6 * s, 0], Math.PI, lerp(0.3, 0.9, e), 0.3, lerp(1.7, 0.6, e), lerp(0.66, 0.22, e), 0, true);
    if (e < 0.03) return;
    // the canopy: six big triangles from the keystone to the rim, each cut into triangles in triangles (Sierpinski's),
    // laid over a dome; it breathes in the wind, and shivers when somebody walks into it
    const deep = o.lvl > 1 ? 3 : 2, rim = 0.34, N = 6, V = (u, a0, a1, v) => {   // u: out from the middle, v: along the rim
      const x = u * lerp(Math.sin(a0), Math.sin(a1), v) * R, z = u * lerp(Math.cos(a0), Math.cos(a1), v) * R, d = Math.hypot(x, z) / R;
      const w = Math.sin(o.t * 1.6 + x * 1.3 + z) * 0.03 + Math.sin(o.t * 26 + d * 9) * 0.07 * o.jolt; return [x, lerp(H, rim * o.live + 0.04, d * d) + w * d, z, d]; };
    const put = p => { cb.rgb(mix3(C.fibre, C.tint.net, smooth((p[3] - 0.35) / 0.65)), lerp(0.62, 1, o.live), 0.28 * o.live); cb.v(p[0], p[1], p[2]); };
    for (let k = 0; k < N; k++) {
      const a0 = k / N * TAU, a1 = (k + 1) / N * TAU, pt = (i, j) => V((i + j), a0, a1, i + j ? j / (i + j) : 0);   // i, j: shares of the two sides
      (function cut(i, j, s, d) { if (!d) { put(pt(i, j)); put(pt(i + s, j)); put(pt(i, j + s)); return; } const h = s / 2; cut(i, j, h, d - 1); cut(i + h, j, h, d - 1); cut(i, j + h, h, d - 1); })(0, 0, 1, deep);
      const f = V(1, a0, a1, 0); cb.flat(STONE_TOP); cb.stick([f[0] * 1.02, 0, f[2] * 1.02], [f[0], f[1] + 0.12, f[2]], 0.06, 0.035);
    }
  },
  beacon(cb, m, o) {
    const e = smooth(m), k = lerp(0.62, 1, e), tall = lerp(0.75, 1.5, e);
    stone(cb, [[0, lerp(0.02, 0.2, e)], [0.16, 0.3], [0.4, 0.26], [0.72, 0.14], [1, 0.08]].map(([y, r]) => [y * k * tall, r * k]));
    runes(cb, o.lvl, 0.3 * k * tall, 0.32 * k, o.rune, o.live * 0.9, 0.055);
    const y = k * tall + lerp(0.12, 0.26, e) + Math.sin(o.t * 1.7) * 0.03 * e, r = lerp(0.12, 0.17, e), h = lerp(0.2, 0.32, e), a = o.t * 0.8;   // the crystal
    cb.rgb(mix3(C.tint.beacon, o.rune, 0.35), lerp(0.5, 1, o.live), 0.9 * o.live).open(4); cb.ring(0, y - h, 0, 1, 0, 0, 0, 0, 1, 0); cb.ring(0, y, 0, 1, 0, 0, 0, 0, 1, r, r, a); cb.ring(0, y + h, 0, 1, 0, 0, 0, 0, 1, 0); cb.g0 = cb.g1 = 0;
    blade(cb, 'beacon', [0, 0.34 * k, lerp(0, -0.18, e)], Math.PI, lerp(0.1, 1.2, e), lerp(0.25, 0.5, e), lerp(1.7, 1.75, e), lerp(0.6, 0.44, e), lerp(0, 0.2, e));
    blade(cb, 'beacon', [0, 0.34 * k, lerp(0, 0.18, e)], 0, lerp(0.5, 1.2, e), lerp(0.25, 0.5, e), lerp(0, 1.45, e), lerp(0.1, 0.4, e), lerp(0, -0.2, e));
  },
  scout(cb, m, o) {
    const e = smooth(m), s = lerp(0.62, 0.8, e);
    stone(cb, [[-0.42, 0], [-0.26, 0.2], [0.02, 0.33], [0.26, 0.22], [0.42, 0]].map(([y, r]) => [y * s, r * s]));
    cb.rgb(C.tint.scout, 1, 0.9); cb.ball(Math.sin(o.yaw) * 0.24 * s, -0.05, Math.cos(o.yaw) * 0.24 * s, 0.13 * s, 5, 0.13 * s, 0.13 * s, 2); cb.g0 = cb.g1 = 0;   // its eye, looking where it goes
    const H = lerp(0.44, 0.6, e) * s, tilt = 0.35 + Math.sin(o.t * 1.3) * 0.1, hoop = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU, y = Math.sin(a) * Math.sin(tilt) * H; hoop.push([Math.cos(a) * H, y, Math.sin(a) * Math.cos(tilt) * H]); }
    cb.rgb(o.rune, 1, 0.6); cb.wire(hoop, 0.028); cb.g0 = cb.g1 = 0;
    for (let i = 0; i < 3; i++) blade(cb, 'scout', [0, 0.36 * s, 0], Math.PI + i * TAU / 3 + o.spin, lerp(0.3, 0.12, e), 0.25, i ? 1.25 * e : lerp(1.7, 1.25, e), i ? lerp(0.1, 0.42, e) : lerp(0.6, 0.42, e), -0.18);
  },
};

const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), Q = new THREE.Quaternion();
const place = (x, y, z, rx, ry, rz, s) => M.compose(P3.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S3.setScalar(s));

// a beam of light rising from a beacon: a tall see-through prism that fades out upward, seen through any haze
const BEAM_H = 60;
function makeBeam(color) {
  const g = new THREE.CylinderGeometry(1.5, 0.22, BEAM_H, 7, 6, true); g.translate(0, BEAM_H / 2, 0);
  const u = { uCol: { value: new THREE.Color(color) }, uK: { value: 0 }, uBend: BEND };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uBend; varying float vH; void main() { vH = position.y / ${BEAM_H.toFixed(1)}; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uK; varying float vH; void main() { float a = floor((1.0 - vH) * 6.0 + 0.6) / 6.0; gl_FragColor = vec4(uCol * a * a * uK, 1.0); }' }));
  m.frustumCulled = false; m.renderOrder = 2; m.userData.k = u.uK; return m;
}

export function makeTower(kind, { color = 0x9ff5e6 } = {}) {
  const root = new THREE.Group(); root.name = 'tower-' + kind;
  const cb = new ClayBuf(kind === 'net' ? 3200 : 700), rune = rgb(color, 0xffffff, 0.2); root.add(cb.mesh);
  const big = kind === 'scout' ? 1 : kind === 'net' ? 1 : 1.35, tint = cb.mesh.material.color;
  const glow = kind === 'scout' ? halo(TOWER_TINT.scout, 3, 0.3) : kind === 'beacon' ? halo(TOWER_TINT.beacon, 2, 0.6) : null; if (glow) root.add(glow);
  const beam = kind === 'beacon' ? makeBeam(new THREE.Color(color).lerp(new THREE.Color(TOWER_TINT.beacon), 0.3)) : null; if (beam) { root.add(beam); beam.position.y = 1.7 * big; }
  const grey = new THREE.Color(GREY), white = new THREE.Color(0xffffff), o = { t: 0, lvl: 1, spin: 0, yaw: 0, tank: 1, radius: 2.6, live: 1, rune, jolt: 0 };
  let m = 0, aim = null, slump = 0, hitT = 0, turn = 0, since = 9;
  const api = { root, kind, shape: () => m };
  api.aim = (x, z) => { aim = Math.atan2(x - root.position.x, z - root.position.z); };
  api.hit = (k = 0.35) => { hitT = Math.max(hitT, k); };
  api.update = (s, dt, t, st = {}, y = s.y) => {
    root.position.set(s.x, y, s.z);
    const falling = s.fall > 0, want = falling ? 0 : 1 - clamp((s.open || 0) / (st.open || 0.8), 0, 1);
    m += clamp(want - m, -dt * 3, dt * 3);
    slump += ((s.broken ? 1 : 0) - slump) * (1 - Math.exp(-6 * dt)); hitT = Math.max(0, hitT - dt);
    turn += dt * (falling ? 13 : lerp(9, kind === 'scout' ? (s.left > 0 ? 9 : 4) : 0, m)) * (m < 1 || kind === 'scout' ? 1 : 0);
    if (beam) { beam.visible = m > 0.9 && slump < 0.5; beam.userData.k.value = smooth((m - 0.9) * 10) * (0.34 + Math.sin(t * 1.9) * 0.05) * (s.met ? 0.45 : 1); }   // (fainter once the cafe has been there)
    if (glow) { glow.position.y = kind === 'beacon' ? 1.8 * big * m : 0; glow.material.opacity = ((kind === 'scout' ? 0.26 : 0.42) + Math.sin(t * 2.3) * 0.12) * (1 - slump) * lerp(0.4, 1, m); }
    since += dt; if (m >= 1 && !hitT && slump < 0.01 && kind !== 'scout' && since < 0.06) return;   // standing quietly: some 15 cuts a second will do
    since = 0;
    const goal = kind === 'scout' ? s.h : aim ?? s.h; o.yaw += Math.atan2(Math.sin(goal - o.yaw), Math.cos(goal - o.yaw)) * Math.min(1, dt * 6 + (m < 0.2 ? 1 : 0));
    Object.assign(o, { t, lvl: s.lvl, live: 1 - slump, tank: s.broken ? 0 : clamp((s.tank || 0) / (st.tank || 1), 0, 1), radius: st.radius || 2.6, spin: kind === 'scout' ? turn * m : 0, jolt: hitT / 0.35 });
    tint.copy(white).lerp(grey, slump * 0.8);
    cb.begin(); DRAW[kind](cb, m, o);
    // the seed hangs tilted under its wing and spins down like a maple key; rooted, it stands up straight
    const shake = hitT > 0 && kind !== 'net' ? Math.sin(t * 70) * 0.05 : 0, tip = (1 - smooth(m)) * 0.35;
    cb.moved(0, place(shake, kind === 'scout' ? 0 : lerp(0.15, 0, m), 0, tip + slump * (kind === 'net' ? 0 : 0.42), kind === 'scout' ? 0 : (1 - m) * turn, slump * (kind === 'net' ? 0 : 0.2), big * lerp(0.62, 1, smooth(m))));
    cb.end();
  };
  api.tris = () => cb.tris;
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); if (x.material?.dispose) x.material.dispose(); });
  return api;
}

export function makeSeeds({ color = 0x9ff5e6 } = {}) {
  const root = new THREE.Group(); root.name = 'seeds'; const cb = new ClayBuf(1500), rune = rgb(color, 0xffffff, 0.2); root.add(cb.mesh);
  const at = KINDS.map(() => ({ p: new THREE.Vector3(), k: 0 })), want = new THREE.Vector3(); let on = false, since = 9;
  const api = { root };
  api.update = (list, body, vel, dt, t) => {
    const sp = Math.hypot(vel.x, vel.y, vel.z), any = list.some(s => s.st === 'ready' || s.st === 'mend') || at.some(a => a.k > 0.02); root.visible = any; if (!any) { on = false; return; }
    if (!on || root.position.distanceTo(body) > 8) for (const a of at) a.p.set(0, 0, 0); else for (const a of at) a.p.add(root.position).sub(body);   // they live round the Bird, but don't move with it: they catch up
    on = true; root.position.copy(body);
    KINDS.forEach((kind, i) => {
      const a = at[i], s = list.find(q => q.kind === kind), w = t * 0.9 + i / KINDS.length * TAU, r = 1.8 + Math.sin(t * 0.7 + i * 2) * 0.15, back = Math.min(1.1, sp * 0.1) / (sp || 1);
      a.k += ((s?.st === 'ready' ? 1 : s?.st === 'mend' ? 0.5 : 0) - a.k) * (1 - Math.exp(-6 * dt));
      want.set(Math.cos(w) * r - vel.x * back, -0.1 + Math.sin(t * 1.4 + i * 1.7) * 0.35 - vel.y * back, Math.sin(w) * r - vel.z * back); a.p.lerp(want, 1 - Math.exp(-7 * dt));
      if (a.p.length() > 3) a.p.setLength(3);
    });
    since += dt; if (since < 0.03) return; since = 0;
    cb.begin();
    KINDS.forEach((kind, i) => {
      const a = at[i], s = list.find(q => q.kind === kind); if (a.k < 0.03) return;
      const from = cb.n; DRAW[kind](cb, 0, { t, lvl: s?.lvl || 1, spin: 0, yaw: 0, tank: s?.st === 'mend' ? 0 : 1, radius: 1, live: s?.st === 'mend' ? 0.2 : 1, rune, jolt: 0 });
      cb.moved(from, place(a.p.x, a.p.y, a.p.z, 0.5 + Math.sin(t * 1.9 + i) * 0.3, t * (2.4 + i * 0.3) + i * 2, Math.sin(t * 1.3 + i * 2) * 0.35, 0.4 * a.k));
    });
    cb.end();
  };
  api.spot = kind => at[KINDS.indexOf(kind)].p.clone().add(root.position);
  api.tris = () => cb.tris;
  api.dispose = () => { cb.g.dispose(); cb.mesh.material.dispose(); };
  return api;
}

// a kettle's squirt: a bright arc of white brew from its spout to each spirit it hit, a burst of drops where it lands.
// All of them share one clay mesh
export function makeMists(scene) {
  const live = [], cb = new ClayBuf(600); cb.mesh.visible = false; scene.add(cb.mesh);
  return {
    add(from, tos) { for (const to of tos) { const puff = halo(0xffffff, 0.9, 0.6); puff.position.set(to.x, to.y, to.z); scene.add(puff); live.push({ a: { x: from.x, y: from.y, z: from.z }, b: { ...to }, puff, t: 0 }); } },
    step(dt) {
      if (!live.length) { cb.mesh.visible = false; return; }
      cb.begin(); cb.mesh.visible = true;
      for (let i = live.length - 1; i >= 0; i--) {
        const m = live[i], { a, b } = m; m.t += dt; const k = m.t / 0.55;
        if (k >= 1) { scene.remove(m.puff); live.splice(i, 1); continue; }
        // a slug of brew running along the arc, thinning as it goes, then drops flying off
        const up = 0.8 + Math.hypot(b.x - a.x, b.z - a.z) * 0.09, at = u => [lerp(a.x, b.x, u), lerp(a.y, b.y, u) + up * 4 * u * (1 - u), lerp(a.z, b.z, u)], head = Math.min(1, k * 2.2), tail = Math.max(0, k * 2.2 - 0.7);
        cb.flat(0xffffff, 0.8); if (tail < 1) cb.tube([0, 0.25, 0.5, 0.75, 1].map(u => at(lerp(tail, head, u))), u => 0.03 + 0.06 * u, 4);
        if (head >= 1) { const q = (k * 2.2 - 1) / 1.2; for (let j = 0; j < 5; j++) { const w = j / 5 * TAU + a.x, r = q * 0.9; cb.ball(b.x + Math.cos(w) * r, b.y + 0.2 + q * 1.2 - q * q * 1.6, b.z + Math.sin(w) * r, 0.08 * (1 - q), 4, 0.08 * (1 - q), 0.08 * (1 - q), 2); } }
        m.puff.material.opacity = 0.6 * clamp((k - 0.4) * 5, 0, 1) * (1 - k); m.puff.scale.setScalar(0.9 + k);
      }
      cb.end();
    },
  };
}
