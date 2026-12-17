// Batching for static decor: many small wireframe parts drawn as three objects (one fill mesh, one set of
// line segments, one additive "glass" mesh) instead of two draws per part. Colours go per vertex, so a whole
// model's worth of trim, props and creatures costs three draw calls. Use it for anything that never moves on
// its own; parts that animate stay separate objects.
//
//   const B = makeBatch();
//   B.wire(new THREE.BoxGeometry(1, 1, 1), 0xffc070, HULL, { p: [0, 1, 0], r: [0, 0.3, 0], s: 1 });
//   B.line([[0, 0, 0], [1, 1, 0]], 0x8a7a60);  B.glass(new THREE.CircleGeometry(0.3, 8), 0xffa040, { p: [...] });
//   group.add(B.build());
import * as THREE from 'three';
import { PAPER, paperMat, paperHex, GRAD_LOW, GRAD_TOP } from './paper.js';
import { Clay, FORM, clayMesh } from './claymesh.js';

const _o = new THREE.Object3D(), _c = new THREE.Color(), _v = new THREE.Vector3();
// t: a Matrix4, an Object3D, or { p: [x,y,z], r: [x,y,z] (radians, XYZ order), s: number | [x,y,z] }
export function toMatrix(t) {
  if (!t) return null;
  if (t.isMatrix4) return t;
  if (t.isObject3D) { t.updateMatrix(); return t.matrix; }
  _o.position.set(...(t.p || [0, 0, 0])); _o.rotation.set(...(t.r || [0, 0, 0]));
  const s = t.s ?? 1; if (typeof s === 'number') _o.scale.setScalar(s); else _o.scale.set(...s);
  _o.updateMatrix(); return _o.matrix.clone();
}

export function makeBatch() {
  const L = { p: [], c: [] }, F = { p: [], c: [] }, G = { p: [], c: [] }; let C = null;
  const push = (A, x, y, z, color) => { A.p.push(x, y, z); _c.setHex(color); A.c.push(_c.r, _c.g, _c.b); };
  // grad (paper look): paint the part a shade darker and cooler at its foot than at its top, in five flat steps
  function tris(geo, A, color, m, grad = false) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, i0 = A.p.length;
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); if (m) _v.applyMatrix4(m); push(A, _v.x, _v.y, _v.z, color); }
    if (!grad) return;
    let y0 = Infinity, y1 = -Infinity; for (let i = i0 + 1; i < A.p.length; i += 3) { y0 = Math.min(y0, A.p[i]); y1 = Math.max(y1, A.p[i]); }
    if (y1 - y0 < 1e-3) return;
    for (let i = i0; i < A.p.length; i += 3) { const k = Math.round((A.p[i + 1] - y0) / (y1 - y0) * 5) / 5; for (let j = 0; j < 3; j++) A.c[i + j] *= GRAD_LOW[j] + (GRAD_TOP[j] - GRAD_LOW[j]) * k; }
  }
  const B = {
    // a solid part with crisp edges (like wire() in assets.js); fill null = lines only
    wire(geo, color, fill = 0x07060a, t, th = 1) {
      const m = toMatrix(t);
      if (PAPER.on && fill !== null) { tris(geo, F, paperHex(color, fill), m, true); return B; }   // paper: the part in its own colour, no edge lines
      const e = new THREE.EdgesGeometry(geo, th), p = e.attributes.position;
      for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); if (m) _v.applyMatrix4(m); push(L, _v.x, _v.y, _v.z, color); }
      if (fill !== null) tris(geo, F, fill, m);
      return B;
    },
    // a solid fill with no lines at all (dark skins that only hide what is behind them)
    fill(geo, color, t) { tris(geo, F, PAPER.on ? paperHex(null, color) : color, toMatrix(t), PAPER.on); return B; },
    // lines only, all edges of a geometry (wireframe look for tiny parts)
    edges(geo, color, t, th = 1) { return B.wire(geo, color, null, t, th); },
    // a glowing pane: additive, see-through (windows, lamp glass, glowing goo)
    glass(geo, color, t) { tris(geo, G, color, toMatrix(t)); return B; },
    // a polyline (open, or closed with loop) as segments
    line(pts, color, { loop = false, t } = {}) {
      const m = toMatrix(t), P = pts.map(q => { const v = new THREE.Vector3(...q); return m ? v.applyMatrix4(m) : v; });
      const n = loop ? P.length : P.length - 1;
      for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % P.length]; push(L, a.x, a.y, a.z, color); push(L, b.x, b.y, b.z, color); }
      return B;
    },
    // paper look: a clay model (claymesh.js) built by fn(c) at placement t; every clay part of the batch is one draw
    clay(fn, t) { C ||= new Clay(FORM); const m = toMatrix(t); if (m) C.at(m, () => fn(C)); else fn(C); return B; },
    // raw segment pairs [[a, b], ...]
    segs(pairs, color, t) { for (const [a, b] of pairs) B.line([a, b], color, { t }); return B; },
    get counts() { return { lines: L.p.length / 6, tris: F.p.length / 9, glass: G.p.length / 9 }; },
    build({ glassOpacity = 0.55 } = {}) {
      const g = new THREE.Group();
      const geo = A => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); return b; };
      if (F.p.length) g.add(new THREE.Mesh(geo(F), PAPER.on ? paperMat({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
      if (C) { const m = clayMesh(C); g.add(m); g.userData.clay = m; }
      if (L.p.length) { const l = new THREE.LineSegments(geo(L), new THREE.LineBasicMaterial({ vertexColors: true })); g.add(l); g.userData.lines = l; }
      if (G.p.length) { const m = new THREE.Mesh(geo(G), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: glassOpacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.add(m); g.userData.glass = m; }
      return g;
    },
  };
  return B;
}

// a handful of small coloured dots in one draw (fairy lights, sparkles); returns Points with a .set(i, ...) helper
export function makeDots(pts, colors, size = 4, opacity = 1) {
  const g = new THREE.BufferGeometry(), c = [];
  for (let i = 0; i < pts.length; i++) { _c.setHex(colors[i % colors.length]); c.push(_c.r, _c.g, _c.b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const d = new THREE.Points(g, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity, depthWrite: false }));
  return d;
}
