// Clay models in the game (the paper look). The style lab's way of building a model (clay.js: simple shapes baked
// into ONE vertex-coloured geometry, one draw call, no textures or lights) drawn with the game's paper shading
// (paper.js: every facet one flat tone, lit or in the single shade colour, haze in flat steps, the rolling world).
//
//   const mesh = clay(c => { c.ball({ ... }); c.tube([...], 0.05, { ... }); });     a model that keeps its shape
//   const buf = new ClayBuf();  each frame: buf.begin(); buf.grad(...); buf.capsule(...); buf.end();   one that moves
//
// A vertex carries its colour (aColor), how much it shines by itself (aux.x), how far it sways in the wind or
// flickers (aux.y, with aux.w its phase) so plants and flames move in the vertex shader, free on the CPU.
import * as THREE from 'three';
import { Clay, M, rng } from './clay.js';
import { GL_PAPER, paperUniforms } from './paper.js';
export { Clay, M, rng };

// how the paper look builds its shapes: faceted, few sides (the style lab's Papercut form)
export const FORM = { seg: 0.62, flat: true, ico: 1, round: 0, chunk: 0.8 };
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
// the paper palette (from the style lab's models): each material as a low tone and a top tone, so a shape reads
// as painted from below to above without any light
export const PAL = {
  shell: 0x5a4688, shellTop: 0x8f76c4, shellDeep: 0x3d3166, belly: 0x30284e, head: 0x473a72, trim: 0xffe6b0, leg: 0x2c2545,
  window: 0xffd98a, awningA: 0xff8f7a, awningB: 0xfff0d2, wood: 0xa86c44, woodTop: 0xdba46c, chimney: 0xc9a36b,
  stone: 0x86809e, stoneTop: 0xc0bad4, stoneDark: 0x55506e, rune: 0xffc070, cream: 0xfff1cc, creamLow: 0xe2bf94,
  grass: 0x2c8a62, grassTip: 0x9fe09a, moss: 0x3d9670, mossLight: 0x74c489, mossDark: 0x246c5a,
  rock: 0x77738c, rockTop: 0xb3aec6, bark: 0x6e4c3e, barkTop: 0xa77a58, cork: 0xe0c9a0, steel: 0x7f93b8, steelTop: 0xc3d2ee,
  petal: 0xf3f0ff, cap: 0x9b7be0, capTop: 0xd2bcff, stem: 0xe8e0d2, shadow: 0x1a3a4a,
};

const VERT = /* glsl */`
attribute vec3 aColor; attribute vec4 aux;
#ifdef THIN
attribute vec3 aAxis;
uniform float uViewH;
#endif
uniform float time, uBend, uSway;
varying vec3 vW, vC; varying float vD, vG;
void main() {
  vec3 pos = position;
#ifdef THIN
  // a stick's vertex knows how far it sits from the stick's middle line (aAxis): far away, widen the stick so it
  // never gets thinner than about a pixel and breaks into dots (the low-res picture has few pixels to spare)
  float al = length(aAxis);
  if (al > 0.0 && projectionMatrix[3][3] < 0.5) {
    vec4 cv = modelViewMatrix * vec4(position - aAxis, 1.0);
    float need = -cv.z * 1.3 / (projectionMatrix[1][1] * uViewH) / length(modelMatrix[0].xyz);
    pos = position - aAxis + aAxis * max(1.0, need / al);
  }
#endif
  vec4 w = modelMatrix * vec4(pos, 1.0);
  float sw = aux.y * uSway * length(modelMatrix[1].xyz);
  if (sw > 0.0) {                                 // wind and flame flicker, on twos like stop-motion
    float t = floor(time * 8.0) / 8.0, ph = aux.w * 6.2831;
    w.x += sin(t * 1.9 + ph + w.y * 0.9) * 0.11 * sw; w.z += cos(t * 1.4 + ph * 1.3 + w.y * 0.7) * 0.08 * sw;
  }
  vW = w.xyz; vC = aColor; vG = aux.x;
  vec4 mv = viewMatrix * w; vD = -mv.z; mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform vec3 uTint, uFlash; uniform float uGlow, uOp, uFlashK;
varying vec3 vW, vC; varying float vD, vG;
${GL_PAPER}
void main() {
  vec3 base = mix(vC * uTint, uFlash, uFlashK);
  gl_FragColor = vec4(paperHaze(paperLit(base, vW, clamp(vG + uGlow, 0.0, 1.0)), vD), uOp);
}`;

