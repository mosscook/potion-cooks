// The cloud lab's techniques. Each takes the same blobs ([x, y, z, r] spheres) and makes a cloud its own way:
//   make(blobs, { tint, seed, dynamic }) -> { group, mats, setBlobs(list), update(camera)?, tris() }
// A technique with `layer: true` is drawn into the small cloud layer and laid over the picture (see clouds.html).
import * as THREE from 'three';
import { SKY, GLSL_SKY, GLSL_DEBUG, GLSL_DEBUG_LATE, GLSL_BLOB_VARY, blobMesh, cloudMaterial } from '../art/cloud-kit.js';
import { CloudLayer, ShellClouds, FRAG_FRAY, VERT_PUFF, FRAG_PUFF, puffMesh } from '../art/clouds.js';
import { FRAG_FACET } from '../art/cloud-floor.js';

const U = (v) => ({ value: v });
const head = `${GLSL_SKY}\n${GLSL_BLOB_VARY}\n`;
const handle = (meshes, extra = {}) => {
  const group = new THREE.Group(); for (const m of meshes) group.add(m);
  return { group, mats: meshes.map(m => m.material), setBlobs: (l) => meshes.forEach(m => m.setBlobs?.(l)), tris: () => meshes.reduce((s, m) => s + (m.userData.tris || 0), 0), ...extra };
};

// ---------------------------------------------------------------- 1 plain spheres (the placeholder look)
const FRAG_SOLID = head + /* glsl */`
void main() {
  ${GLSL_DEBUG}
  ${GLSL_DEBUG_LATE}
  vec3 V = normalize(cameraPosition - vW);
  float lift, crease = billow(vO + vSeed * 7.0, lift);
  gl_FragColor = vec4(cloudFog(cloudShade(normalize(vN), V, max(vAO, crease * 0.5), vTint, lift), vW), 1.0);
}`;
const solidMat = (u = {}) => cloudMaterial({ fragmentShader: FRAG_SOLID, uniforms: u });

// ---------------------------------------------------------------- 4 shells: the fur trick, tufts cut out of stacked skins
const FRAG_SHELL = head + /* glsl */`
uniform float uFreq, uThin;
void main() {
  ${GLSL_DEBUG}
  vec3 V = normalize(cameraPosition - vW);
  float nz = fluffNoise(vO * uFreq + vSeed);
  float ndv = max(dot(normalize(vNs), V), 0.0);
  float keep = nz - mix(0.1, 0.86, pow(vH, uThin)) - (1.0 - ndv) * 0.1 * vH;
  if (vH > 0.001 && keep < (ign(gl_FragCoord.xy) - 0.5) * 0.14) discard;
  ${GLSL_DEBUG_LATE}
  float lift, crease = billow(vO + vSeed * 7.0, lift);
  vec3 col = cloudShade(normalize(vN), V, max(max(vAO, crease * 0.5), (1.0 - vH) * 0.22), vTint, lift);
  gl_FragColor = vec4(col * mix(0.9, 1.06, vH), 1.0);
}`;

