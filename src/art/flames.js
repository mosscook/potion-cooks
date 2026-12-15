// Spirit cafe: flame-spirit lab.
// One flame mass is head and body at once (no separate orb + tips), standing on stick-figure wire legs with bent feet.
// The shape is a handful of tapered capsules (belly, a curved main tongue, side licks) blended into one gooey
// distance field. Every renderer below draws that same field a different way, so the shape settings carry over
// when you flip technique. Coordinates: +y up, +z is the spirit's front.
import * as THREE from 'three';
import { halo, GL_NOISE } from './assets.js';

// ---------------------------------------------------------------- settings
export const FLAME_SHAPE_DEFAULTS = { height: 1, width: 1, taper: 1.1, lean: 0.25, hook: 0.3, licks: 2, lickSize: 0.5, lickLow: 0.3, lickOut: 0.2,
  around: 0, asym: 0.25, goo: 0.07, core: 0, flicker: 1, sway: 0.6, speed: 1, seed: 3 };
// [min, max, step, label, group] for sliders
export const FLAME_SHAPE_RANGES = {
  height: [0.3, 2, 0.05, 'Height', 'Body'], width: [0.6, 1.5, 0.05, 'Width', 'Body'], taper: [0.5, 2.2, 0.05, 'Taper', 'Body'],
  lean: [-1, 1, 0.05, 'Lean', 'Body'], hook: [-1, 1, 0.05, 'Tip hook', 'Body'],
  licks: [0, 6, 1, 'Side licks', 'Licks'], lickSize: [0.15, 1, 0.05, 'Lick size', 'Licks'], lickLow: [0, 1, 0.05, 'Lick height', 'Licks'],
  lickOut: [-1, 1, 0.05, 'Lick flare', 'Licks'], around: [0, 1, 0.05, 'All round', 'Licks'], asym: [0, 1, 0.05, 'Uneven', 'Licks'],
  goo: [0.02, 0.3, 0.01, 'Gooey joins', 'Fire'], core: [0, 0.8, 0.05, 'Inner flame', 'Fire'], flicker: [0, 2.5, 0.05, 'Flicker', 'Fire'],
  sway: [0, 2, 0.05, 'Sway', 'Fire'], speed: [0, 3, 0.05, 'Speed', 'Fire'], seed: [1, 99, 1, 'Seed', 'Fire'],
};
export const FLAME_LOOK_DEFAULTS = { tech: 'shell', color: 0xff8a3d, heat: 0.65, fps: 24, glow: 0.35, eye: true,
  legs: true, legLen: 0.3, stance: 0.12, foot: 0.09, knee: 0.3 };
export const FLAME_LOOK_RANGES = {
  heat: [0, 1, 0.05, 'Core heat'], glow: [0, 1, 0.05, 'Glow'], fps: [4, 60, 1, 'Frame rate'],
  legLen: [0.12, 0.6, 0.01, 'Leg length'], stance: [0.04, 0.26, 0.01, 'Stance'], foot: [0, 0.2, 0.01, 'Foot'], knee: [-0.6, 0.6, 0.05, 'Knee bend'],
};
// shape presets drawn from the reference icons
export const FLAME_SHAPES = {
  drop:   { name: 'Drop', desc: 'One round mass and a single leaning tip.', height: 0.85, width: 1, taper: 1.1, lean: 0.25, hook: 0.35, licks: 0, core: 0, around: 0, asym: 0 },
  flick:  { name: 'Flick', desc: 'A teardrop with one lick curling off the side.', height: 1, width: 1, taper: 1.1, lean: 0.35, hook: 0.45, licks: 1, lickSize: 0.55, lickLow: 0.35, lickOut: 0.3, around: 0, asym: 0.4, core: 0 },
  twin:   { name: 'Twin', desc: 'The classic icon: tall middle tip, a small lick each side.', height: 1, width: 1, taper: 1.1, lean: 0.15, hook: 0.25, licks: 2, lickSize: 0.5, lickLow: 0.3, lickOut: 0.2, around: 0, asym: 0.25, core: 0 },
  blaze:  { name: 'Blaze', desc: 'Bushy campfire: two licks stacked on each side.', height: 1.15, width: 1.05, taper: 1, lean: 0.2, hook: 0.35, licks: 4, lickSize: 0.55, lickLow: 0.2, lickOut: 0.35, around: 0.15, asym: 0.45, core: 0 },
  swoosh: { name: 'Swoosh', desc: 'Swept hard to one side like a comet.', height: 1.2, width: 0.9, taper: 1.3, lean: 0.95, hook: 0.9, licks: 1, lickSize: 0.75, lickLow: 0.15, lickOut: -0.2, around: 0, asym: 0.9, core: 0 },
  ring:   { name: 'Ring', desc: 'Licks all the way round, so it reads from every side.', height: 0.9, width: 1.05, taper: 1, lean: 0, hook: 0.1, licks: 5, lickSize: 0.45, lickLow: 0.55, lickOut: 0.3, around: 1, asym: 0.15, core: 0 },
  candle: { name: 'Candle', desc: 'Tall and slim with a curling tip.', height: 1.6, width: 0.75, taper: 0.8, lean: 0.05, hook: 0.6, licks: 0, core: 0, around: 0, asym: 0 },
};
export const FLAME_SHAPE_IDS = Object.keys(FLAME_SHAPES);