// The material every clay model draws with. tint multiplies the baked colours (white = as built), glow adds to the
// baked glow, flash/flashK lerp the whole model toward one colour (a hit, a mood). material.color is the tint and
// material.opacity fades it, so code written for basic materials works on it.
export function clayMat({ tint = 0xffffff, glow = 0, opacity = 1, side = THREE.FrontSide, sway = 1, thin = false } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side, transparent: opacity < 1, depthWrite: true, defines: thin ? { THIN: 1 } : {},
    uniforms: { ...paperUniforms(), uTint: { value: new THREE.Color(tint) }, uFlash: { value: new THREE.Color(0xffffff) }, uFlashK: { value: 0 },
      uGlow: { value: glow }, uOp: { value: opacity }, uSway: { value: sway } } });
  m.color = m.uniforms.uTint.value; m.flash = m.uniforms.uFlash.value;
  Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: v => { m.uniforms.uOp.value = v; } });
  Object.defineProperty(m, 'glow', { get: () => m.uniforms.uGlow.value, set: v => { m.uniforms.uGlow.value = v; } });
  Object.defineProperty(m, 'flashK', { get: () => m.uniforms.uFlashK.value, set: v => { m.uniforms.uFlashK.value = v; } });
  return m;
}
// one shared material for models nobody recolours or fades: fewer programs and state changes
let SHARED = null;
export const sharedClay = () => (SHARED ||= clayMat());

