// Clay: a small kit for building solid, vertex-coloured models. It began in the style lab (styles.html) and is how
// the game builds its models for the paper look.
// A model is a pile of simple shapes (balls, lathes, tubes, slabs) baked into ONE geometry with per-vertex
// colour, so a whole character or the whole forest floor is a single draw call and needs no textures or lights.
// The same builder code makes every style: the `form` says how round or faceted the shapes come out.
// The game's side of it is claymesh.js: `clay(c => { ... })` builds a model in the paper form and returns its mesh,
// and `ClayBuf` is for models that are rebuilt as they move (spirit flames, the Beast).
//
// Vertex data written here and read by the shaders (stylelab/looks.js in the lab, claymesh.js in the game):
//   position, normal
//   aColor (rgb)   surface colour, with an optional bottom-to-top gradient (painted shading for free)
//   aux.x  glow    how much the surface shines by itself (mind-eye orbs, runes, potion liquid)
//   aux.y  sway    how far the vertex moves in the wind / flame flicker (0 at the root, more toward the tip)
//   aux.z  gloss   highlight strength (glass, beetle shell)
//   aux.w  phase   so a plant or a flame moves as one thing but out of step with its neighbours
//   aHull (xyz)    the normal averaged over every vertex at the same spot: the outline shell is pushed along it,
//                  so outlines stay closed on faceted shapes
import * as THREE from 'three';

const V = (a) => (a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]));
const _c = new THREE.Color(), _d = new THREE.Color();

// a placement: position, rotation (radians, XYZ order), scale
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}

