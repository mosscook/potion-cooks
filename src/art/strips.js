// Paper strips: in the paper look every line object (THREE.Line, LineSegments, LineLoop with a plain line material)
// is drawn as flat strips of paper instead of hairlines. A strip has a real width in the world, so a leg, a rope or a
// fern stem gets thicker as you come close, like the stick limbs of the style lab's models, and it never gets
// thinner than about a pixel far away (the low-res picture has no pixels to spare for broken hairlines).
//
// Nothing that builds or animates a line rig changes: the line object stays where it is, with its geometry,
// material, visible flag and draw range, but sits on a layer no camera draws. A child mesh draws one quad per
// segment straight from the line's own position array (instancing, no copy for LineSegments and Line), and follows
// the line's colour, opacity and draw range every frame.
//
//   line.userData.stripW = 0.05     width in the line's own units (default 0.018); set it before the first frame
//   line.userData.strip = false     leave this one a hairline
import * as THREE from 'three';
import { GL_PAPER, paperUniforms } from './paper.js';

export const STRIP_W = 0.018;
const QUAD = new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3), QUAD_I = [0, 1, 2, 2, 1, 3];
const VERT = /* glsl */`
attribute vec3 iA, iB;
#ifdef USE_VC
attribute vec3 iCa, iCb;
#endif
uniform float uW, uViewH, uBend;
varying vec3 vC; varying float vD;
void main() {
  vec4 a = modelViewMatrix * vec4(iA, 1.0), b = modelViewMatrix * vec4(iB, 1.0);
  a.y -= uBend * a.z * a.z; b.y -= uBend * b.z * b.z;
  bool ortho = projectionMatrix[3][3] > 0.5;
  vec3 d = b.xyz - a.xyz; float len = length(d); vec3 dn = len > 1e-6 ? d / len : vec3(1.0, 0.0, 0.0);
  vec3 mid = mix(a.xyz, b.xyz, position.x);
  vec3 view = ortho ? vec3(0.0, 0.0, -1.0) : normalize(mid);
  vec3 side = cross(dn, view); float sl = length(side); side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
  float px = (ortho ? 2.0 : -mid.z * 2.0) / (projectionMatrix[1][1] * uViewH);    // one pixel, in view units, at this depth
  float hw = max(uW * length(modelMatrix[0].xyz) * 0.5, px * 0.62);
  vec3 p = mid + side * position.y * hw + dn * (position.x * 2.0 - 1.0) * min(hw, len) * 0.5;   // a little longer, so corners close
  vD = -p.z;
#ifdef USE_VC
  vC = mix(iCa, iCb, position.x);
#else
  vC = vec3(1.0);
#endif
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */`
uniform vec3 uCol; uniform float uOp;
varying vec3 vC; varying float vD;
${GL_PAPER}
void main() {
  vec3 c = uCol * vC;
#ifdef ADD
  gl_FragColor = vec4(c * (1.0 - floor(smoothstep(fogNear, fogFar, vD) * 4.0 + 0.5) / 4.0), uOp);   // light fades out, it does not turn to haze
#else
  gl_FragColor = vec4(paperHaze(c, vD), uOp);
#endif
}`;

// one instanced buffer per position / colour array, shared by every strip drawn from it
const BUFS = new WeakMap();
function bufFor(attr, stride) {
  let b = BUFS.get(attr);
  if (!b || b.array !== attr.array || b.stride !== stride) { b = new THREE.InstancedInterleavedBuffer(attr.array, stride); b.setUsage(attr.usage); b.seen = attr.version; BUFS.set(attr, b); }
  if (b.seen !== attr.version) { b.seen = attr.version; b.needsUpdate = true; }
  return b;
}
const direct = (a) => a && a.array instanceof Float32Array && !a.isInterleavedBufferAttribute && a.itemSize === 3;

function attach(line) {
  const mat = line.material;
  if (line.userData.strip === false || !mat || !mat.isLineBasicMaterial || mat.isLineDashedMaterial || !(line.layers.mask & 1)) { line.userData.strip = false; return null; }
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
    defines: { ...(mat.vertexColors ? { USE_VC: 1 } : {}), ...(mat.blending === THREE.AdditiveBlending ? { ADD: 1 } : {}) },
    uniforms: { ...paperUniforms(), uCol: { value: mat.color }, uOp: { value: mat.opacity }, uW: { value: line.userData.stripW ?? STRIP_W } } });
  m.color = mat.color;   // code that walks a model and recolours or fades every material finds the usual fields
  Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: v => { m.uniforms.uOp.value = v; } });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', QUAD); g.setIndex(QUAD_I); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.isStrip = true; mesh.matrixAutoUpdate = false; mesh.matrixWorldNeedsUpdate = true;
  const st = { mesh, m, pos: null, arr: null, ver: -1, n: -1, own: null, lineMat: mat };
  line.userData.strip = st; line.layers.set(31); line.add(mesh);
  return st;
}

// lay the strip's instance attributes over the line's arrays (or over a copy, for loops and indexed lines)
function bind(line, st) {
  const lg = line.geometry, pos = lg.attributes.position, col = lg.attributes.color, g = st.mesh.geometry, vc = !!st.m.defines.USE_VC;
  const strip = line.isLine && !line.isLineSegments && !line.isLineLoop, pairs = line.isLineSegments;
  if ((strip || pairs) && !lg.index && direct(pos) && (!vc || direct(col))) {
    const stride = pairs ? 6 : 3, pb = bufFor(pos, stride);
    g.setAttribute('iA', new THREE.InterleavedBufferAttribute(pb, 3, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(pb, 3, 3));
    if (vc) { const cb = bufFor(col, stride); g.setAttribute('iCa', new THREE.InterleavedBufferAttribute(cb, 3, 0)); g.setAttribute('iCb', new THREE.InterleavedBufferAttribute(cb, 3, 3)); }
    st.own = null; st.segs = (n) => pairs ? n >> 1 : Math.max(0, n - 1); st.max = pairs ? pos.count >> 1 : pos.count - 1;
    return;
  }
  // the general case: copy segment by segment
  const idx = lg.index, n = idx ? idx.count : pos.count, loop = line.isLineLoop, segs = pairs ? n >> 1 : Math.max(0, loop ? n : n - 1);
  const P = new Float32Array(Math.max(1, segs) * 6), C = vc && col ? new Float32Array(Math.max(1, segs) * 6) : null, at = (i) => idx ? idx.getX(i) : i;
  st.own = () => {
    for (let s = 0; s < segs; s++) { const i = at(pairs ? s * 2 : s), j = at(pairs ? s * 2 + 1 : (s + 1) % n);
      P[s * 6] = pos.getX(i); P[s * 6 + 1] = pos.getY(i); P[s * 6 + 2] = pos.getZ(i); P[s * 6 + 3] = pos.getX(j); P[s * 6 + 4] = pos.getY(j); P[s * 6 + 5] = pos.getZ(j);
      if (C) { C[s * 6] = col.getX(i); C[s * 6 + 1] = col.getY(i); C[s * 6 + 2] = col.getZ(i); C[s * 6 + 3] = col.getX(j); C[s * 6 + 4] = col.getY(j); C[s * 6 + 5] = col.getZ(j); } }
    pb.needsUpdate = true; if (cb) cb.needsUpdate = true;
  };
  const pb = new THREE.InstancedInterleavedBuffer(P, 6), cb = C ? new THREE.InstancedInterleavedBuffer(C, 6) : null;
  g.setAttribute('iA', new THREE.InterleavedBufferAttribute(pb, 3, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(pb, 3, 3));
  if (vc) { const b = cb || new THREE.InstancedInterleavedBuffer(new Float32Array(P.length).fill(1), 6); g.setAttribute('iCa', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('iCb', new THREE.InterleavedBufferAttribute(b, 3, 3)); }
  st.segs = (k) => pairs ? Math.min(segs, k >> 1) : Math.min(segs, loop ? k : k - 1); st.max = segs; st.own();
}

function sync(line) {
  let st = line.userData.strip;
  if (st === false) return;
  if (st === undefined) { st = attach(line); if (!st) return; }
  const lg = line.geometry, pos = lg?.attributes.position, mesh = st.mesh, mat = line.material;
  if (!pos || !pos.count) { mesh.visible = false; return; }
  if (st.pos !== pos || st.arr !== pos.array || st.idx !== lg.index) { st.pos = pos; st.arr = pos.array; st.idx = lg.index; st.ver = pos.version; bind(line, st); }
  else if (st.ver !== pos.version || (lg.attributes.color && st.cver !== lg.attributes.color.version)) {
    st.ver = pos.version; st.cver = lg.attributes.color?.version;
    if (st.own) st.own(); else { bufFor(pos, line.isLineSegments ? 6 : 3); if (st.m.defines.USE_VC && lg.attributes.color) bufFor(lg.attributes.color, line.isLineSegments ? 6 : 3); }
  }
  const dr = lg.drawRange, count = Math.min(dr.count, (lg.index ? lg.index.count : pos.count) - dr.start);
  mesh.geometry.instanceCount = dr.start ? st.max : Math.max(0, Math.min(st.max, st.segs(count)));
  if (mat !== st.lineMat && mat?.color) { st.lineMat = mat; st.m.uniforms.uCol.value = mat.color; st.m.color = mat.color; }
  st.m.uniforms.uOp.value = mat.opacity; st.m.transparent = mat.transparent || mat.opacity < 1; st.m.depthTest = mat.depthTest; st.m.depthWrite = mat.depthWrite && !st.m.transparent;
  st.m.blending = mat.blending; mesh.visible = mat.visible !== false && mesh.geometry.instanceCount > 0; mesh.renderOrder = line.renderOrder;
  if (line.userData.stripW !== undefined) st.m.uniforms.uW.value = line.userData.stripW;
}

// every line object passes through updateMatrixWorld once a frame before it is drawn: that is where it gets its strip
let hooked = false;
export function hookStrips() {
  if (hooked) return; hooked = true;
  const base = THREE.Object3D.prototype.updateMatrixWorld;
  THREE.Line.prototype.updateMatrixWorld = function (force) { sync(this); base.call(this, force); };
}