// Build a model: fn(c) piles shapes into a Clay in the paper form. Returns its mesh (one draw call).
// own: true gives the mesh its own material (to tint, flash or fade it); o.form overrides the form.
export function clay(fn, o = {}) {
  const c = new Clay({ ...FORM, ...o.form }); fn(c);
  return clayMesh(c, o);
}
export function clayMesh(c, o = {}) {
  const g = c.build({ hull: false }), m = new THREE.Mesh(g, o.own || o.tint != null || o.glow || o.side != null ? clayMat(o) : sharedClay());
  if (o.cull === false) m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- models that are rebuilt as they move
// A grow-only vertex buffer with the same attributes. Set the colour (flat() or grad()), then add shapes; every
// shape is a loft of rings, so a capsule, a limb, a tail and a body hoop all cost a handful of triangles.
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _col = new THREE.Color();
export class ClayBuf {
  constructor(cap = 1536, matOpts = {}) {
    this.g = new THREE.BufferGeometry(); this.cap = 0; this.n = 0; this.grow(cap);
    this.mesh = new THREE.Mesh(this.g, clayMat({ side: THREE.DoubleSide, thin: true, ...matOpts })); this.mesh.frustumCulled = false;
    this.S = 6; this.ra = new Float32Array(16 * 3); this.rb = new Float32Array(16 * 3); this.has = false; this.pole = false;
    this.thin = false; this.ca = [0, 0, 0]; this.cb = [0, 0, 0];   // thin: the shape being added is a stick (its rings remember their centres)
    this.c0 = [1, 1, 1]; this.c1 = [1, 1, 1]; this.y0 = 0; this.y1 = 1; this.g0 = 0; this.g1 = 0; this.sw = 0; this.ph = 0;
  }
  grow(v) {
    const cap = Math.max(v, this.cap * 2), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3), A = new Float32Array(cap * 4), X = new Float32Array(cap * 3);
    if (this.P) { P.set(this.P.subarray(0, this.n * 3)); C.set(this.C.subarray(0, this.n * 3)); A.set(this.A.subarray(0, this.n * 4)); X.set(this.X.subarray(0, this.n * 3)); }
    this.P = P; this.C = C; this.A = A; this.X = X; this.cap = cap;
    this.g.setAttribute('aAxis', new THREE.BufferAttribute(X, 3).setUsage(THREE.DynamicDrawUsage));
    this.g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
    this.g.setAttribute('aColor', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage));
    this.g.setAttribute('aux', new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage));
  }
  begin() { this.n = 0; this.has = false; return this; }
  end() { const a = this.g.attributes; a.position.needsUpdate = a.aColor.needsUpdate = a.aux.needsUpdate = a.aAxis.needsUpdate = true; this.g.setDrawRange(0, this.n); return this; }
  get tris() { return this.n / 3; }
  // colour for what follows: one colour, or a gradient from y0 (colour a, glow g0) up to y1 (colour b, glow g1)
  flat(hex, glow = 0) { _col.set(hex); this.c0[0] = this.c1[0] = _col.r; this.c0[1] = this.c1[1] = _col.g; this.c0[2] = this.c1[2] = _col.b; this.g0 = this.g1 = glow; this.y0 = 0; this.y1 = 1; return this; }
  grad(y0, a, y1, b, g0 = 0, g1 = g0) { _col.set(a); this.c0[0] = _col.r; this.c0[1] = _col.g; this.c0[2] = _col.b; _col.set(b); this.c1[0] = _col.r; this.c1[1] = _col.g; this.c1[2] = _col.b;
    this.y0 = y0; this.y1 = y1 === y0 ? y0 + 1e-3 : y1; this.g0 = g0; this.g1 = g1; return this; }
  sway(k = 0, phase = 0) { this.sw = k; this.ph = phase; return this; }
  v(x, y, z, ox = 0, oy = 0, oz = 0) {
    if (this.n >= this.cap) this.grow(this.n + 1);
    this.X[this.n * 3] = ox; this.X[this.n * 3 + 1] = oy; this.X[this.n * 3 + 2] = oz;
    const i = this.n * 3, j = this.n * 4, c0 = this.c0, c1 = this.c1; let t = (y - this.y0) / (this.y1 - this.y0); t = t < 0 ? 0 : t > 1 ? 1 : t;
    this.P[i] = x; this.P[i + 1] = y; this.P[i + 2] = z;
    this.C[i] = c0[0] + (c1[0] - c0[0]) * t; this.C[i + 1] = c0[1] + (c1[1] - c0[1]) * t; this.C[i + 2] = c0[2] + (c1[2] - c0[2]) * t;
    this.A[j] = this.g0 + (this.g1 - this.g0) * t; this.A[j + 1] = this.sw; this.A[j + 2] = 0; this.A[j + 3] = this.ph; this.n++;
  }
  tri(a, b, c) { this.v(a[0], a[1], a[2]); this.v(b[0], b[1], b[2]); this.v(c[0], c[1], c[2]); return this; }
  quad(a, b, c, d) { this.tri(a, b, c); return this.tri(a, c, d); }

  // move everything added since vertex `from` (buf.n before you added it) by a Matrix4: build a part where it is easy,
  // then put it in place. Its colours stay as they were painted; sticks keep their middle lines
  moved(from, m) {
    const e = m.elements, P = this.P, X = this.X;
    for (let i = from * 3; i < this.n * 3; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      x = X[i]; y = X[i + 1]; z = X[i + 2]; if (x || y || z) { X[i] = e[0] * x + e[4] * y + e[8] * z; X[i + 1] = e[1] * x + e[5] * y + e[9] * z; X[i + 2] = e[2] * x + e[6] * y + e[10] * z; }
    }
    return this;
  }

  // ---- lofts: open(sides), then ring() after ring(); each ring joins the one before with a band of facets
  open(sides = 6) { this.S = Math.min(16, Math.max(3, sides | 0)); this.has = false; return this; }
  // a ring round centre c in the plane of unit vectors u and v, radii ru (along u) and rv (along v); 0 = a point
  ring(cx, cy, cz, ux, uy, uz, vx, vy, vz, ru, rv = ru, twist = 0) {
    const S = this.S, cur = this.rb, prev = this.ra, pole = ru < 1e-5 && rv < 1e-5;
    for (let s = 0; s < S; s++) { const a = s / S * Math.PI * 2 + twist, ca = Math.cos(a) * ru, sa = Math.sin(a) * rv;
      cur[s * 3] = cx + ux * ca + vx * sa; cur[s * 3 + 1] = cy + uy * ca + vy * sa; cur[s * 3 + 2] = cz + uz * ca + vz * sa; }
    const cc = this.cb, pc = this.ca; cc[0] = cx; cc[1] = cy; cc[2] = cz;
    if (this.has && !(pole && this.pole)) for (let s = 0; s < S; s++) {
      const a = s * 3, b = ((s + 1) % S) * 3;
      if (this.thin) {
        if (!this.pole) { this.v(prev[a], prev[a + 1], prev[a + 2], prev[a] - pc[0], prev[a + 1] - pc[1], prev[a + 2] - pc[2]); this.v(prev[b], prev[b + 1], prev[b + 2], prev[b] - pc[0], prev[b + 1] - pc[1], prev[b + 2] - pc[2]); this.v(cur[a], cur[a + 1], cur[a + 2], cur[a] - cx, cur[a + 1] - cy, cur[a + 2] - cz); }
        if (!pole) { this.v(prev[b], prev[b + 1], prev[b + 2], prev[b] - pc[0], prev[b + 1] - pc[1], prev[b + 2] - pc[2]); this.v(cur[b], cur[b + 1], cur[b + 2], cur[b] - cx, cur[b + 1] - cy, cur[b + 2] - cz); this.v(cur[a], cur[a + 1], cur[a + 2], cur[a] - cx, cur[a + 1] - cy, cur[a + 2] - cz); }
        continue;
      }
      if (!this.pole) { this.v(prev[a], prev[a + 1], prev[a + 2]); this.v(prev[b], prev[b + 1], prev[b + 2]); this.v(cur[a], cur[a + 1], cur[a + 2]); }
      if (!pole) { this.v(prev[b], prev[b + 1], prev[b + 2]); this.v(cur[b], cur[b + 1], cur[b + 2]); this.v(cur[a], cur[a + 1], cur[a + 2]); }
    }
    this.ra = cur; this.rb = prev; this.ca = cc; this.cb = pc; this.has = true; this.pole = pole; return this;
  }
  // one [r, g, b] for what follows (cheaper than flat() inside a loop: no colour to parse), times k
  rgb(c, k = 1, glow = this.g0) { const a = this.c0, b = this.c1; a[0] = b[0] = c[0] * k; a[1] = b[1] = c[1] * k; a[2] = b[2] = c[2] * k; this.g0 = this.g1 = glow; return this; }
  // unit vectors across direction d (dx, dy, dz need not be unit), into _u and _v; ref: which way "up" the ring starts
  frame(dx, dy, dz, rx = 0, ry = 0, rz = 1) {
    _d.set(dx, dy, dz); if (_d.lengthSq() < 1e-12) _d.set(0, 1, 0); _d.normalize();
    _u.set(rx, ry, rz).cross(_d); if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0).cross(_d); _u.normalize(); _v.crossVectors(_d, _u);
    return this;
  }
  // a tapered capsule from a (radius ra) to b (radius rb). capA / capB: round that end off (false: leave it open,
  // for an end buried in another shape). A radius under `point` ends in a point instead of a cap.
  capsule(ax, ay, az, ra, bx, by, bz, rb, sides = 6, capA = true, capB = true, point = 0.012) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return this.ball(ax, ay, az, Math.max(ra, rb), sides);
    dx /= len; dy /= len; dz /= len; this.frame(dx, dy, dz); this.open(sides);
    const u = _u, v = _v, K = 0.7071;
    if (capA) { if (ra > point) { this.ring(ax - dx * ra, ay - dy * ra, az - dz * ra, u.x, u.y, u.z, v.x, v.y, v.z, 0); this.ring(ax - dx * ra * K, ay - dy * ra * K, az - dz * ra * K, u.x, u.y, u.z, v.x, v.y, v.z, ra * K); }
      else this.ring(ax - dx * ra, ay - dy * ra, az - dz * ra, u.x, u.y, u.z, v.x, v.y, v.z, 0); }
    this.ring(ax, ay, az, u.x, u.y, u.z, v.x, v.y, v.z, ra);
    if (rb > point) { this.ring(bx, by, bz, u.x, u.y, u.z, v.x, v.y, v.z, rb);
      if (capB) { this.ring(bx + dx * rb * K, by + dy * rb * K, bz + dz * rb * K, u.x, u.y, u.z, v.x, v.y, v.z, rb * K); this.ring(bx + dx * rb, by + dy * rb, bz + dz * rb, u.x, u.y, u.z, v.x, v.y, v.z, 0); } }
    else this.ring(bx + dx * rb, by + dy * rb, bz + dz * rb, u.x, u.y, u.z, v.x, v.y, v.z, 0);
    return this;
  }
  // a faceted ball (an ellipsoid with radii rx, ry, rz): poles up and down, `rings` bands between
  ball(cx, cy, cz, rx, sides = 6, ry = rx, rz = rx, rings = 3) {
    this.open(sides);
    for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + i / rings * Math.PI, r = Math.cos(a);
      this.ring(cx, cy + Math.sin(a) * ry, cz, 1, 0, 0, 0, 0, 1, i === 0 || i === rings ? 0 : r * rx, i === 0 || i === rings ? 0 : r * rz, (i % 2) * Math.PI / sides); }
    return this;
  }
  // a pipe through points [[x, y, z], ...] with a radius at each (number, or [r0, r1] end to end, or t => r);
  // the frame is carried along so it does not twist. ends: 'point' closes to a point, 'cap' rounds off, 'open' leaves holes
  tube(pts, radius, sides = 4, ends = 'point', ref = null) {
    const n = pts.length; if (n < 2) return this;
    const rad = t => typeof radius === 'function' ? radius(t) : Array.isArray(radius) ? radius[0] + (radius[1] - radius[0]) * t : radius;
    this.open(sides); let ux = 0, uy = 0, uz = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)], p = pts[i]; let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      if (i === 0) { if (ref) this.frame(dx, dy, dz, ref[0], ref[1], ref[2]); else this.frame(dx, dy, dz, 0, 1, 0); ux = _u.x; uy = _u.y; uz = _u.z; }
      else { const k = ux * dx + uy * dy + uz * dz; ux -= dx * k; uy -= dy * k; uz -= dz * k; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; }
      const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, r = rad(i / (n - 1));
      if (i === 0 && ends !== 'open') { if (ends === 'cap') { this.ring(p[0] - dx * r, p[1] - dy * r, p[2] - dz * r, ux, uy, uz, vx, vy, vz, 0); this.ring(p[0] - dx * r * 0.7, p[1] - dy * r * 0.7, p[2] - dz * r * 0.7, ux, uy, uz, vx, vy, vz, r * 0.7); } else this.ring(p[0], p[1], p[2], ux, uy, uz, vx, vy, vz, 0); }
      this.ring(p[0], p[1], p[2], ux, uy, uz, vx, vy, vz, r);
      if (i === n - 1 && ends !== 'open') { if (ends === 'cap') { this.ring(p[0] + dx * r * 0.7, p[1] + dy * r * 0.7, p[2] + dz * r * 0.7, ux, uy, uz, vx, vy, vz, r * 0.7); this.ring(p[0] + dx * r, p[1] + dy * r, p[2] + dz * r, ux, uy, uz, vx, vy, vz, 0); } else this.ring(p[0], p[1], p[2], ux, uy, uz, vx, vy, vz, 0); }
    }
    return this;
  }
  // a thin stick between two points (legs, feelers, strings): three sides, open ends (they are too thin to see into)
  // Far away a stick is widened in the vertex shader so it stays about a pixel wide instead of breaking into dots.
  stick(a, b, r = 0.012, r1 = r) { this.thin = true; this.capsule(a[0], a[1], a[2], r, b[0], b[1], b[2], r1, 3, false, false, 0); this.thin = false; return this; }
  // a thin pipe through points (a tail, a string, a feeler): like tube(), kept a pixel wide far away
  wire(pts, radius, sides = 3) { this.thin = true; this.tube(pts, radius, sides, 'open'); this.thin = false; return this; }
}