// ---------------------------------------------------------------- the shape: tapered capsules in one field
const MAXP = 32;
function seeded(seed) { let s = Math.floor(Math.abs(seed) * 7919 + 13) % 233280 || 1; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
const bez3 = (a, b, c, d, s) => { const u = 1 - s, k0 = u * u * u, k1 = 3 * u * u * s, k2 = 3 * u * s * s, k3 = s * s * s; return [0, 1, 2].map(i => k0 * a[i] + k1 * b[i] + k2 * c[i] + k3 * d[i]); };
const bez2 = (a, b, c, s) => { const u = 1 - s; return [0, 1].map(i => u * u * a[i] + 2 * u * s * b[i] + s * s * c[i]); };
function newFrame() { return { P: new Float32Array(MAXP * 8), G: new Float32Array(MAXP), n: 0, spine: [], rB: 0.3, L: 0.8, c: 0.5, piv: 0.1, k: 0.1 }; }
function spineAt(F, y, j) { // interpolate spine column j (0 x, 2 z, 3 r) at height y
  const S = F.spine; if (y <= S[0][1]) return j === 3 ? S[0][3] : S[0][j];
  for (let i = 0; i < S.length - 1; i++) if (y <= S[i + 1][1]) { const t = (y - S[i][1]) / Math.max(1e-4, S[i + 1][1] - S[i][1]); return S[i][j] + (S[i + 1][j] - S[i][j]) * t; }
  return j === 3 ? 0 : S[S.length - 1][j];
}
function bodyRadius(F, y) { const r = F.rB, b = y <= 2 * r ? Math.sqrt(Math.max(0, r * r - (y - r) * (y - r))) : 0; return Math.max(b, y > r ? spineAt(F, y, 3) : 0); }
// fill F with this instant's capsules. G[i] = 1 starts a new part; parts are blended with a smooth min, segments inside a part with a plain min.
function genPrims(s, T, F) {
  const P = F.P, G = F.G, fl = s.flicker, sw = s.sway, rnd = seeded(s.seed); let n = 0;
  const put = (a, ra, b, rb, g) => { if (n >= MAXP) return; const o = n * 8; P[o] = a[0]; P[o + 1] = a[1]; P[o + 2] = a[2]; P[o + 3] = ra; P[o + 4] = b[0]; P[o + 5] = b[1]; P[o + 6] = b[2]; P[o + 7] = rb; G[n] = g ? 1 : 0; n++; };
  const rB = 0.3 * s.width * (1 + 0.03 * fl * Math.sin(T * 3.1));
  const L = (0.3 + 0.55 * s.height) * (1 + 0.08 * fl * Math.sin(T * 6.3) + 0.04 * fl * Math.sin(T * 11.7 + 1.3));
  F.rB = rB; F.L = L; F.k = Math.max(0.02, s.goo); F.piv = rB * 0.4; F.c = s.core * (1 + 0.05 * fl * Math.sin(T * 7.7 + 2));
  put([0, rB, 0], rB, [0, rB, 0], rB, 1); // belly
  // main tongue: a cubic spine from the belly centre, leaning then hooking at the end
  const swx = sw * 0.08 * L * (Math.sin(T * 2.1) + 0.4 * Math.sin(T * 4.7 + 2)), swz = sw * 0.06 * L * Math.sin(T * 1.7 + 1);
  const p0 = [0, rB, 0], p1 = [0, rB + 0.38 * L, 0], p2 = [s.lean * 0.3 * L + swx * 0.4, rB + 0.72 * L, swz * 0.4],
    p3 = [s.lean * 0.42 * L + s.hook * 0.24 * L + swx, rB + L * (1 - 0.1 * Math.abs(s.hook)), swz];
  const K = 6; F.spine.length = 0; let prev = null, prevR = 0;
  for (let i = 0; i < K; i++) { const u = i / (K - 1), q = bez3(p0, p1, p2, p3, u), r = rB * 0.94 * Math.pow(1 - u, s.taper) + 0.012;
    F.spine.push([q[0], q[1], q[2], r]); if (prev) put(prev, prevR, q, r, i === 1); prev = q; prevR = r; }
  F.tip = F.spine[K - 1];
  // side licks: small curved horns off the flanks, first on the side away from the lean
  const nl = Math.round(s.licks), first = s.lean >= 0 ? -1 : 1, cnt = [Math.ceil(nl / 2), Math.floor(nl / 2)];
  for (let side = 0; side < 2; side++) for (let j = 0; j < cnt[side]; j++) {
    const sg = side === 0 ? first : -first, m = cnt[side], ph = rnd() * 6.28, ra = rnd(), rb = rnd(), rc = rnd();
    const k = (1 - j * 0.3) * (1 + (side ? -0.3 : 0.3) * s.asym + (ra - 0.5) * 0.6 * s.asym);
    const ls = s.lickSize * L * 0.95 * Math.max(0.15, k) * (1 + 0.12 * fl * Math.sin(T * 5.1 + ph));
    const y0 = rB * (0.45 + 1.5 * s.lickLow) + j * rB * 0.5 * (1 - s.around) + (rb - 0.5) * 0.3 * rB * s.asym;
    const ang = (sg > 0 ? 0 : Math.PI) + sg * ((j + 0.5) / m - 0.5) * Math.PI * s.around + (rc - 0.5) * 0.5 * s.asym * s.around;
    const cx = Math.cos(ang), cz = Math.sin(ang), bx = spineAt(F, y0, 0), bz = spineAt(F, y0, 2), rb0 = bodyRadius(F, y0);
    const wob = sw * 0.05 * L * Math.sin(T * 2.6 + ph);
    const q0 = [rb0 * 0.6, y0 - ls * 0.05], q1 = [rb0 + ls * 0.45, y0 + ls * 0.15], q2 = [rb0 + ls * (0.35 + 0.35 * s.lickOut) + wob, y0 + ls * 0.95];
    let pp = null, pr = 0;
    for (let i = 0; i < 4; i++) { const u = i / 3, q = bez2(q0, q1, q2, u), r = ls * 0.27 * Math.pow(1 - u, 1.1) + 0.01, w = [bx + cx * q[0], q[1], bz + cz * q[0]];
      if (pp) put(pp, pr, w, r, i === 1); pp = w; pr = r; }
  }
  F.n = n; return F;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function field(F, x, y, z, flat) {
  const P = F.P, G = F.G, k = F.k; let d = 1e9, g = 1e9;
  for (let i = 0, o = 0; i < F.n; i++, o += 8) {
    const ax = P[o], ay = P[o + 1], az = flat ? 0 : P[o + 2], bax = P[o + 4] - ax, bay = P[o + 5] - ay, baz = flat ? 0 : P[o + 6] - az;
    const pax = x - ax, pay = y - ay, paz = flat ? 0 : z - az, l2 = bax * bax + bay * bay + baz * baz;
    let h = l2 > 1e-9 ? (pax * bax + pay * bay + paz * baz) / l2 : 0; h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h, di = Math.sqrt(dx * dx + dy * dy + dz * dz) - (P[o + 3] + (P[o + 7] - P[o + 3]) * h);
    if (G[i] && i > 0) { d = smin(d, g, k); g = di; } else g = smin(g, di, 0.03);
  }
  return smin(d, g, k);
}
// fixed box around the shape (padded for flicker and sway) so grids stay put while it animates
function shapeBounds(s, F) {
  const P = F.P; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0, o = 0; i < F.n; i++, o += 8) for (const q of [0, 4]) { const r = P[o + q + 3];
    x0 = Math.min(x0, P[o + q] - r); x1 = Math.max(x1, P[o + q] + r); y0 = Math.min(y0, P[o + q + 1] - r); y1 = Math.max(y1, P[o + q + 1] + r); z0 = Math.min(z0, P[o + q + 2] - r); z1 = Math.max(z1, P[o + q + 2] + r); }
  const px = 0.05 + 0.12 * F.L * s.sway + 0.04 * s.flicker, pz = 0.05 + 0.07 * F.L * s.sway + 0.02 * s.flicker;
  return { x0: x0 - px, x1: x1 + px, y0: y0 - 0.05, y1: y1 + 0.06 + 0.13 * F.L * s.flicker, z0: z0 - pz, z1: z1 + pz };
}

// GLSL twin of field(): set the uniforms from the frame with primUniforms/writePrims
const GL_FIELD = `
uniform vec4 uA[${MAXP}]; uniform vec4 uB[${MAXP}]; uniform float uG[${MAXP}]; uniform int uN; uniform float uK; uniform float uCore; uniform float uPiv;
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float segd(vec3 p, vec4 a, vec4 b){
  vec3 ba = b.xyz - a.xyz, pa = p - a.xyz;
#ifdef FLAT
  ba.z = 0.0; pa.z = 0.0;
#endif
  float l2 = dot(ba, ba); float h = l2 > 1e-9 ? clamp(dot(pa, ba) / l2, 0.0, 1.0) : 0.0; return length(pa - ba * h) - mix(a.w, b.w, h); }
float body(vec3 p){ float d = 1e9, g = 1e9;
  for (int i = 0; i < ${MAXP}; i++) { if (i >= uN) break; float di = segd(p, uA[i], uB[i]); if (uG[i] > 0.5 && i > 0) { d = smin(d, g, uK); g = di; } else g = smin(g, di, 0.03); }
  return smin(d, g, uK); }
float scaled(vec3 p, float c, vec3 off){ if (c < 0.02) return 1e9; vec3 q = (p - off) / c; q.y = uPiv + (p.y - off.y - uPiv) / c; return body(q) * c; }
`;
function primUniforms() { return { uA: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) }, uB: { value: Array.from({ length: MAXP }, () => new THREE.Vector4()) },
  uG: { value: new Float32Array(MAXP) }, uN: { value: 0 }, uK: { value: 0.1 }, uCore: { value: 0.5 }, uPiv: { value: 0.1 } }; }