// seeded random numbers, so every style builds the same scene
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Clay {
  // form: { seg: roundness (1 = default ring counts), flat: faceted shading, ico: icosahedron detail for faceted balls,
  //         round: slab bevel (0..0.5 of the smallest side), paint: hex -> hex (the style's palette) }
  constructor(form = {}) {
    this.form = { seg: 1, flat: false, ico: 1, round: 0.25, ...form };
    this.pos = []; this.nor = []; this.col = []; this.aux = [];
    this.stack = [new THREE.Matrix4()];
    this.wind = null;      // { k, y0, h, pow }: sway grows with height above y0
    this.phase = 0;
  }
  get top() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  // run fn with everything it adds placed by m
  at(m, fn) { this.push(m); fn(); this.pop(); return this; }
  // everything added until calm() sways as one plant / flame: k = how far, h = its height above the current origin
  sway(k, h, pow = 1.5, phase = 0) {
    const o = new THREE.Vector3().setFromMatrixPosition(this.top), s = new THREE.Vector3().setFromMatrixScale(this.top);
    this.wind = { k, y0: o.y, h: h * s.y, pow }; this.phase = phase; return this;
  }
  calm() { this.wind = null; return this; }
  segs(n, lod = 1) { return Math.max(3, Math.round(n * this.form.seg * lod)); }
  hex(h) { return this.form.paint ? this.form.paint(h) : h; }

  // Bake a three geometry in. o: { m, color, top, glow, gloss, flat, warp(v), fixed }
  //   color/top: colour at the shape's bottom / top (top defaults to color). glow: number or [bottom, top].
  add(geo, o = {}) {
    if (o.warp) {
      const p = geo.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); o.warp(v); p.setXYZ(i, v.x, v.y, v.z); }
      geo.computeVertexNormals();
    }
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color;   // K: the geometry brings its own colours
    const mat = o.m ? this.top.clone().multiply(o.m) : this.top, nm = new THREE.Matrix3().getNormalMatrix(mat);
    const flip = mat.determinant() < 0, flat = o.flat ?? this.form.flat;
    let y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const span = y1 - y0 || 1;
    _c.setHex(this.hex(o.color ?? 0xffffff)); _d.setHex(this.hex(o.top ?? o.color ?? 0xffffff));
    const g0 = Array.isArray(o.glow) ? o.glow[0] : o.glow || 0, g1 = Array.isArray(o.glow) ? o.glow[1] : g0;
    const gloss = o.gloss || 0, w = this.wind, v = new THREE.Vector3(), n = new THREE.Vector3(), tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const order = flip ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < P.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const j = i + order[k], t = (P.getY(j) - y0) / span;
        v.fromBufferAttribute(P, j).applyMatrix4(mat); tri[k].copy(v);
        n.fromBufferAttribute(N, j).applyMatrix3(nm).normalize();
        this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z);
        if (K) this.col.push(K.getX(j), K.getY(j), K.getZ(j));
        else this.col.push(_c.r + (_d.r - _c.r) * t, _c.g + (_d.g - _c.g) * t, _c.b + (_d.b - _c.b) * t);
        const sw = w && !o.fixed ? w.k * Math.pow(Math.min(1, Math.max(0, (v.y - w.y0) / w.h)), w.pow) : 0;
        this.aux.push(g0 + (g1 - g0) * t, sw, gloss, this.phase);
      }
      if (flat) {
        n.crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0])).normalize();
        const e = this.nor.length - 9;
        for (let k = 0; k < 3; k++) { this.nor[e + k * 3] = n.x; this.nor[e + k * 3 + 1] = n.y; this.nor[e + k * 3 + 2] = n.z; }
      }
    }
    return this;
  }

  // ---- shapes (all unit sized: place and scale them with o.m) ----
  ball(o = {}) {
    const lod = o.lod ?? 1;
    const g = (o.flat ?? this.form.flat)
      ? (lod < 0.4 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, lod < 0.6 ? 0 : lod > 1.6 ? this.form.ico + 1 : this.form.ico))   // lod under 0.4: a bead (8 facets)
      : new THREE.SphereGeometry(1, this.segs(12, lod), this.segs(8, lod));
    if (o.dome != null) { const w0 = o.warp, k = o.dome; o = { ...o, warp: (v) => { if (v.y < 0) v.y *= k; w0?.(v); } }; }   // shallow underside
    return this.add(g, o);
  }
  // profile: [[radius, y], ...] from the bottom up, spun around Y
  lathe(profile, o = {}) {
    let pts = profile.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]));
    if (!(o.flat ?? this.form.flat) && o.smooth !== false && pts.length > 2) pts = new THREE.SplineCurve(pts).getPoints(Math.round(pts.length * 2 * Math.min(1.5, this.form.seg)));
    return this.add(new THREE.LatheGeometry(pts, o.sides ?? this.segs(12, o.lod ?? 1)), o);
  }
  // a pipe through points, radius number | [start, end] | t => r. o.curve bends it smoothly, o.sides = corners around
  tube(points, radius, o = {}) {
    let P = points.map(V);
    if (o.curve && P.length > 2) P = new THREE.CatmullRomCurve3(P).getPoints((P.length - 1) * (this.form.flat ? 2 : 4));
    const sides = o.sides ?? (this.form.flat ? 4 : Math.max(5, this.segs(6))), n = P.length;
    const rad = (t) => (typeof radius === 'function' ? radius(t) : Array.isArray(radius) ? radius[0] + (radius[1] - radius[0]) * t : radius);
    const pos = [], nor = [], idx = [], T = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      T.copy(P[Math.min(i + 1, n - 1)]).sub(P[Math.max(i - 1, 0)]).normalize();
      if (i === 0) { U.set(0, 1, 0); if (Math.abs(T.y) > 0.9) U.set(1, 0, 0); U.cross(T).normalize(); }
      else { U.sub(W.copy(T).multiplyScalar(U.dot(T))).normalize(); }   // carry the frame along
      W.crossVectors(T, U);
      const r = Math.max(rad(i / (n - 1)), 0.0005);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2, cx = Math.cos(a), sy = Math.sin(a);
        const nx = U.x * cx + W.x * sy, ny = U.y * cx + W.y * sy, nz = U.z * cx + W.z * sy;
        pos.push(P[i].x + nx * r, P[i].y + ny * r, P[i].z + nz * r); nor.push(nx, ny, nz);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) {
      const a = i * sides + s, b = i * sides + (s + 1) % sides, c = a + sides, d = b + sides;
      idx.push(a, b, c, b, d, c);
    }
    // end caps
    for (const end of [0, n - 1]) {
      const ci = pos.length / 3, dir = end ? 1 : -1;
      T.copy(P[end ? n - 1 : 1]).sub(P[end ? n - 2 : 0]).normalize().multiplyScalar(dir);
      pos.push(P[end].x, P[end].y, P[end].z); nor.push(T.x, T.y, T.z);
      for (let s = 0; s < sides; s++) { const a = end * sides + s, b = end * sides + (s + 1) % sides; if (end) idx.push(a, b, ci); else idx.push(b, a, ci); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    return this.add(g, o);
  }
  // a slab w x h x d, centred. Rounded by the form's bevel; o.taper narrows the top, o.rough knocks the corners about (stone)
  slab(w, h, d, o = {}) {
    const r = Math.min(w, h, d) * (o.round ?? this.form.round), flat = o.flat ?? this.form.flat;
    const g = new THREE.BoxGeometry(w, h, d, r > 0 && !flat ? 3 : 1, r > 0 && !flat ? 3 : 1, r > 0 && !flat ? 3 : 1);
    const half = [w / 2, h / 2, d / 2], p = g.attributes.position, nrm = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3();
    const R = o.rough ? rng(o.seed || 7) : null, jit = new Map();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (r > 0 && !flat) {
        // move the inner grid lines to where the bevel starts, then pull the rim onto a rounded corner
        for (const ax of ['x', 'y', 'z']) { const hh = half['xyz'.indexOf(ax)], a = Math.abs(v[ax]); if (a < hh - 1e-6 && a > 1e-6) v[ax] = Math.sign(v[ax]) * (hh - r); }
        q.set(THREE.MathUtils.clamp(v.x, -half[0] + r, half[0] - r), THREE.MathUtils.clamp(v.y, -half[1] + r, half[1] - r), THREE.MathUtils.clamp(v.z, -half[2] + r, half[2] - r));
        const dlt = v.clone().sub(q);
        if (dlt.lengthSq() > 1e-10) { dlt.normalize(); v.copy(q).addScaledVector(dlt, r); nrm.setXYZ(i, dlt.x, dlt.y, dlt.z); }
      }
      if (o.taper) { const k = 1 - o.taper * (v.y / h + 0.5); v.x *= k; v.z *= k; }
      if (R) {   // the same nudge for every copy of a corner, so the slab stays closed
        const key = `${Math.round(v.x * 50)},${Math.round(v.y * 50)},${Math.round(v.z * 50)}`;
        if (!jit.has(key)) jit.set(key, [(R() - 0.5) * o.rough, (R() - 0.5) * o.rough, (R() - 0.5) * o.rough]);
        const j = jit.get(key); v.x += j[0]; v.y += j[1]; v.z += j[2];
      }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return this.add(g, o);
  }
  // a flat cut-paper leaf in the local xz plane: from the origin out along +x, length 1, width 1 (place and scale with o.m).
  // Both faces are added, so it shows from above and below. o.bend lifts the tip.
  leaf(o = {}) {
    const b = o.bend ?? 0.15, P = [0, 0, 0, 0.45, b * 0.6, 0.5, 1, b, 0, 0.45, b * 0.6, -0.5], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
    const f = g.toNonIndexed(); f.computeVertexNormals(); return this.add(f, o);
  }
  // upright cylinder, base at y 0, height 1, radius rb at the bottom and rt at the top
  cyl(rb, rt, o = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, 1, o.sides ?? this.segs(10, o.lod ?? 1)); g.translate(0, 0.5, 0);
    return this.add(g, o);
  }

  // a vessel spun from a profile, filled to `level`: liquid below, glass above (two colours meeting on a clean ring)
  vessel(profile, level, liquid, glass, o = {}) {
    const low = [], high = [];
    for (let i = 0; i < profile.length; i++) {
      const p = profile[i], q = profile[i + 1];
      (p[1] <= level ? low : high).push(p);
      if (q && p[1] < level && q[1] > level) { const t = (level - p[1]) / (q[1] - p[1]), cut = [p[0] + (q[0] - p[0]) * t, level]; low.push(cut); high.push(cut); }
    }
    if (low.length > 1) this.lathe(low, { smooth: false, ...o, ...liquid });
    if (high.length > 1) this.lathe(high, { smooth: false, ...o, ...glass });
    return this;
  }

  // hull: false skips the outline normals (the game draws no outline shells)
  build({ hull = true } = {}) {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aux', new THREE.Float32BufferAttribute(this.aux, 4));
    g.computeBoundingSphere(); g.boundingSphere.radius += 1.5;   // room for sway and the outline
    g.userData.tris = n / 3;
    if (!hull) return g;
    // outline normals: average over the vertices that share a spot
    const sum = new Map(), hullN = new Float32Array(n * 3), key = (i) => `${Math.round(this.pos[i * 3] * 200)},${Math.round(this.pos[i * 3 + 1] * 200)},${Math.round(this.pos[i * 3 + 2] * 200)}`;
    for (let i = 0; i < n; i++) {
      const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = [0, 0, 0, new Set()]);
      const tag = `${Math.round(this.nor[i * 3] * 20)},${Math.round(this.nor[i * 3 + 1] * 20)},${Math.round(this.nor[i * 3 + 2] * 20)}`;
      if (!s[3].has(tag)) { s[3].add(tag); s[0] += this.nor[i * 3]; s[1] += this.nor[i * 3 + 1]; s[2] += this.nor[i * 3 + 2]; }   // each face direction counts once
    }
    for (let i = 0; i < n; i++) { const s = sum.get(key(i)), l = Math.hypot(s[0], s[1], s[2]) || 1; hullN[i * 3] = s[0] / l; hullN[i * 3 + 1] = s[1] / l; hullN[i * 3 + 2] = s[2] / l; }
    g.setAttribute('aHull', new THREE.BufferAttribute(hullN, 3));
    return g;
  }
}
