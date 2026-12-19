// Fluffy clouds for the game: the techniques the cloud lab (clouds.html) recommends.
//
// A cloud is a handful of balls, [x, y, z, r]. The balls are drawn "frayed" (their outlines break up into drifting
// dots) into a small picture of their own, the cloud layer, which is then blurred and laid over the scene by depth.
// The blur turns the dots into real softness with no sorting, however many clouds there are, and solid things
// (faces, potions, the airship) stay crisp in front of and inside the fluff.
//
//   import { CloudLayer, puffBall, cloudSea } from '../art/clouds.js';
//   const clouds = new CloudLayer();                 // one for the scene
//   scene.add(clouds.quad);                          // the blurred layer, drawn after the solid things
//   const c = clouds.cloud(puffBall(1), { tint: 0xffd3e6 });   // an Object3D: put it anywhere, move it, scale it
//   scene.add(c);                                    //   c.setBlobs(list) reshapes it (smoke, growing, popping)
//   // every frame, before renderer.render(scene, camera):
//   clouds.update(seconds); clouds.render(renderer, scene, camera);
//
// Options per cloud: tint, seed, flat (a cloud sea: no middle), puffs (add puff cards: fluffier outline, for heroes),
// clear ([[x, y, z, r]]: keep puff cards out of these spots, e.g. a face), dynamic (reshaped every frame).
// clouds.push(i, x, y, z, radius, strength) makes every cloud part round a point (an airship's hull, its wake).
// The moonlight, colours and look sliders are the SKY uniforms in cloud-kit.js.
// new CloudLayer({ direct: true }) skips the layer: the same frayed balls drawn straight into the scene (crisper,
// dotted outlines, cheapest).
//
// The other look is ShellClouds, further down: plush, furry clouds from cut-out skins, drawn straight into the scene.
import * as THREE from 'three';
import { SKY, initSky, GLSL_SKY, GLSL_DEBUG, GLSL_DEBUG_LATE, GLSL_PUSH, GLSL_BLOB_VARY, blobMesh, cloudMaterial, cloudBounds, readBlob, rng } from './cloud-kit.js';
export { SKY, puffBall, cloudBank, cloudSea, wisp } from './cloud-kit.js';

// ---- the frayed ball: one layer, no blending. Near its outline the ball breaks up into drifting noise, as dots
// (uAlpha 0: opaque, order never matters, and the cloud layer's blur turns the dots into softness) or as true alpha (uAlpha 1).
export const FRAG_FRAY = `${GLSL_SKY}\n${GLSL_BLOB_VARY}\n` + /* glsl */`
uniform float uEdge, uWisp, uFreq, uCut, uAlpha;
void main() {
  ${GLSL_DEBUG}
  vec3 V = normalize(cameraPosition - vW);
  float ndv = dot(normalize(vNs), V);
  float lift, crease = billow(vO + vSeed * 7.0, lift);
  float nz = fluffNoise(vO * uFreq + vSeed) * 0.6 + (1.0 - crease / max(uBillow, 0.01)) * 0.4;
  float a = smoothstep(0.03, 0.03 + uEdge, ndv + (nz - 0.62) * uWisp);
  if (uAlpha < 0.5) { if (a < mix(ign(gl_FragCoord.xy + uFrame * 5.588), 0.5, uCut)) discard; a = 1.0; }
  else if (a < 0.004) discard;
  gl_FragColor = vec4(cloudFog(cloudShade(normalize(vN), V, max(vAO, crease * 0.5), vTint, lift), vW), a);
}`;