function writePrims(u, F) {
  const P = F.P; for (let i = 0, o = 0; i < F.n; i++, o += 8) { u.uA.value[i].set(P[o], P[o + 1], P[o + 2], P[o + 3]); u.uB.value[i].set(P[o + 4], P[o + 5], P[o + 6], P[o + 7]); u.uG.value[i] = F.G[i]; }
  u.uN.value = F.n; u.uK.value = F.k; u.uCore.value = F.c; u.uPiv.value = F.piv;
}

// ---------------------------------------------------------------- small geometry helpers
// growable non-indexed buffer for lines / triangles whose count changes every frame
class Dyn {
  constructor(obj) { this.obj = obj; this.g = obj.geometry; this.cap = 0; this.a = null; this.n = 0; obj.frustumCulled = false; this.grow(); this.end(); }
  begin() { this.n = 0; }
  p(x, y, z) { if (this.n + 3 > this.cap) this.grow(); const A = this.a; A[this.n++] = x; A[this.n++] = y; A[this.n++] = z; }
  grow() { const cap = Math.max(1536, this.cap * 2), na = new Float32Array(cap); if (this.a) na.set(this.a.subarray(0, this.n)); this.a = na; this.cap = cap; }
  end() { const g = this.g; let at = g.attributes.position; if (!at || at.array !== this.a) { at = new THREE.BufferAttribute(this.a, 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at); }
    at.needsUpdate = true; g.setDrawRange(0, this.n / 3); }
}
const lineMat = (col, op = 1, add = false) => { const m = new THREE.LineBasicMaterial({ transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !add }); m.color = col; return m; };
const glowMat = (col, op) => { const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); m.color = col; return m; };
function dynLines(group, mat) { const o = new THREE.LineSegments(new THREE.BufferGeometry(), mat); group.add(o); return new Dyn(o); }
function dynMesh(group, mat) { const o = new THREE.Mesh(new THREE.BufferGeometry(), mat); group.add(o); return new Dyn(o); }

// marching squares on a value grid f[(j*(nx+1))+i]; returns { segs: [edgeA, edgeB, ...], pt(edge) -> [x, y] }
const MS = [[], [3, 0], [0, 1], [3, 1], [1, 2], null, [0, 2], [3, 2], [2, 3], [0, 2], null, [1, 2], [1, 3], [0, 1], [0, 3], []];
function marchSquares(f, nx, ny, x0, y0, cs) {
  const W = nx + 1, HN = nx * (ny + 1), segs = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = f[j * W + i], b = f[j * W + i + 1], c = f[(j + 1) * W + i + 1], d = f[(j + 1) * W + i];
    const m = (a < 0 ? 1 : 0) | (b < 0 ? 2 : 0) | (c < 0 ? 4 : 0) | (d < 0 ? 8 : 0); if (m === 0 || m === 15) continue;
    const E = [j * nx + i, HN + j * W + i + 1, (j + 1) * nx + i, HN + j * W + i];
    let t = MS[m];
    if (!t) { const mid = (a + b + c + d) / 4 < 0; t = m === 5 ? (mid ? [0, 1, 2, 3] : [3, 0, 1, 2]) : (mid ? [3, 0, 1, 2] : [0, 1, 2, 3]); }
    for (let q = 0; q < t.length; q += 2) segs.push(E[t[q]], E[t[q + 1]]);
  }
  const pt = e => { if (e < HN) { const i = e % nx, j = (e / nx) | 0, a = f[j * W + i], b = f[j * W + i + 1]; return [x0 + (i + a / (a - b)) * cs, y0 + j * cs]; }
    e -= HN; const i = e % W, j = (e / W) | 0, a = f[j * W + i], b = f[(j + 1) * W + i]; return [x0 + i * cs, y0 + (j + a / (a - b)) * cs]; };
  return { segs, pt };
}
// join marching-squares segments into closed loops of points
function chainLoops(ms) {
  const { segs, pt } = ms, at = new Map(), used = new Uint8Array(segs.length / 2), loops = [];
  for (let s = 0; s < segs.length / 2; s++) for (const e of [segs[2 * s], segs[2 * s + 1]]) { const l = at.get(e); l ? l.push(s) : at.set(e, [s]); }
  for (let s0 = 0; s0 < used.length; s0++) {
    if (used[s0]) continue; used[s0] = 1; const loop = [pt(segs[2 * s0])]; let e = segs[2 * s0 + 1], start = segs[2 * s0];
    for (let guard = 0; guard < 4000 && e !== start; guard++) { loop.push(pt(e)); const nxt = (at.get(e) || []).find(q => !used[q]); if (nxt === undefined) break; used[nxt] = 1; e = segs[2 * nxt] === e ? segs[2 * nxt + 1] : segs[2 * nxt]; }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}
// sample a 2D field over a box at `res` cells across its height
function grid2(fn, x0, x1, y0, y1, res, buf) {
  const cs = (y1 - y0) / res, nx = Math.max(2, Math.ceil((x1 - x0) / cs)), ny = res, W = nx + 1, need = W * (ny + 1);
  const f = buf && buf.length >= need ? buf : new Float32Array(need);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) f[j * W + i] = fn(x0 + i * cs, y0 + j * cs);
  return { f, nx, ny, x0, y0, cs };
}
const outline2 = (fn, b, res, buf) => { const g = grid2(fn, b.x0, b.x1, b.y0, b.y1, res, buf); return chainLoops(marchSquares(g.f, g.nx, g.ny, g.x0, g.y0, g.cs)); };

// ---------------------------------------------------------------- techniques
// each build(o, pal, ctx) returns { group, update(ctx), resize?(ctx), dispose() }. ctx (see makeFlameSpirit):
// F (frame), sdf(x,y,z), sdf2(x,y), coreSdf(s)(x,y,z), coreSdf2(s)(x,y), bounds, face (billboard angle), changed, t, dt
function disposeAll(group) { group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.keep) o.material.dispose(); }); }