// ---------------------------------------------------------------- 7 volume: a baked density block, ray marched
const VERT_VOL = /* glsl */`
varying vec3 vO;
void main() { vO = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG_VOL = /* glsl */`${GLSL_SKY}
uniform highp sampler3D uVol; uniform vec3 uBoxMin, uBoxSize, uCamObj, uLightObj, uTint; uniform float uErode, uFreq, uThick, uSeed;
uniform mat4 modelMatrix, projectionMatrix;
varying vec3 vO;
void main() {
  ${GLSL_DEBUG}
  vec3 rd = normalize(vO - uCamObj), inv = 1.0 / rd;
  vec3 t0 = (uBoxMin - uCamObj) * inv, t1 = (uBoxMin + uBoxSize - uCamObj) * inv, tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(max(tn.x, tn.y), tn.z), 0.0), tF = min(min(tf.x, tf.y), tf.z);
  if (tF <= tN) discard;
  float dt = (tF - tN) / float(STEPS), t = tN + dt * ign(gl_FragCoord.xy + uFrame * 5.588), hit = -1.0;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = uCamObj + rd * t, u = (p - uBoxMin) / uBoxSize;
    float base = texture(uVol, u).r;
    if (base > 0.12) {
      float d = clamp((base - 0.5 + (fluffNoise(p * uFreq + uSeed) - 0.5) * uErode) * 5.0, 0.0, 1.0);
      if (d > 0.0) {
        float lit = clamp(0.55 + (base - texture(uVol, u + uLightObj).r) * 2.6, 0.0, 1.0);
        vec3 c = cloudRamp(lit * (1.0 - 0.35 * smoothstep(0.55, 1.0, base)), uTint);
        float a = 1.0 - exp(-d * uThick * dt);
        acc.rgb += (1.0 - acc.a) * a * c; acc.a += (1.0 - acc.a) * a;
        if (hit < 0.0 && acc.a > 0.5) hit = t;
        if (acc.a > 0.97) break;
      }
    }
    t += dt;
  }
  if (acc.a < 0.004) discard;
  vec4 cp = projectionMatrix * viewMatrix * modelMatrix * vec4(uCamObj + rd * (hit < 0.0 ? tF : hit), 1.0);
  gl_FragDepth = hit < 0.0 ? 0.9999999 : cp.z / cp.w * 0.5 + 0.5;
  gl_FragColor = acc;       // premultiplied
}`;
function bakeVolume(blobs, out) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], ravg = 0, n = 0;
  for (const b of blobs) { if (b[3] <= 0.001) continue; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b[k] - b[3]); hi[k] = Math.max(hi[k], b[k] + b[3]); } ravg += b[3]; n++; }
  if (!n) { lo = [0, 0, 0]; hi = [0.1, 0.1, 0.1]; ravg = 0.1; n = 1; }
  ravg /= n; const pad = ravg * 0.45, band = ravg * 0.9, k = 5 / ravg;
  const size = [0, 1, 2].map(i => hi[i] - lo[i] + pad * 2), min = lo.map(v => v - pad), cell = Math.max(...size) / (out.res || 36);
  const dim = out.dim || size.map(s => Math.max(6, Math.min(48, Math.ceil(s / cell))));
  const data = out.data && out.data.length === dim[0] * dim[1] * dim[2] ? out.data : new Uint8Array(dim[0] * dim[1] * dim[2]);
  for (let z = 0, i = 0; z < dim[2]; z++) for (let y = 0; y < dim[1]; y++) for (let x = 0; x < dim[0]; x++, i++) {
    const px = min[0] + (x + 0.5) / dim[0] * size[0], py = min[1] + (y + 0.5) / dim[1] * size[1], pz = min[2] + (z + 0.5) / dim[2] * size[2];
    let sum = 0;   // smooth union of the spheres
    for (const b of blobs) { if (b[3] <= 0.001) continue; sum += Math.exp(-k * (Math.hypot(px - b[0], py - b[1], pz - b[2]) - b[3])); }
    const d = sum > 0 ? -Math.log(sum) / k : 1e3;
    data[i] = Math.max(0, Math.min(255, Math.round((0.5 - d / band) * 255)));
  }
  out.data = data; out.dim = dim; out.min = min; out.size = size; out.step = ravg * 0.42;
  return out;
}

// ---------------------------------------------------------------- the list
export const METHODS = [
  {
    id: 'spheres', name: 'Plain balls', short: 'Balls',
    blurb: 'The placeholder: solid balls with the moonlit shading. Every other test starts from these same balls.',
    params: [],
    init(m) { m.mat = solidMat(m.u); },
    make(m, blobs, o) { return handle([blobMesh(blobs, m.mat, o)]); },
  },
  {
    id: 'facet', name: 'Faceted', short: 'Faceted',
    blurb: 'Low-poly and angular: the same balls with every triangle one flat colour, dim from above, pearly where the moon catches a facet and warm underneath. No fluff at all, and the cheapest look here.',
    params: [['uDim', 'Light from above', 0, 1.5, 0.95], ['uIrid', 'Pearl in the moonlight', 0, 1, 0.45], ['uMoonK', 'Moonlight', 0, 1.5, 0.8]],
    toggles: [['chunky', 'Chunkier (80 triangles a ball)', true, true]],
    init(m) { m.mat = cloudMaterial({ fragmentShader: FRAG_FACET, uniforms: m.u }); },
    make(m, blobs, o) { return handle([blobMesh(blobs, m.mat, { ...o, detail: m.on.chunky ? 1 : 2 })]); },
  },
  {
    id: 'fray', faceOut: 0.1, name: 'Frayed edge', short: 'Frayed',
    blurb: 'One layer, no blending. Near its outline each ball breaks up into drifting noise, as dots or as a paper-cut edge.',
    params: [['uWisp', 'Wispiness', 0, 1.6, 0.85], ['uEdge', 'Edge softness', 0.02, 0.7, 0.34], ['uFreq', 'Wisp size', 0.05, 0.6, 0.2]],
    toggles: [['cut', 'Cut edge, no dots', false]],
    init(m) { m.u.uCut = U(0); m.u.uAlpha = U(0); m.u.uGrow = U(1.12); m.mat = cloudMaterial({ fragmentShader: FRAG_FRAY, uniforms: m.u }); },
    apply(m) { m.u.uCut.value = m.on.cut ? 1 : 0; },
    make(m, blobs, o) { return handle([blobMesh(blobs, m.mat, o)]); },
  },
  {
    id: 'rim', faceOut: 0.13, name: 'Soft rim', short: 'Soft rim',
    blurb: 'A solid core with one see-through skin around it that fades out at the outline. Two layers, blended, never sorted.',
    params: [['uWisp', 'Wispiness', 0, 1.6, 0.7], ['uEdge', 'Edge softness', 0.02, 0.9, 0.55], ['uFreq', 'Wisp size', 0.05, 0.6, 0.2]],
    init(m) {
      m.core = solidMat({ uGrow: U(0.84) });
      m.u.uCut = U(0); m.u.uAlpha = U(1); m.u.uGrow = U(1.16);
      m.mat = cloudMaterial({ fragmentShader: FRAG_FRAY, uniforms: m.u, transparent: true, depthWrite: false });
    },
    make(m, blobs, o) { const skin = blobMesh(blobs, m.mat, o); skin.renderOrder = 2; return handle([blobMesh(blobs, m.core, o), skin]); },
  },
  {
    id: 'shell', faceOut: 0.2, name: 'Shell fluff', short: 'Shells',
    blurb: 'The fur trick from plush game characters: the ball is drawn again and again, a little bigger each time, with tufts cut out of each skin.',
    params: [['uFluff', 'Fluff length', 0.05, 0.6, 0.3], ['uFreq', 'Tuft size', 0.08, 1.2, 0.38], ['uThin', 'Tapering', 0.4, 2, 0.8]],
    counts: [['shells', 'Skins', [4, 6, 8, 12, 16], 8]],
    init(m) { m.mat = cloudMaterial({ fragmentShader: FRAG_SHELL, uniforms: m.u, defines: { SHELLS: 1 } }); },
    make(m, blobs, o) { return handle([blobMesh(blobs, m.mat, { ...o, shells: m.n.shells, detail: 2 })]); },
  },
  {
    id: 'lean', faceOut: 0.2, name: 'Lean shells', short: 'Lean shells',
    blurb: 'The shell look with most of its work taken out: a solid ball drawn first, five skins on a coarser ball, and far away the skins that would sit within a couple of pixels of each other are dropped.',
    params: [['uFluff', 'Fluff length', 0.05, 0.6, 0.3], ['uFreq', 'Tuft size', 0.08, 1.2, 0.38], ['uThin', 'Tapering', 0.4, 2, 0.8], ['uShellPx', 'Drop skins closer than (px)', 0, 8, 2]],
    counts: [['shells', 'Skins', [3, 4, 5, 6, 8], 5]],
    toggles: [['coarse', 'Coarse skins', true, true]],
    // this one is the game's own module, art/clouds.js: the sliders here drive its uniforms
    init(m) {
      const v = (k) => m.u[k].value, sc = m.sc = new ShellClouds({ skins: m.n.shells, fluff: v('uFluff'), tuft: v('uFreq'), taper: v('uThin'), skinPx: v('uShellPx'), coarse: !!m.on.coarse });
      Object.assign(m.u, sc.u);
    },
    make(m, blobs, o) { m.sc.skins = m.n.shells; m.sc.coarse = !!m.on.coarse; const c = m.sc.cloud(blobs, o); return { group: c, mats: c.mats, setBlobs: c.setBlobs, tris: c.tris }; },
  },
  {
    id: 'puff', faceOut: 0.1, name: 'Puff cards', short: 'Puffs',
    blurb: 'A solid core covered in little camera-facing cotton balls, each a flat card shaded like a ball. The same cards work as loose smoke.',
    params: [['uPuff', 'Puff size', 0.5, 1.8, 1], ['uSoft', 'Edge softness', 0.05, 0.9, 0.5], ['uDome', 'Each puff rounded', 0, 1, 0.35]],
    toggles: [['blend', 'Soft blending (sorted)', true, true]],
    counts: [['density', 'Puffs', [0.3, 0.45, 0.62, 0.9], 0.62]],
    init(m) {
      m.core = solidMat({ uGrow: U(0.86) });
      m.u.uAlpha = U(1);
      m.mat = cloudMaterial({ vertexShader: VERT_PUFF, fragmentShader: FRAG_PUFF, uniforms: m.u });
    },
    apply(m) { const b = !!m.on.blend; m.u.uAlpha.value = b ? 1 : 0; m.mat.transparent = b; m.mat.depthWrite = !b; m.mat.needsUpdate = true; },
    make(m, blobs, o) {
      const puffs = puffMesh(blobs, m.mat, { ...o, cover: m.n.density, sorted: !!m.on.blend }); puffs.renderOrder = 2;
      return handle([blobMesh(blobs, m.core, o), puffs], { update: (cam) => puffs.sortFor(cam) });
    },
  },
  {
    id: 'layer', faceOut: 0.15, name: 'Soft layer', short: 'Soft layer', layer: true,
    blurb: 'The frayed balls, drawn small into their own picture, then blurred and laid over the scene. The blur turns the dots into real softness, at a fixed cost however many clouds there are.',
    params: [['uWisp', 'Wispiness', 0, 1.6, 1.2], ['uEdge', 'Edge softness', 0.02, 0.7, 0.5], ['uFreq', 'Wisp size', 0.05, 0.6, 0.2], ['blur', 'Blur', 0, 4, 1.4], ['halo', 'Silver lining', 0, 1.5, 0.6], ['swirl', 'Screen swirl', 0, 3, 0.5]],
    counts: [['scale', 'Layer size', [0.33, 0.5, 0.75, 1], 0.75]],
    toggles: [['puffs', 'Add puff cards', false, true]],
    // this one is the game's own module, art/clouds.js: the sliders here drive its uniforms
    init(m) {
      const v = (k) => m.u[k].value, cl = m.cl = new CloudLayer({ scale: m.n.scale, blur: v('blur'), halo: v('halo'), swirl: v('swirl'), wisp: v('uWisp'), edge: v('uEdge'), wispSize: v('uFreq') });
      Object.assign(m.u, { uWisp: cl.u.uWisp, uEdge: cl.u.uEdge, uFreq: cl.u.uFreq, blur: cl.over.uniforms.uBlur, halo: cl.over.uniforms.uHalo, swirl: cl.over.uniforms.uSwirl });
    },
    make(m, blobs, o) { const c = m.cl.cloud(blobs, { ...o, puffs: m.on.puffs }); return { group: c, mats: c.mats, setBlobs: c.setBlobs, tris: c.tris }; },
  },
  {
    id: 'fluff', faceOut: 0.15, name: 'Soft layer + puffs', short: 'Layer + puffs', layer: true,
    blurb: 'The soft layer with puff cards added to every cloud: a lumpier, fluffier outline, for the clouds that matter most. The puffs are dots too, so they still need no sorting.',
    params: [['uWisp', 'Wispiness', 0, 1.6, 1.2], ['uEdge', 'Edge softness', 0.02, 0.7, 0.5], ['uFreq', 'Wisp size', 0.05, 0.6, 0.2], ['blur', 'Blur', 0, 4, 1.4], ['halo', 'Silver lining', 0, 1.5, 0.6], ['swirl', 'Screen swirl', 0, 3, 0.5]],
    counts: [['scale', 'Layer size', [0.33, 0.5, 0.75, 1], 0.75]],
    toggles: [['puffs', 'Add puff cards', true, true]],
    // this one is the game's own module, art/clouds.js: the sliders here drive its uniforms
    init(m) {
      const v = (k) => m.u[k].value, cl = m.cl = new CloudLayer({ scale: m.n.scale, blur: v('blur'), halo: v('halo'), swirl: v('swirl'), wisp: v('uWisp'), edge: v('uEdge'), wispSize: v('uFreq') });
      Object.assign(m.u, { uWisp: cl.u.uWisp, uEdge: cl.u.uEdge, uFreq: cl.u.uFreq, blur: cl.over.uniforms.uBlur, halo: cl.over.uniforms.uHalo, swirl: cl.over.uniforms.uSwirl });
    },
    make(m, blobs, o) { const c = m.cl.cloud(blobs, { ...o, puffs: m.on.puffs }); return { group: c, mats: c.mats, setBlobs: c.setBlobs, tris: c.tris }; },
  },
  {
    id: 'volume', name: 'Ray-marched volume', short: 'Volume', layer: true,
    blurb: 'A real volume: each cloud is baked into a small 3D block of density and the shader steps through it. The most cloud-like, and by far the most work per pixel, so it is drawn small.',
    params: [['uErode', 'Wispiness', 0, 1.4, 0.75], ['uFreq', 'Wisp size', 0.05, 0.6, 0.22], ['uThick', 'Thickness', 1, 14, 7], ['blur', 'Blur', 0, 4, 1.1], ['halo', 'Silver lining', 0, 1.5, 0.3], ['swirl', 'Screen swirl', 0, 3, 0]],
    counts: [['scale', 'Layer size', [0.25, 0.33, 0.5, 0.75], 0.33], ['steps', 'Steps', [8, 12, 16, 24, 32], 16]],
    init(m) {
      const cl = m.cl = new CloudLayer({ scale: m.n.scale, blur: m.u.blur.value, halo: m.u.halo.value, swirl: m.u.swirl.value });
      Object.assign(m.u, { blur: cl.over.uniforms.uBlur, halo: cl.over.uniforms.uHalo, swirl: cl.over.uniforms.uSwirl });
    },
    make(m, blobs, o) {
      const bake = bakeVolume(blobs, o.dynamic ? { dim: [20, 20, 20] } : { res: 44 });
      const tex = new THREE.Data3DTexture(bake.data, ...bake.dim); tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType;
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
      const u = { ...m.u, uVol: U(tex), uBoxMin: U(new THREE.Vector3()), uBoxSize: U(new THREE.Vector3(1, 1, 1)), uCamObj: U(new THREE.Vector3()), uLightObj: U(new THREE.Vector3()), uTint: U(new THREE.Color(o.tint ?? 0xffffff)), uSeed: U((o.seed || 1) * 0.37) };
      const mat = cloudMaterial({ vertexShader: VERT_VOL, fragmentShader: FRAG_VOL, uniforms: u, defines: { STEPS: m.n.steps }, transparent: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat), inv = new THREE.Matrix4(), q = new THREE.Quaternion();
      const place = () => {
        u.uBoxMin.value.fromArray(bake.min); u.uBoxSize.value.fromArray(bake.size);
        const p = box.geometry.getAttribute('position'), base = box.userData.base || (box.userData.base = p.array.slice());
        for (let i = 0; i < p.count; i++) p.setXYZ(i, bake.min[0] + (base[i * 3] + 0.5) * bake.size[0], bake.min[1] + (base[i * 3 + 1] + 0.5) * bake.size[1], bake.min[2] + (base[i * 3 + 2] + 0.5) * bake.size[2]);
        p.needsUpdate = true; box.geometry.computeBoundingSphere();
      };
      place(); box.userData.tris = 12;
      box.onBeforeRender = (r, s, camera) => {
        inv.copy(box.matrixWorld).invert(); u.uCamObj.value.copy(camera.position).applyMatrix4(inv);
        box.getWorldQuaternion(q).invert();
        u.uLightObj.value.copy(SKY.uMoonDir.value).applyQuaternion(q).multiplyScalar(bake.step).divide(u.uBoxSize.value);
      };
      box.setBlobs = (list) => { bakeVolume(list, bake); tex.image.data = bake.data; tex.needsUpdate = true; place(); };
      return handle([box]);
    },
  },
];
for (const m of METHODS) {
  m.u = {}; m.on = {}; m.n = {};
  for (const [k, , , , def] of m.params) m.u[k] = U(def);
  for (const [k, , def] of m.toggles || []) m.on[k] = def;
  for (const [k, , , def] of m.counts || []) m.n[k] = def;
  m.init(m); m.apply?.(m);
}