// ---- puff cards: little camera-facing cotton balls scattered over the balls, each a flat card shaded like a ball.
// They give a lumpier, fluffier outline, and on their own they are smoke.
export const VERT_PUFF = /* glsl */`
attribute vec4 iPos, iNrm, iTint;      // (centre, size) (normal, seed) (rgb, shade)
uniform float uTime, uPuff;
varying vec2 vUv, vQ; varying vec3 vNw, vW, vTint; varying float vAO, vSeed;
${GLSL_PUSH}
void main() {
  float seed = iNrm.w, squash;
  vec4 w = modelMatrix * vec4(iPos.xyz, 1.0); w.xyz += pushAway(w.xyz, squash);
  vec4 mv = viewMatrix * w;
  float s = (1.0 - 0.45 * squash) * iPos.w * uPuff * length(modelMatrix[0].xyz) * (1.0 + 0.07 * sin(uTime * 1.3 + seed * 40.0));
  float ang = seed * 6.283 + uTime * 0.15 * (seed - 0.5);
  vec2 q = position.xy, rq = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
  mv.xy += rq * s; mv.z += s * 0.5;    // sit a little in front of the core, so the card never cuts into it
  vUv = rq; vQ = q; vNw = normalize(mat3(modelMatrix) * iNrm.xyz); vW = w.xyz; vTint = iTint.rgb; vAO = iTint.w; vSeed = seed;
  gl_Position = projectionMatrix * mv;
}`;
export const FRAG_PUFF = /* glsl */`${GLSL_SKY}
uniform float uSoft, uAlpha, uDome;
varying vec2 vUv, vQ; varying vec3 vNw, vW, vTint; varying float vAO, vSeed;
void main() {
  ${GLSL_DEBUG}
  float r = length(vQ);
  float nz = texture(uNoise, vec3(vQ * 0.21 + vSeed * 3.7, vSeed * 9.1 + uTime * 0.04)).r;
  float a = smoothstep(1.0, 1.0 - uSoft, r + (0.62 - nz) * 0.45); a *= a;   // squared: few stray dots far out, so no hairy fringe
  if (uAlpha < 0.5) { if (a < ign(gl_FragCoord.xy + uFrame * 5.588)) discard; a = 1.0; }
  else if (a < 0.004) discard;
  vec3 dome = vec3(vUv, sqrt(max(1.0 - dot(vUv, vUv), 0.0))) * mat3(viewMatrix);   // a ball's normal, from view to world
  vec3 N = normalize(mix(vNw, dome, uDome));
  vec3 V = normalize(cameraPosition - vW);
  gl_FragColor = vec4(cloudFog(cloudShade(N, V, vAO, vTint, 0.0, 0.25), vW), a);
}`;
const QUAD = new THREE.PlaneGeometry(2, 2);
export function puffMesh(blobs, material, { tint = 0xffffff, seed = 1, size = 0.5, cover = 0.62, dynamic = false, sorted = false, flat = false, clear = [] } = {}) {
  const geo = new THREE.InstancedBufferGeometry(); geo.index = QUAD.index; geo.setAttribute('position', QUAD.getAttribute('position'));
  const per = Math.max(4, Math.round(cover * 4 / (size * size))), max = blobs.length * per;
  const A = ['iPos', 'iNrm', 'iTint'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; });
  const src = [new Float32Array(max * 4), new Float32Array(max * 4), new Float32Array(max * 4)], col = new THREE.Color(tint), own = new THREE.Color();
  const R = rng(seed * 31 + 5), dirs = [], GA = Math.PI * (3 - Math.sqrt(5));
  for (let b = 0; b < blobs.length; b++) for (let i = 0; i < per; i++) {   // the same spread on every blob, each turned its own way
    const y = 1 - (i + 0.5) / per * 2, rad = Math.sqrt(1 - y * y), a = i * GA + b * 1.7 + R() * 0.5;
    dirs.push([Math.cos(a) * rad, y, Math.sin(a) * rad, R(), 0.8 + R() * 0.45]);
  }
  const mesh = new THREE.Mesh(geo, material); let count = 0;
  mesh.setBlobs = (list) => {
    const B = cloudBounds(list), rb = [], ro = []; let n = 0, rmax = 0; for (const b of list) rmax = Math.max(rmax, readBlob(b, rb)[3]);
    for (let b = 0; b < list.length && b * per < dirs.length; b++) {
      const [bx, by, bz, br, bt, bs, slot] = readBlob(list[b], rb); if (br <= 0.001) continue;
      const own0 = (slot >= 0 ? slot % blobs.length : b) * per;      // a blob that comes and goes keeps its own cards
      const t = bt !== undefined ? own.set(bt) : col, use = Math.max(3, Math.round(per * Math.min(1, 0.35 + 0.65 * br / rmax)));
      const ccx = flat ? bx : B.cx, ccy = flat ? by - br * 2.5 : B.cy, ccz = flat ? bz : B.cz;
      const tcx = ccx - bx, tcy = ccy - by, tcz = ccz - bz, dc = Math.hypot(tcx, tcy, tcz), off = flat ? 1 : Math.min(1, dc / Math.max(B.r, 1e-3) * 2.2);
      for (let i = 0; i < use; i++) {
        const d = dirs[own0 + i], px = bx + d[0] * br * 0.9, py = by + d[1] * br * bs * 0.9, pz = bz + d[2] * br * 0.9;
        let hidden = false;
        if (!dynamic) for (let o = 0; o < list.length; o++) { if (o === b) continue; const q = readBlob(list[o], ro); if (Math.hypot(px - q[0], (py - q[1]) / q[5], pz - q[2]) < q[3] * 0.82) { hidden = true; break; } }
        for (const c of clear) if (Math.hypot(px - c[0], py - c[1], pz - c[2]) < c[3]) { hidden = true; break; }   // keep the face clear
        if (hidden) continue;
        let nx = px - ccx, ny = py - ccy, nz = pz - ccz; const nl = Math.hypot(nx, ny, nz) || 1;
        nx = d[0] * 0.55 + nx / nl * 0.45; ny = d[1] * 0.55 + ny / nl * 0.45; nz = d[2] * 0.55 + nz / nl * 0.45;
        const ao = dc > 1e-4 ? Math.max(0, (d[0] * tcx + d[1] * tcy + d[2] * tcz) / dc) * off : 0, k = n * 4;
        src[0][k] = px; src[0][k + 1] = py; src[0][k + 2] = pz; src[0][k + 3] = br * size * d[4];
        src[1][k] = nx; src[1][k + 1] = ny; src[1][k + 2] = nz; src[1][k + 3] = d[3];
        src[2][k] = t.r; src[2][k + 1] = t.g; src[2][k + 2] = t.b; src[2][k + 3] = ao; n++;
      }
    }
    count = n; geo.instanceCount = n;
    for (let j = 0; j < 3; j++) { A[j].array.set(src[j]); A[j].needsUpdate = true; }
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(B.cx, B.cy, B.cz), B.r * 1.6 + 0.5);
    mesh.userData.tris = n * 2;
  };
  // blended puffs must be drawn far to near: sort the instances by depth for this camera
  const mv = new THREE.Matrix4(), order = new Uint32Array(max), key = new Float32Array(max);
  mesh.sortFor = (camera) => {
    if (!sorted) return;
    mv.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld); const e = mv.elements, p = src[0];
    for (let i = 0; i < count; i++) { order[i] = i; key[i] = e[2] * p[i * 4] + e[6] * p[i * 4 + 1] + e[10] * p[i * 4 + 2]; }
    const ord = order.subarray(0, count); ord.sort((a, b) => key[a] - key[b]);
    for (let j = 0; j < 3; j++) { const dst = A[j].array, s = src[j]; for (let i = 0; i < count; i++) { const o = ord[i] * 4, k = i * 4; dst[k] = s[o]; dst[k + 1] = s[o + 1]; dst[k + 2] = s[o + 2]; dst[k + 3] = s[o + 3]; } A[j].needsUpdate = true; }
  };
  mesh.setBlobs(blobs);
  return mesh;
}