// 1. Spun shell: a low-poly lathe whose every vertex is shrink-wrapped onto the field
function shellPass(field, centerX, centerZ, yb, apex, R, S, twist, rmax, L, M) {
  const V = [];
  for (let k = 0; k < R; k++) {
    const y = yb + (apex[1] - yb) * (k + 1) / (R + 1), cx = centerX(y), cz = centerZ(y), ring = [];
    for (let j = 0; j < S; j++) {
      const a = (j + twist * k * 0.5) / S * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); let r = rmax;
      for (let it = 0; it < 32; it++) { const d = field(cx + dx * r, y, cz + dz * r); if (d < 0.004) break; r -= Math.max(d, 0.006); if (r <= 0) { r = 0; break; } }
      ring.push([cx + dx * r, y, cz + dz * r]);
    }
    V.push(ring);
  }
  const base = [centerX(yb), yb, centerZ(yb)], seg = (a, b) => { L.p(a[0], a[1], a[2]); L.p(b[0], b[1], b[2]); }, tri = (a, b, c) => { M.p(...a); M.p(...b); M.p(...c); };
  for (let j = 0; j < S; j++) {
    const j2 = (j + 1) % S; seg(base, V[0][j]); seg(V[R - 1][j], apex); tri(base, V[0][j], V[0][j2]); tri(V[R - 1][j], apex, V[R - 1][j2]);
    for (let k = 0; k < R; k++) { seg(V[k][j], V[k][j2]); if (k < R - 1) { seg(V[k][j], V[k + 1][j]); tri(V[k][j], V[k + 1][j], V[k + 1][j2]); tri(V[k][j], V[k + 1][j2], V[k][j2]); } }
  }
}
function buildShell(o, pal) {
  const p = o.tp.shell, g = new THREE.Group();
  const oF = dynMesh(g, glowMat(pal.outer, p.fill)), oL = dynLines(g, lineMat(pal.outer)), cF = dynMesh(g, glowMat(pal.core, p.fill)), cL = dynLines(g, lineMat(pal.core, 0.8));
  return { group: g, dispose: () => disposeAll(g), update(c) {
    if (!c.changed) return; const F = c.F, b = c.bounds, rmax = Math.max(b.x1, -b.x0, b.z1, -b.z0) + 0.05, S = Math.round(p.sides), R = Math.round(p.rings);
    for (const d of [oF, oL, cF, cL]) d.begin();
    shellPass(c.sdf, y => spineAt(F, y, 0), y => spineAt(F, y, 2), 0.004, [F.tip[0], F.tip[1] + 0.01, F.tip[2]], R, S, p.twist, rmax, oL, oF);
    if (F.c > 0.05) { const s = F.c, pv = F.piv, back = y => pv + (y - pv) / s;
      shellPass(c.coreSdf(), y => spineAt(F, back(y), 0) * s, y => spineAt(F, back(y), 2) * s, pv * (1 - s) + 0.004, [F.tip[0] * s, pv + (F.tip[1] + 0.01 - pv) * s, F.tip[2] * s],
        Math.max(2, R - 2), Math.max(3, S - 1), p.twist, rmax * s, cL, cF); }
    for (const d of [oF, oL, cF, cL]) d.end();
  } };
}

// 2. Blob net: naive surface nets over a coarse voxel grid; chunky quads that pop as the flame moves
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const CEDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function surfaceNet(fn, b, res, L, M, cache) {
  const cs = (b.y1 - b.y0) / res, nx = Math.max(2, Math.ceil((b.x1 - b.x0) / cs)), ny = res, nz = Math.max(2, Math.ceil((b.z1 - b.z0) / cs));
  const W = nx + 1, H = ny + 1, NV = W * H * (nz + 1), NC = nx * ny * nz;
  if (!cache.v || cache.v.length < NV) cache.v = new Float32Array(NV); if (!cache.ci || cache.ci.length < NC) { cache.ci = new Int32Array(NC); cache.vp = new Float32Array(NC * 3); }
  const v = cache.v, ci = cache.ci, vp = cache.vp; let nv = 0;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[(k * H + j) * W + i] = fn(b.x0 + i * cs, b.y0 + j * cs, b.z0 + k * cs);
  const val = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = (k * ny + j) * nx + i; let m = 0;
    for (let q = 0; q < 8; q++) { const C = CORNERS[q]; val[q] = v[((k + C[2]) * H + j + C[1]) * W + i + C[0]]; if (val[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) { ci[c] = -1; continue; }
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [qa, qb] of CEDGES) { const a = val[qa], bb = val[qb]; if ((a < 0) === (bb < 0)) continue; const t = a / (a - bb), A = CORNERS[qa], B = CORNERS[qb];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; cnt++; }
    vp[nv * 3] = b.x0 + (i + sx / cnt) * cs; vp[nv * 3 + 1] = b.y0 + (j + sy / cnt) * cs; vp[nv * 3 + 2] = b.z0 + (k + sz / cnt) * cs; ci[c] = nv++;
  }
  const seen = new Set(), C = (i, j, k) => ci[(k * ny + j) * nx + i];
  const vtx = q => [vp[q * 3], vp[q * 3 + 1], vp[q * 3 + 2]];
  const quad = (a, bq, c, d) => { if (a < 0 || bq < 0 || c < 0 || d < 0) return; const Q = [a, bq, c, d];
    for (let e = 0; e < 4; e++) { const u = Q[e], w = Q[(e + 1) % 4], key = u < w ? u * 65536 + w : w * 65536 + u; if (seen.has(key)) continue; seen.add(key); L.p(...vtx(u)); L.p(...vtx(w)); }
    if (M) { M.p(...vtx(a)); M.p(...vtx(bq)); M.p(...vtx(c)); M.p(...vtx(a)); M.p(...vtx(c)); M.p(...vtx(d)); } };
  const s = (i, j, k) => v[(k * H + j) * W + i] < 0;
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) if (s(i, j, k) !== s(i + 1, j, k)) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k));
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) if (s(i, j, k) !== s(i, j + 1, k)) quad(C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k));
  for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) if (s(i, j, k) !== s(i, j, k + 1)) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k));
}
const scaleBounds = (b, s, pv) => ({ x0: b.x0 * s, x1: b.x1 * s, z0: b.z0 * s, z1: b.z1 * s, y0: pv + (b.y0 - pv) * s, y1: pv + (b.y1 - pv) * s });
function buildBlob(o, pal) {
  const p = o.tp.blob, g = new THREE.Group(), c1 = {}, c2 = {};
  const oF = dynMesh(g, glowMat(pal.outer, p.fill)), oL = dynLines(g, lineMat(pal.outer)), cF = dynMesh(g, glowMat(pal.core, p.fill)), cL = dynLines(g, lineMat(pal.core, 0.8));
  return { group: g, dispose: () => disposeAll(g), update(c) {
    if (!c.changed) return; for (const d of [oF, oL, cF, cL]) d.begin();
    surfaceNet(c.sdf, c.bounds, Math.round(p.res), oL, oF, c1);
    if (c.F.c > 0.05) surfaceNet(c.coreSdf(), scaleBounds(c.bounds, c.F.c, c.F.piv), Math.max(4, Math.round(p.res * 0.8)), cL, cF, c2);
    for (const d of [oF, oL, cF, cL]) d.end();
  } };
}

// 3. Contour slices: topographic rings (and/or vertical ribs) cut through the field
function buildSlices(o, pal) {
  const p = o.tp.slices, g = new THREE.Group(), oL = dynLines(g, lineMat(pal.outer)), cL = dynLines(g, lineMat(pal.core, 0.85)), buf = {};
  const cut = (fn, b, L, n, res, axis) => {
    for (let s = 0; s < n; s++) {
      const u = (s + 0.5) / n;
      if (axis === 'y') { const y = b.y0 + (b.y1 - b.y0) * u, gr = grid2((x, z) => fn(x, y, z), b.x0, b.x1, b.z0, b.z1, res, buf.f), ms = marchSquares(gr.f, gr.nx, gr.ny, gr.x0, gr.y0, gr.cs); buf.f = gr.f;
        for (let q = 0; q < ms.segs.length; q += 2) { const A = ms.pt(ms.segs[q]), B = ms.pt(ms.segs[q + 1]); L.p(A[0], y, A[1]); L.p(B[0], y, B[1]); } }
      else if (axis === 'z') { const z = b.z0 + (b.z1 - b.z0) * u, gr = grid2((x, y) => fn(x, y, z), b.x0, b.x1, b.y0, b.y1, res, buf.f), ms = marchSquares(gr.f, gr.nx, gr.ny, gr.x0, gr.y0, gr.cs); buf.f = gr.f;
        for (let q = 0; q < ms.segs.length; q += 2) { const A = ms.pt(ms.segs[q]), B = ms.pt(ms.segs[q + 1]); L.p(A[0], A[1], z); L.p(B[0], B[1], z); } }
      else { const x = b.x0 + (b.x1 - b.x0) * u, gr = grid2((z, y) => fn(x, y, z), b.z0, b.z1, b.y0, b.y1, res, buf.f), ms = marchSquares(gr.f, gr.nx, gr.ny, gr.x0, gr.y0, gr.cs); buf.f = gr.f;
        for (let q = 0; q < ms.segs.length; q += 2) { const A = ms.pt(ms.segs[q]), B = ms.pt(ms.segs[q + 1]); L.p(x, A[1], A[0]); L.p(x, B[1], B[0]); } }
    }
  };
  return { group: g, dispose: () => disposeAll(g), update(c) {
    if (!c.changed) return; oL.begin(); cL.begin();
    const n = Math.round(p.slices), res = Math.round(p.res), b = c.bounds, cb = scaleBounds(b, c.F.c, c.F.piv), core = c.F.c > 0.05 ? c.coreSdf() : null;
    const axes = p.mode === 'rings' ? ['y'] : p.mode === 'ribs' ? ['z', 'x'] : ['y', 'z', 'x'];
    for (const ax of axes) { const k = ax === 'y' ? n : Math.max(2, Math.round(n / 2)); cut(c.sdf, b, oL, k, ax === 'y' ? res : Math.round(res * 1.2), ax); if (core) cut(core, cb, cL, Math.max(2, Math.round(k * 0.6)), res, ax); }
    oL.end(); cL.end();
  } };
}

// 4. Paper layers: the front silhouette cut out as flat polygons, nested like the icon references
function buildCards(o, pal) {
  const p = o.tp.cards, g = new THREE.Group(), bb = new THREE.Group(); g.add(bb);
  const nL = Math.round(p.layers), cols = [], fillCols = [], layers = [];
  const planes = p.mode === 'face' ? [0] : p.mode === 'cross' ? [0, Math.PI / 2] : [0, Math.PI / 3, Math.PI * 2 / 3];
  for (let i = 0; i < nL; i++) {
    const col = nL === 1 ? pal.outer : i === 0 ? pal.outer : i === nL - 1 ? pal.core : pal.mid, fc = new THREE.Color(); cols.push(col); fillCols.push(fc);
    const fm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -i * 2, polygonOffsetUnits: -i * 4 });
    fm.color = fc; const lm = lineMat(col); const holder = new THREE.Group(); bb.add(holder);
    const F = dynMesh(holder, fm), Ln = dynLines(holder, lm); F.obj.renderOrder = i; Ln.obj.renderOrder = i;
    // copies on other planes and on the back side share the same geometry
    const copies = [];
    for (const a of planes) for (const side of (planes.length > 1 && i > 0 ? [1, -1] : [1])) {
      if (a === 0 && side === 1) { copies.push(F.obj, Ln.obj); continue; }
      const m = new THREE.Mesh(F.g, fm), l = new THREE.LineSegments(Ln.g, lm); m.frustumCulled = l.frustumCulled = false; m.renderOrder = l.renderOrder = i;
      const h = new THREE.Group(); h.rotation.y = a; h.add(m, l); h.userData.side = side; bb.add(h); copies.push(m, l);
      h.userData.layer = i;
    }
    layers.push({ F, Ln, holder });
  }
  const recolor = () => fillCols.forEach((c, i) => c.copy(cols[i]).multiplyScalar(p.fill));
  recolor();
  const gap = i => i * p.gap;
  return { group: g, dispose: () => disposeAll(g), onColor: recolor, eyeFwd: () => (nL - 1) * p.gap + 0.03, update(c) {
    bb.rotation.y = p.mode === 'face' ? c.face : 0;
    for (const h of bb.children) if (h.userData.layer !== undefined) h.children.forEach(m => m.position.z = h.userData.side * gap(h.userData.layer));
    if (!c.changed) return;
    const res = Math.round(p.res);
    layers.forEach((Lr, i) => {
      const s = nL === 1 ? 1 : 1 - (1 - (c.F.c > 0.05 ? c.F.c : 0.55)) * i / (nL - 1), fn = s > 0.99 ? c.sdf2 : c.coreSdf2(s);
      const b = s > 0.99 ? c.bounds : scaleBounds(c.bounds, s, c.F.piv), loops = outline2(fn, b, Math.max(6, Math.round(res * (0.5 + 0.5 * s))));
      Lr.holder.position.z = gap(i); Lr.F.begin(); Lr.Ln.begin();
      for (const lp of loops) {
        const tris = THREE.ShapeUtils.triangulateShape(lp.map(q => new THREE.Vector2(q[0], q[1])), []);
        for (const t of tris) for (const q of t) Lr.F.p(lp[q][0], lp[q][1], 0);
        for (let q = 0; q < lp.length; q++) { const A = lp[q], B = lp[(q + 1) % lp.length]; Lr.Ln.p(A[0], A[1], 0.001); Lr.Ln.p(B[0], B[1], 0.001); }
      }
      Lr.F.end(); Lr.Ln.end();
    });
  } };
}