// ---- the cloud layer
const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const FRAG_OVER = /* glsl */`
uniform sampler2D tCol, tDepth; uniform highp sampler3D uNoise; uniform vec2 uTexel, uNearFar; uniform float uBlur, uSwirl, uAspect, uTime, uHalo, uBias; uniform vec3 uRim;
varying vec2 vUv;
void main() {
  vec2 uv = vUv;
  if (uSwirl > 0.0) { vec3 p = vec3(vUv * vec2(uAspect, 1.0) * 1.7, uTime * 0.025); uv += (vec2(texture(uNoise, p).r, texture(uNoise, p + 0.43).r) - 0.5) * uSwirl * uTexel * 7.0; }
  vec2 o = uTexel * uBlur, d = o * 0.7071 * 1.7;
  vec4 c = texture2D(tCol, uv) * 0.2
    + (texture2D(tCol, uv + vec2(o.x, 0.0)) + texture2D(tCol, uv - vec2(o.x, 0.0)) + texture2D(tCol, uv + vec2(0.0, o.y)) + texture2D(tCol, uv - vec2(0.0, o.y))) * 0.125
    + (texture2D(tCol, uv + d) + texture2D(tCol, uv - d) + texture2D(tCol, uv + vec2(d.x, -d.y)) + texture2D(tCol, uv + vec2(-d.x, d.y))) * 0.075;
  if (c.a < 0.004) discard;
  // the nearest cloud around here: the soft fringe borrows its depth, so solid things in front still hide it
  float z = min(texture2D(tDepth, uv).r, min(min(texture2D(tDepth, uv + d).r, texture2D(tDepth, uv - d).r), min(texture2D(tDepth, uv + vec2(d.x, -d.y)).r, texture2D(tDepth, uv + vec2(-d.x, d.y)).r)));
  // ...and sits uBias further back than it is, so eyes, cheeks and hats resting on a cloud's surface are never swallowed
  float n = uNearFar.x, f = uNearFar.y, dist = n * f / (f - z * (f - n)) + uBias;
  gl_FragDepth = clamp((f - n * f / dist) / (f - n), 0.0, 1.0);
  vec3 col = c.rgb / c.a;
  // silver lining: the soft outline, where the blurred cover is neither nothing nor everything, catches the moon
  gl_FragColor = vec4(col + uRim * uHalo * c.a * (1.0 - c.a) * 2.4 * dot(col, vec3(0.4)), c.a);
}`;
const U = (v) => ({ value: v });
// ---- shell fluff, the lean way. The fur trick from plush game characters: the ball is drawn again a little bigger,
// several times, and tufts are cut out of each skin by a noise that thins towards the tips. Drawn the plain way that is
// the dearest look in the lab (every ball eight times over). This version keeps the look and drops most of the work:
//   - the ball itself is a separate solid draw with no cut-outs, first, so it hides every skin buried in a neighbour
//   - fewer skins (5), on a coarser ball (80 triangles, not 180): the cut-outs hide the corners
//   - far away, skins closer together than a few pixels are thrown out in the vertex shader before any work
// const fuzz = new ShellClouds(); scene.add(fuzz.cloud(puffBall(1)));  each frame: fuzz.update(seconds, pictureHeight)
export const FRAG_SHELLS = `${GLSL_SKY}\n${GLSL_BLOB_VARY}\n` + /* glsl */`
uniform float uFreq, uThin;
void main() {
  ${GLSL_DEBUG}
  vec3 V = normalize(cameraPosition - vW);
  #ifndef CORE
  float keep = fluffNoise(vO * uFreq + vSeed) - mix(0.1, 0.86, pow(vH, uThin)) - (1.0 - max(dot(normalize(vNs), V), 0.0)) * 0.1 * vH;
  if (keep < (ign(gl_FragCoord.xy) - 0.5) * 0.14) discard;
  #endif
  ${GLSL_DEBUG_LATE}
  float lift, crease = billow(vO + vSeed * 7.0, lift) * 0.5;
  vec3 col = cloudShade(normalize(vN), V, max(max(vAO, crease), (1.0 - vH) * 0.22), vTint, lift);
  gl_FragColor = vec4(cloudFog(col * mix(0.9, 1.06, vH), vW), 1.0);
}`;
export class ShellClouds {
  // skins: how many (3..8). fluff: their reach, in ball radii. tuft: tuft size (bigger number, finer tufts).
  // taper: how fast tufts thin towards the tips. coarse: skins on the 80-triangle ball. skinPx: far away, keep only
  // as many skins as have this many pixels each (0: always all of them).
  constructor({ skins = 5, fluff = 0.3, tuft = 0.38, taper = 0.8, coarse = true, skinPx = 2 } = {}) {
    initSky();
    this.skins = skins; this.coarse = coarse;
    this.u = { uFluff: { value: fluff }, uFreq: { value: tuft }, uThin: { value: taper }, uShellPx: { value: skinPx } };
    this.core = cloudMaterial({ fragmentShader: FRAG_SHELLS, uniforms: this.u, defines: { CORE: 1 } });
    this.mats = {};   // the skins' materials, one per skin count and coarseness (both are baked in)
  }
  skinMat(skins = this.skins) {
    const key = skins + (this.coarse ? 'c' : 'f');
    return this.mats[key] || (this.mats[key] = cloudMaterial({ fragmentShader: FRAG_SHELLS, uniforms: { ...this.u, uShells: { value: skins } },
      defines: { SHELLS: 1, SHELL_LOD: 1, SHELL_LIFT: this.coarse ? '0.03' : '0.0', SHELL_BIAS: '1.3' } }));
  }
  // Options per cloud: tint, seed, detail (the solid ball's), flat (a cloud sea: no middle, and its skins are only
  // drawn on the upper part of each ball), skins (fewer for clouds that stay small or far: 2 is enough for a backdrop).
  cloud(blobs, { skins = this.skins, ...o } = {}) {
    const g = new THREE.Group(), core = blobMesh(blobs, this.core, o), fur = blobMesh(blobs, this.skinMat(skins), { ...o, skins, detail: this.coarse ? 1 : 2, top: !!o.flat });
    fur.renderOrder = 1;        // after every core, so a skin inside a neighbouring ball is never shaded
    g.add(core, fur);
    g.setBlobs = (list) => { core.setBlobs(list); fur.setBlobs(list); };
    g.mats = [core.material, fur.material]; g.tris = () => core.userData.tris + fur.userData.tris;
    return g;
  }
  push(i, x, y, z, radius, strength = 1) { SKY.uPush.value[i].set(x, y, z, radius); SKY.uPushK.value[i] = strength; }
  // pictureHeight: the height in pixels of what the scene is drawn into (for thinning the skins far away)
  update(seconds, pictureHeight) { SKY.uTime.value = seconds; if (pictureHeight) SKY.uViewH.value = pictureHeight; }
  dispose() { this.core.dispose(); for (const m of Object.values(this.mats)) m.dispose(); }
}