// 5. Shader sprite: one quad per spirit; the fragment shader draws the silhouette with posterized bands and an outline
const SPRITE_V = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SPRITE_F = `#define FLAT
${GL_FIELD}
${GL_NOISE}
uniform vec3 cOut; uniform vec3 cMid; uniform vec3 cCore; uniform float uT; uniform float uBands; uniform float uLine; uniform float uFill; uniform float uNoise; uniform float uPix; uniform vec2 uY;
varying vec2 vP;
void main(){
  vec2 p = vP; if (uPix > 0.0) p = (floor(p / uPix) + 0.5) * uPix;
  float h = clamp((p.y - uY.x) / (uY.y - uY.x), 0.0, 1.0);
  p.x += (vnoise(vec2(p.x * 7.0, p.y * 6.0 - uT * 4.0)) - 0.5) * uNoise * 0.14 * h;
  p.y += (vnoise(vec2(p.x * 6.0 + 7.0, p.y * 5.0 - uT * 3.0)) - 0.5) * uNoise * 0.08 * h;
  vec3 q = vec3(p, 0.0); float d = body(q);
  if (d > uLine) discard;
  vec3 col = cOut;
  int nb = int(uBands);
  for (int i = 1; i < 5; i++) { if (i >= nb) break; float f = float(i) / (uBands - 1.0), s = mix(1.0, uCore > 0.05 ? uCore : 0.55, f);
    if (scaled(q, s, vec3(0.0)) < 0.0) col = f > 0.99 ? cCore : mix(cOut, cCore, f); }
  col *= uFill;
  if (d > -uLine) col = mix(cOut, vec3(1.0), 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;
function buildSprite(o, pal) {
  const p = o.tp.sprite, g = new THREE.Group(), bb = new THREE.Group(); g.add(bb);
  const u = { ...primUniforms(), cOut: { value: pal.outer }, cMid: { value: pal.mid }, cCore: { value: pal.core }, uT: { value: 0 }, uBands: { value: p.bands },
    uLine: { value: p.outline }, uFill: { value: p.fill }, uNoise: { value: p.noise }, uPix: { value: p.pixel }, uY: { value: new THREE.Vector2(0, 1) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPRITE_V, fragmentShader: SPRITE_F, side: THREE.DoubleSide });
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), mat); quad.frustumCulled = false; bb.add(quad);
  const api = { group: g, dispose: () => disposeAll(g), eyeFwd: () => 0.03,
    resize(c) { const b = c.bounds, w = b.x1 - b.x0 + 0.2, h = b.y1 - b.y0 + 0.2, pg = new THREE.PlaneGeometry(w, h); pg.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0); quad.geometry.dispose(); quad.geometry = pg; u.uY.value.set(b.y0, b.y1); },
    update(c) { bb.rotation.y = c.face; if (c.changed) { writePrims(u, c.F); u.uT.value = c.tq; } } };
  return api;
}

// 6. Raymarched: the 3D field traced per pixel inside a box, toon-banded with a glossy highlight (the 3D icon look)
const MARCH_V = `varying vec3 vPos; varying vec3 vRo; void main(){ vPos = position; vRo = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MARCH_F = `${GL_FIELD}
uniform mat4 modelMatrix; uniform mat4 projectionMatrix;
uniform vec3 cOut; uniform vec3 cMid; uniform vec3 cCore; uniform vec3 uBmin; uniform vec3 uBmax; uniform float uBands; uniform float uGloss; uniform float uRim; uniform float uPop; uniform int uSteps;
varying vec3 vPos; varying vec3 vRo;
float coreD(vec3 p){ return scaled(p, uCore, vec3(0.0, 0.0, uPop)); }
vec2 map(vec3 p){ float a = body(p), b = coreD(p); return b < a ? vec2(b, 1.0) : vec2(a, 0.0); }
void main(){
  vec3 ro = vRo, rd = normalize(vPos - vRo), inv = 1.0 / rd, t0 = (uBmin - ro) * inv, t1 = (uBmax - ro) * inv, tn3 = min(t0, t1), tf3 = max(t0, t1);
  float t = max(max(tn3.x, tn3.y), max(tn3.z, 0.0)), tf = min(min(tf3.x, tf3.y), tf3.z); vec2 h = vec2(1.0); bool hit = false;
  for (int i = 0; i < 128; i++) { if (i >= uSteps) break; h = map(ro + rd * t); if (h.x < 0.0015) { hit = true; break; } t += max(h.x * 0.9, 0.002); if (t > tf) break; }
  if (!hit) discard;
  vec3 p = ro + rd * t; vec2 e = vec2(0.003, -0.003);
  vec3 n = normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
  vec3 L = normalize(vec3(-0.45, 0.8, 0.55));
  float ndl = dot(n, L) * 0.5 + 0.5, b = uBands <= 1.0 ? 1.0 : clamp(floor(ndl * uBands) / (uBands - 1.0), 0.0, 1.0);
  bool isCore = h.y > 0.5; vec3 base = isCore ? cCore : cOut, lit = isCore ? mix(cCore, vec3(1.0), 0.4) : cMid;
  vec3 col = mix(base * 0.42, lit, b);
  float spec = pow(max(dot(reflect(-L, n), -rd), 0.0), 16.0); col = mix(col, vec3(1.0), step(0.5, spec) * uGloss * 0.85);
  float fr = 1.0 - max(dot(n, -rd), 0.0); col = mix(col, cOut * 1.3 + 0.12, step(0.62, fr) * uRim);
  vec4 clip = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  gl_FragColor = vec4(col, 1.0);
}`;
function buildMarch(o, pal) {
  const p = o.tp.march, g = new THREE.Group();
  const u = { ...primUniforms(), cOut: { value: pal.outer }, cMid: { value: pal.mid }, cCore: { value: pal.core }, uBmin: { value: new THREE.Vector3() }, uBmax: { value: new THREE.Vector3() },
    uBands: { value: p.bands }, uGloss: { value: p.gloss }, uRim: { value: p.rim }, uPop: { value: p.pop }, uSteps: { value: Math.round(p.steps) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: MARCH_V, fragmentShader: MARCH_F, side: THREE.BackSide });
  const box = new THREE.Mesh(new THREE.BufferGeometry(), mat); box.frustumCulled = false; g.add(box);
  return { group: g, dispose: () => disposeAll(g), eyeFwd: c => c.F.rB * 1.02,
    resize(c) { const b = c.bounds, bg = new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0 + p.pop * 2); bg.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2 + p.pop);
      box.geometry.dispose(); box.geometry = bg; bg.computeBoundingBox(); u.uBmin.value.copy(bg.boundingBox.min); u.uBmax.value.copy(bg.boundingBox.max); },
    update(c) { if (c.changed) writePrims(u, c.F); } };
}

// 7. Ember swarm: square pixel points born inside the field, rising and dying when they leave it
function buildPoints(o, pal) {
  const p = o.tp.points, g = new THREE.Group(), N = Math.round(p.count), rnd = seeded(o.seed + 5);
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), sd = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: p.size, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; g.add(pts);
  for (let i = 0; i < N; i++) { life[i] = -rnd(); max[i] = 1; sd[i] = rnd(); }
  const spawn = (c, i) => { const b = c.bounds, S = c.F.spine[Math.floor(rnd() * 4)]; let x = S[0] + (rnd() - 0.5) * S[3], y = S[1] + (rnd() - 0.5) * S[3], z = S[2] + (rnd() - 0.5) * S[3];
    for (let tr = 0; tr < 12; tr++) { const X = b.x0 + rnd() * (b.x1 - b.x0), Y = b.y0 + rnd() * (b.y1 - b.y0) * 0.75, Z = b.z0 + rnd() * (b.z1 - b.z0); if (c.sdf(X, Y, Z) < -0.01) { x = X; y = Y; z = Z; break; } }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; max[i] = life[i] = 0.5 + rnd() * 0.9; sd[i] = rnd(); };
  return { group: g, dispose: () => disposeAll(g), update(c) {
    const dt = Math.min(0.05, c.dt), F = c.F, core = F.c > 0.05 ? c.coreSdf() : null, sp = 0.5 + 0.5 * o.speed;
    for (let i = 0; i < N; i++) {
      life[i] -= dt * sp; if (life[i] <= 0) { spawn(c, i); continue; }
      const k = i * 3, s = sd[i]; let x = pos[k], y = pos[k + 1], z = pos[k + 2];
      y += dt * sp * p.rise * (0.25 + 0.45 * s) * F.L; x += (spineAt(F, y, 0) - x) * dt * 0.25 + Math.sin(c.t * 3 + s * 20) * dt * 0.04; z += (spineAt(F, y, 2) - z) * dt * 0.2;
      const d = c.sdf(x, y, z); if (d > p.spill * 0.08 + 0.004) { spawn(c, i); continue; }
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
      const age = max[i] - life[i], fade = Math.min(1, life[i] * 3, age * 6) * (d > 0 ? 0.6 : 1), inner = Math.min(1, Math.max(0, -d / 0.12));
      const C = core && core(x, y, z) < 0 ? pal.core : null, r = C ? C.r : pal.outer.r + (pal.mid.r - pal.outer.r) * inner, gg = C ? C.g : pal.outer.g + (pal.mid.g - pal.outer.g) * inner, bl = C ? C.b : pal.outer.b + (pal.mid.b - pal.outer.b) * inner;
      col[k] = r * fade; col[k + 1] = gg * fade; col[k + 2] = bl * fade;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  } };
}