export class CloudLayer {
  // scale: the layer's size beside the picture (0.5 softer and cheaper, 1 crisper). blur: in layer pixels.
  // halo: the silver lining. swirl: a slow wobble of the outlines. wisp, edge, wispSize: how far, how softly and how
  // finely the outlines fray. grow: the balls' size (above 1 makes up for what fraying eats). bias: how far behind its
  // surface a cloud hides things, in world units. layer: the three.js layer the clouds live on.
  constructor({ scale = 0.75, blur = 1.4, halo = 0.6, swirl = 0.5, wisp = 1.2, edge = 0.5, wispSize = 0.2, grow = 1.12, bias = 0.06, layer = 2, direct = false } = {}) {
    initSky();
    Object.assign(this, { scale, layer, direct });
    this.u = { uWisp: U(wisp), uEdge: U(edge), uFreq: U(wispSize), uCut: U(0), uAlpha: U(0), uGrow: U(grow) };
    this.mat = cloudMaterial({ fragmentShader: FRAG_FRAY, uniforms: this.u });
    this.puffMat = cloudMaterial({ vertexShader: VERT_PUFF, fragmentShader: FRAG_PUFF, uniforms: { uPuff: U(1), uSoft: U(0.6), uDome: U(0.2), uAlpha: U(0) } });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4) });
    this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.over = new THREE.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: true, fragmentShader: FRAG_OVER,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      uniforms: { tCol: U(this.rt.texture), tDepth: U(this.rt.depthTexture), uTexel: U(new THREE.Vector2()), uBlur: U(blur), uSwirl: U(swirl), uHalo: U(halo), uBias: U(bias), uNearFar: U(new THREE.Vector2(0.1, 100)), uAspect: U(1), uNoise: SKY.uNoise, uTime: SKY.uTime, uRim: SKY.uRim } });
    this.quad = new THREE.Mesh(TRI, this.over); this.quad.frustumCulled = false; this.quad.renderOrder = -1; this.quad.visible = !direct;
    this._size = new THREE.Vector2(); this._clear = new THREE.Color();
  }
  // a cloud made of `blobs`, as an Object3D with setBlobs(list). mats lists its materials.
  cloud(blobs, { puffs = false, ...o } = {}) {
    const g = new THREE.Group(), parts = [blobMesh(blobs, this.mat, o)];
    if (puffs) parts.push(puffMesh(blobs, this.puffMat, o));
    for (const m of parts) { m.layers.set(this.direct ? 0 : this.layer); g.add(m); }
    g.setBlobs = (list) => { for (const m of parts) m.setBlobs(list); };
    g.mats = parts.map(m => m.material); g.tris = () => parts.reduce((s, m) => s + (m.userData.tris || 0), 0);
    return g;
  }
  // pusher i (0..5): clouds within `radius` of the point part round it; strength 0 switches it off
  push(i, x, y, z, radius, strength = 1) { SKY.uPush.value[i].set(x, y, z, radius); SKY.uPushK.value[i] = strength; }
  update(seconds) { SKY.uTime.value = seconds; }
  // draw the clouds into the layer. Call before the scene's own render; `scene` must hold both the clouds and this.quad.
  // w, h: the size in pixels of the picture the scene is about to be drawn into (default: the canvas or current target)
  render(renderer, scene, camera, w, h) {
    if (this.direct) return;
    const target = renderer.getRenderTarget();
    if (!w) { if (target) { w = target.width; h = target.height; } else { renderer.getDrawingBufferSize(this._size); w = this._size.x; h = this._size.y; } }
    const lw = Math.max(8, Math.round(w * this.scale)), lh = Math.max(8, Math.round(h * this.scale));
    if (this.rt.width !== lw || this.rt.height !== lh) this.rt.setSize(lw, lh);
    this.over.uniforms.uTexel.value.set(1 / lw, 1 / lh); this.over.uniforms.uAspect.value = w / h; this.over.uniforms.uNearFar.value.set(camera.near, camera.far);
    const mask = camera.layers.mask, bg = scene.background, auto = renderer.autoClear, alpha = renderer.getClearAlpha(), scissor = renderer.getScissorTest();
    renderer.getClearColor(this._clear);
    scene.background = null; camera.layers.set(this.layer); renderer.setRenderTarget(this.rt); renderer.setScissorTest(false);
    renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(target); renderer.setScissorTest(scissor); renderer.setClearColor(this._clear, alpha); renderer.autoClear = auto;
    scene.background = bg; camera.layers.mask = mask;
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); this.puffMat.dispose(); this.over.dispose(); }
}