// 8. Boiling ink: just the outline, re-wobbled a few times a second like hand-drawn line boil
function buildInk(o, pal) {
  const p = o.tp.ink, g = new THREE.Group(), bb = new THREE.Group(); g.add(bb);
  const dark = new THREE.MeshBasicMaterial({ color: 0x020304, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const fill = dynMesh(bb, dark), oL = dynLines(bb, lineMat(pal.outer)), cL = dynLines(bb, lineMat(pal.core, 0.9)); fill.obj.visible = p.dark > 0.5;
  let loopsO = [], loopsC = [], lastBoil = -1;
  const draw = (loops, L, boil, salt) => {
    for (let pass = 0; pass < Math.round(p.passes); pass++) { const r = seeded(boil * 31 + pass * 7 + salt), step = Math.max(1, Math.round(p.chunk));
      for (const lp of loops) { const pts = []; for (let q = 0; q < lp.length; q += step) pts.push([lp[q][0] + (r() - 0.5) * p.jitter, lp[q][1] + (r() - 0.5) * p.jitter]);
        if (pts.length < 3) continue; for (let q = 0; q < pts.length; q++) { const A = pts[q], B = pts[(q + 1) % pts.length]; L.p(A[0], A[1], 0.002 * pass); L.p(B[0], B[1], 0.002 * pass); } }
    }
  };
  return { group: g, dispose: () => disposeAll(g), eyeFwd: () => (p.dark > 0.5 ? 0.03 : 0), update(c) {
    bb.rotation.y = c.face; const boil = Math.floor(c.t * p.boil);
    if (c.changed) { loopsO = outline2(c.sdf2, c.bounds, Math.round(p.res)); loopsC = c.F.c > 0.05 ? outline2(c.coreSdf2(), scaleBounds(c.bounds, c.F.c, c.F.piv), Math.round(p.res * 0.8)) : [];
      if (p.dark > 0.5) { fill.begin(); for (const lp of loopsO) for (const t of THREE.ShapeUtils.triangulateShape(lp.map(q => new THREE.Vector2(q[0], q[1])), [])) for (const q of t) fill.p(lp[q][0], lp[q][1], -0.004); fill.end(); } }
    if (!c.changed && boil === lastBoil) return; lastBoil = boil;
    oL.begin(); cL.begin(); draw(loopsO, oL, boil, 1); draw(loopsC, cL, boil, 2); oL.end(); cL.end();
  } };
}

// name, desc, default params, slider ranges [min, max, step, label] and chip options for each technique
export const FLAME_TECHS = {
  shell: { name: 'Spun shell', cost: 'Cheap: ~100 lines, CPU', desc: 'A low-poly lathe shrink-wrapped onto the flame, like the beetle. Twist spirals the rings.', build: buildShell,
    params: { sides: 6, rings: 6, twist: 0.3, fill: 0.2 }, ranges: { sides: [3, 12, 1, 'Sides'], rings: [2, 14, 1, 'Rings'], twist: [-1, 1, 0.05, 'Twist'], fill: [0, 0.6, 0.02, 'Fill glow'] } },
  blob: { name: 'Blob net', cost: 'Medium: voxel grid on the CPU', desc: 'Surface nets on a coarse voxel grid: lumpy quads that pop as the flame flickers.', build: buildBlob,
    params: { res: 9, fill: 0.18 }, ranges: { res: [4, 20, 1, 'Resolution'], fill: [0, 0.6, 0.02, 'Fill glow'] } },
  slices: { name: 'Contour slices', cost: 'Cheap to medium: 2D cuts on the CPU', desc: 'Topographic rings cut through the flame like a scan. Ribs and cage cut it vertically too.', build: buildSlices,
    params: { slices: 9, res: 18, mode: 'rings' }, ranges: { slices: [3, 20, 1, 'Slices'], res: [8, 32, 1, 'Detail'] }, opts: { mode: { rings: 'Rings', ribs: 'Ribs', cage: 'Cage' } } },
  cards: { name: 'Paper layers', cost: 'Cheap: a few flat polygons', desc: 'The flame icon cut from paper in nested layers. Faces you, or stands as a cross or star.', build: buildCards,
    params: { layers: 3, res: 22, gap: 0.04, fill: 0.85, mode: 'face' }, ranges: { layers: [1, 3, 1, 'Layers'], res: [5, 40, 1, 'Smoothness'], gap: [0, 0.2, 0.01, 'Layer gap'], fill: [0, 1, 0.05, 'Fill'] },
    opts: { mode: { face: 'Face you', cross: 'Cross', star: 'Star' } } },
  sprite: { name: 'Shader sprite', cost: 'Cheapest geometry: one quad, all in the pixel shader', desc: 'One flat quad; the shader paints bands, rising turbulence and chunky pixels.', build: buildSprite,
    params: { bands: 3, outline: 0.012, fill: 1, noise: 0.5, pixel: 0.02 }, ranges: { bands: [1, 4, 1, 'Bands'], outline: [0, 0.05, 0.002, 'Outline'], fill: [0, 1, 0.05, 'Fill'], noise: [0, 1.5, 0.05, 'Turbulence'], pixel: [0, 0.08, 0.005, 'Pixel size'] } },
  march: { name: 'Raymarched', cost: 'GPU: traced per pixel in a box', desc: 'The true 3D shape traced per pixel: toon bands, gloss and a rim line, like the 3D icon.', build: buildMarch,
    params: { bands: 3, gloss: 0.6, rim: 0.6, pop: 0.2, steps: 48 }, ranges: { bands: [1, 6, 1, 'Toon bands'], gloss: [0, 1, 0.05, 'Gloss'], rim: [0, 1, 0.05, 'Rim line'], pop: [0, 0.35, 0.01, 'Core pop'], steps: [12, 96, 1, 'Steps'] } },
  points: { name: 'Ember swarm', cost: 'Cheap on the GPU, one field test per ember', desc: 'Square pixel embers born inside the flame, rising and dying as they leave it.', build: buildPoints,
    params: { count: 520, size: 3, rise: 1, spill: 0.3 }, ranges: { count: [40, 1200, 10, 'Embers'], size: [1, 8, 0.5, 'Pixel size'], rise: [0.2, 3, 0.05, 'Rise'], spill: [0, 1, 0.05, 'Spill'] } },
  ink: { name: 'Boiling ink', cost: 'Cheapest: one outline, redrawn a few times a second', desc: 'Just the outline, redrawn a few times a second like hand-drawn line boil.', build: buildInk,
    params: { passes: 2, jitter: 0.014, boil: 8, res: 20, chunk: 1, dark: 1 }, ranges: { passes: [1, 3, 1, 'Strokes'], jitter: [0, 0.05, 0.002, 'Wobble'], boil: [1, 24, 1, 'Boil rate'], res: [8, 40, 1, 'Detail'], chunk: [1, 4, 1, 'Chunky'] },
    opts: { dark: { 1: 'Dark fill', 0: 'See-through' } } },
};
export const FLAME_TECH_IDS = Object.keys(FLAME_TECHS);
export const FLAME_SPIRIT_DEFAULTS = { ...FLAME_SHAPE_DEFAULTS, ...FLAME_LOOK_DEFAULTS };
const SHAPE_KEYS = Object.keys(FLAME_SHAPE_DEFAULTS);
const WARM = new THREE.Color(0xfff2c0);

// ---------------------------------------------------------------- the spirit
// makeFlameSpirit(opts): opts override FLAME_SPIRIT_DEFAULTS; opts.tp = { [tech]: { ...params } } overrides technique params.
// Add f.root to the scene and call f.tick(t, dt, moving 0..1, camera) each frame (camera lets the flat techniques face it).
// f.set(patch) changes anything live, including the technique. f.sockets has top, belly, base for accessories.
export function makeFlameSpirit(opts = {}) {
  const o = { ...FLAME_SPIRIT_DEFAULTS, ...opts, tp: {} };
  for (const id of FLAME_TECH_IDS) o.tp[id] = { ...FLAME_TECHS[id].params, ...((opts.tp || {})[id] || {}) };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pal = { outer: new THREE.Color(), mid: new THREE.Color(), core: new THREE.Color() };
  const recolor = () => { pal.outer.setHex(o.color); pal.core.copy(pal.outer).lerp(WARM, o.heat); pal.mid.copy(pal.outer).lerp(pal.core, 0.5); tech && tech.onColor && tech.onColor(); };
  const F = newFrame();
  const sdf = (x, y, z) => field(F, x, y, z, false), sdf2 = (x, y) => field(F, x, y, 0, true);
  const coreSdf = (s = F.c) => (x, y, z) => s < 0.02 ? 1e9 : s * field(F, x / s, F.piv + (y - F.piv) / s, z / s, false);
  const coreSdf2 = (s = F.c) => (x, y) => s < 0.02 ? 1e9 : s * field(F, x / s, F.piv + (y - F.piv) / s, 0, true);
  const ctx = { F, sdf, sdf2, coreSdf, coreSdf2, bounds: null, face: 0, changed: true, t: 0, tq: 0, dt: 0 };
  const glow = halo(0xffffff, 1, 1); glow.material.color = pal.outer; body.add(glow);
  const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); body.add(eye);
  // stick legs: hip, knee, ankle, toe per leg
  const legGeo = new THREE.BufferGeometry(), legPos = new Float32Array(2 * 3 * 2 * 3); legGeo.setAttribute('position', new THREE.BufferAttribute(legPos, 3).setUsage(THREE.DynamicDrawUsage));
  const legs = new THREE.LineSegments(legGeo, lineMat(pal.outer)); legs.frustumCulled = false; root.add(legs);
  let tech = null, lastQ = -1, walk = 0, phase = 0;
  const shape = () => { genPrims(o, 0, F); ctx.bounds = shapeBounds(o, F); tech && tech.resize && tech.resize(ctx); ctx.changed = true; lastQ = -1;
    glow.position.y = F.rB; glow.scale.setScalar(F.rB * 9 * (0.3 + o.glow)); glow.material.opacity = o.glow; eye.visible = !!o.eye; };
  const useTech = () => { if (tech) { body.remove(tech.group); tech.dispose(); } tech = (FLAME_TECHS[o.tech] || FLAME_TECHS.shell).build(o, pal, ctx); body.add(tech.group); tech.resize && tech.resize(ctx); ctx.changed = true; lastQ = -1; };
  const f = { root, body, opts: o, ctx,
    get tech() { return tech; },
    sockets: { top: new THREE.Vector3(), belly: new THREE.Vector3(), base: new THREE.Vector3() },
    set(patch = {}) {
      const { tp, ...rest } = patch; Object.assign(o, rest);
      if (tp) for (const id of Object.keys(tp)) o.tp[id] = { ...o.tp[id], ...tp[id] };
      if ('color' in patch || 'heat' in patch) recolor();
      if (SHAPE_KEYS.some(k => k in patch) || 'glow' in patch || 'eye' in patch) shape();
      if ('tech' in patch || (tp && tp[o.tech])) useTech();
      return true;
    },
    tick(t, dt = 1 / 60, moving = 0, camera = null) {
      walk += (moving - walk) * Math.min(1, dt * 6); phase += dt * (2 + 7 * walk);
      const q = o.fps >= 60 ? t : Math.floor(t * o.fps) / o.fps;
      ctx.changed = ctx.changed || q !== lastQ; ctx.t = t; ctx.tq = q * o.speed; ctx.dt = dt;
      if (q !== lastQ) { genPrims(o, q * o.speed, F); lastQ = q; }
      if (camera) { const v = root.worldToLocal(camera.getWorldPosition(new THREE.Vector3())); ctx.face = Math.atan2(v.x, v.z); }
      // legs and body bob
      glow.position.set(-Math.sin(ctx.face) * F.rB * 1.6, F.rB, -Math.cos(ctx.face) * F.rB * 1.6);
      const ef = tech.eyeFwd ? tech.eyeFwd(ctx) : 0; eye.position.set(Math.sin(ctx.face) * ef, F.rB * 0.95, Math.cos(ctx.face) * ef);
      const lift = o.legs ? o.legLen : 0.16, m = walk, bob = o.legs ? (m > 0.02 ? Math.abs(Math.sin(phase)) * 0.035 * m : Math.sin(t * 2) * 0.008) : Math.sin(t * 1.8) * 0.04;
      body.position.y = lift + bob; legs.visible = !!o.legs;
      if (o.legs) {
        let k = 0; const P = legPos, put = (a, b) => { P[k++] = a[0]; P[k++] = a[1]; P[k++] = a[2]; P[k++] = b[0]; P[k++] = b[1]; P[k++] = b[2]; };
        for (const sx of [1, -1]) {
          const p = phase + (sx > 0 ? 0 : Math.PI), sw = Math.sin(p) * 0.09 * m, up = Math.max(0, Math.cos(p)) * 0.06 * m;
          const hip = [sx * o.stance, body.position.y + 0.03, 0], ank = [sx * (o.stance + 0.012), 0.02 + up, sw];
          const knee = [(hip[0] + ank[0]) / 2 + sx * 0.012, (hip[1] + ank[1]) / 2, (hip[2] + ank[2]) / 2 + o.knee * o.legLen * 0.45], toe = [ank[0], Math.max(0.004, ank[1] - 0.018), ank[2] + o.foot];
          put(hip, knee); put(knee, ank); put(ank, toe);
        }
        legGeo.attributes.position.needsUpdate = true;
      }
      tech.update(ctx); ctx.changed = false;
      f.sockets.top.set(F.tip[0], lift + F.tip[1], F.tip[2]); f.sockets.belly.set(0, lift + F.rB, 0);
    },
  };
  recolor(); shape(); useTech(); f.tick(0, 0);
  return f;
}
// shared with ink.js (boiling-ink spirits and hordes)
export { newFrame, genPrims, spineAt, seeded, marchSquares, chainLoops };
