// Cloud kit: what every cloud technique shares. A small tiling 3D noise texture, the moonlit cloud shading,
// the instanced "blob" vertex stage (a cloud is a handful of spheres: [x, y, z, r]) and a few blob shapes.
// Only needs three. The techniques themselves are in art/clouds.js (the one the game should use) and
// cloudlab/methods.js (the others, kept for comparison in clouds.html).
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- noise: 32x32x32, tiles in every direction. R soft fbm, G fine fbm, B billow (inverted Worley), A fine billow
let noiseTex = null, noiseData = null;
// the same noise read on the CPU (channel 0..3), filtered and tiled exactly as the shaders see it: for the few
// things that must agree with a shader without reading pixels back (where the cloud floor is open, say)
export function noiseSample(u, v, w, ch = 0) {
  if (!noiseData) noiseTexture();
  const N = noiseTex.image.width, x = u * N - 0.5, y = v * N - 0.5, z = w * N - 0.5, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const m = (i) => ((i % N) + N) % N, x0 = m(xi), x1 = m(xi + 1), y0 = m(yi) * N, y1 = m(yi + 1) * N, z0 = m(zi) * N * N, z1 = m(zi + 1) * N * N, d = noiseData;
  const a = d[(z0 + y0 + x0) * 4 + ch] * (1 - fx) + d[(z0 + y0 + x1) * 4 + ch] * fx, b = d[(z0 + y1 + x0) * 4 + ch] * (1 - fx) + d[(z0 + y1 + x1) * 4 + ch] * fx;
  const c = d[(z1 + y0 + x0) * 4 + ch] * (1 - fx) + d[(z1 + y0 + x1) * 4 + ch] * fx, e = d[(z1 + y1 + x0) * 4 + ch] * (1 - fx) + d[(z1 + y1 + x1) * 4 + ch] * fx;
  return ((a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + e * fy) * fz) / 255;
}
export function noiseTexture(size = 32) {
  if (noiseTex) return noiseTex;
  const R = rng(1234), N = size, data = new Uint8Array(N * N * N * 4);
  const lattice = (P) => {
    const g = new Float32Array(P * P * P); for (let i = 0; i < g.length; i++) g[i] = R();
    const at = (x, y, z) => g[((z % P + P) % P * P + (y % P + P) % P) * P + (x % P + P) % P], s = t => t * t * (3 - 2 * t);
    return (u, v, w) => {
      const x = u * P, y = v * P, z = w * P, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = s(x - xi), fy = s(y - yi), fz = s(z - zi);
      const l = (a, b, t) => a + (b - a) * t;
      return l(l(l(at(xi, yi, zi), at(xi + 1, yi, zi), fx), l(at(xi, yi + 1, zi), at(xi + 1, yi + 1, zi), fx), fy),
        l(l(at(xi, yi, zi + 1), at(xi + 1, yi, zi + 1), fx), l(at(xi, yi + 1, zi + 1), at(xi + 1, yi + 1, zi + 1), fx), fy), fz);
    };
  };
  const worley = (P) => {
    const pts = new Float32Array(P * P * P * 3); for (let i = 0; i < pts.length; i++) pts[i] = R();
    return (u, v, w) => {
      const x = u * P, y = v * P, z = w * P, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let best = 9;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cx = xi + dx, cy = yi + dy, cz = zi + dz, k = (((cz % P + P) % P * P + (cy % P + P) % P) * P + (cx % P + P) % P) * 3;
        const ex = cx + pts[k] - x, ey = cy + pts[k + 1] - y, ez = cz + pts[k + 2] - z, d = ex * ex + ey * ey + ez * ez;
        if (d < best) best = d;
      }
      return 1 - Math.min(1, Math.sqrt(best) / 0.95);
    };
  };
  const a4 = lattice(4), a8 = lattice(8), a16 = lattice(16), b8 = lattice(8), b16 = lattice(16), w3 = worley(3), w6 = worley(6);
  const ch = [new Float32Array(N * N * N), new Float32Array(N * N * N), new Float32Array(N * N * N), new Float32Array(N * N * N)];
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, w = (z + 0.5) / N;
    ch[0][i] = a4(u, v, w) * 0.55 + a8(u, v, w) * 0.3 + a16(u, v, w) * 0.15;
    ch[1][i] = b8(u, v, w) * 0.6 + b16(u, v, w) * 0.4;
    ch[2][i] = w3(u, v, w) * 0.7 + w6(u, v, w) * 0.3;
    ch[3][i] = w6(u, v, w);
  }
  for (let c = 0; c < 4; c++) {   // stretch each channel to the full 0..1 so thresholds in the shaders mean the same everywhere
    let lo = 9, hi = -9; for (const v of ch[c]) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < ch[c].length; i++) data[i * 4 + c] = Math.round((ch[c][i] - lo) / (hi - lo) * 255);
  }
  noiseData = data;
  noiseTex = new THREE.Data3DTexture(data, N, N, N);
  noiseTex.format = THREE.RGBAFormat; noiseTex.type = THREE.UnsignedByteType;
  noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.wrapS = noiseTex.wrapT = noiseTex.wrapR = THREE.RepeatWrapping;
  noiseTex.unpackAlignment = 1; noiseTex.needsUpdate = true;
  return noiseTex;
}

// ---- uniforms shared by every cloud material (one object: set a value once, every cloud follows)
export const SKY = {
  uNoise: { value: null }, uTime: { value: 0 }, uFrame: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(-0.5, 0.62, 0.6).normalize() },
  uLit: { value: new THREE.Color(0xfbf8ff) },     // moonlit tops
  uShade: { value: new THREE.Color(0x9aa2ee) },   // periwinkle half-light
  uDeep: { value: new THREE.Color(0x4b4aa6) },    // indigo folds and bellies
  uRim: { value: new THREE.Color(0xa8e4ff) },     // silver lining
  uGlow: { value: new THREE.Color(0xff9fb8) },    // dreamy bounce light from below
  uBillow: { value: 0.6 },                        // how deep the cotton-wool billows are shaded into the surface
  uBillowSize: { value: 0.34 },                   // their size (higher = finer)
  uLump: { value: 0.3 },                          // how far a slow billow pushes each ball's surface in and out
  uRound: { value: 0.55 },                        // 0: every ball shades as its own ball .. 1: the whole heap shades as one shape
  uBands: { value: 0 },                           // 0 smooth, 3 = three toy paint bands
  uDebug: { value: 0 },                           // 1: every cloud fragment adds a little light (overdraw view)
  uWind: { value: new THREE.Vector3(0.012, 0.003, 0.008) },
  uFog: { value: new THREE.Color(0x3e3378) }, uFogNear: { value: 1e5 }, uFogFar: { value: 1e6 },   // far clouds fade to this (off until the distances are set)
  // light from underneath (the glowing lands below the clouds): strength (0 = off), the height where it is full, the
  // height where it has faded out, and how fast its colour wanders between the three colours
  uUnder: { value: new THREE.Vector4(0, -4, 0.6, 1) },
  uUnderA: { value: new THREE.Color().setRGB(1.0, 0.78, 0.48) }, uUnderB: { value: new THREE.Color().setRGB(1.0, 0.55, 0.68) }, uUnderC: { value: new THREE.Color().setRGB(0.5, 0.9, 0.86) },   // gold, rose, aqua (setRGB: taken as written)
  // things that push clouds aside (an airship's hull, and the fading wake behind it): world xyz + radius, and strength 0..1
  uViewH: { value: 720 },   // height in pixels of the picture being drawn (shell skins thin out by their size on screen)
  uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uPushK: { value: [0, 0, 0, 0, 0, 0] },
};
export function initSky() { SKY.uNoise.value = noiseTexture(); return SKY; }

export const GLSL_SKY = /* glsl */`
uniform sampler3D uNoise; uniform float uTime, uFrame, uBands, uDebug, uBillow, uBillowSize;
uniform vec3 uMoonDir, uLit, uShade, uDeep, uRim, uGlow, uWind, uFog; uniform float uFogNear, uFogFar;
uniform vec4 uUnder; uniform vec3 uUnderA, uUnderB, uUnderC;
// the colour of the light from below at a place: it wanders slowly between three colours, across the map and in time
vec3 underHue(vec3 W) {
  float s = texture(uNoise, vec3(W.xz * 0.011 + uTime * 0.004 * uUnder.w, uTime * 0.013 * uUnder.w)).r;
  return mix(mix(uUnderA, uUnderB, smoothstep(0.3, 0.52, s)), uUnderC, smoothstep(0.52, 0.74, s));
}
// light from underneath: full at the low height, gone by the high one. extra: more of it here (near a hole, say)
vec3 underLight(vec3 W, float extra) {
  if (uUnder.x <= 0.0) return vec3(0.0);
  float g = clamp((uUnder.z - W.y) / max(uUnder.z - uUnder.y, 0.001), 0.0, 1.0);
  return underHue(W) * (g * sqrt(g) + extra) * uUnder.x;
}
// what the air does to a cloud's colour: the light from below, then the far haze
vec3 cloudFog(vec3 col, vec3 W) { return mix(col + underLight(W, 0.0), uFog, smoothstep(uFogNear, uFogFar, distance(cameraPosition, W)) * 0.75); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// soft cloud noise 0..1 at an object-space point (drifts with the wind)
float fluffNoise(vec3 p) { vec3 q = p + uWind * uTime; return texture(uNoise, q).r * 0.62 + texture(uNoise, q * 2.9 + 0.31).g * 0.38; }
// cotton-wool billows shaded into the surface, at object point o. Returns crease (0 on a billow's top .. 1 in a fold);
// lift is how much the billow's slope there turns toward the moon (-1..1). Two noise taps, no normals needed.
float billow(vec3 o, out float lift) {
  vec3 q = o * uBillowSize + uWind * uTime * 0.5;
  float h = texture(uNoise, q).b, hl = texture(uNoise, q + uMoonDir * 0.03).b;
  lift = clamp((h - hl) * 5.0, -1.0, 1.0) * uBillow;
  return (1.0 - h) * uBillow;
}
// w: how lit, 0 (deep fold) .. 1 (facing the moon)
vec3 cloudRamp(float w, vec3 tint) {
  if (uBands > 0.5) { float b = w * uBands, f = fract(b); w = (floor(b) + smoothstep(0.4, 0.6, f)) / uBands; }
  vec3 col = mix(uDeep, uShade, smoothstep(0.02, 0.5, w));
  return mix(col, uLit, smoothstep(0.42, 0.92, w)) * tint;
}
vec3 cloudShade(vec3 N, vec3 V, float ao, vec3 tint, float lift, float rim) {
  float ndl = dot(N, uMoonDir);
  vec3 col = cloudRamp(clamp(ndl * 0.5 + 0.5 + lift * 0.3, 0.0, 1.0) * (1.0 - 0.6 * ao), tint);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  col += uRim * rim * fres * (0.12 + 0.5 * smoothstep(-0.25, 0.6, ndl)) * (1.0 - ao);
  col += uGlow * tint * max(-N.y, 0.0) * 0.16;
  return col;
}
vec3 cloudShade(vec3 N, vec3 V, float ao, vec3 tint, float lift) { return cloudShade(N, V, ao, tint, lift, 1.0); }
vec3 cloudShade(vec3 N, vec3 V, float ao, vec3 tint) { return cloudShade(N, V, ao, tint, 0.0, 1.0); }`;
// the overdraw view: put first in main() of every cloud fragment shader
// the overdraw view. uDebug 1: every cloud fragment adds a little light (2: a quarter as much, for counting deep piles).
// uDebug 3 counts only the fragments that get as far as being shaded: put GLSL_DEBUG_LATE after a shader's discards.
export const GLSL_DEBUG = /* glsl */`if (uDebug > 0.5 && uDebug < 2.5) { gl_FragColor = vec4(vec3(8.0, 3.0, 1.0) / (uDebug > 1.5 ? 1020.0 : 255.0), 1.0); return; }`;
export const GLSL_DEBUG_LATE = /* glsl */`if (uDebug > 2.5) { gl_FragColor = vec4(2.0 / 255.0, 0.0, 0.0, 1.0); return; }`;

// clouds part round the pushers: where a cloud bit centred at world point c should move to, and how much it shrinks
export const GLSL_PUSH = /* glsl */`
uniform vec4 uPush[6]; uniform float uPushK[6];
vec3 pushAway(vec3 c, out float squash) {
  vec3 off = vec3(0.0); squash = 0.0;
  for (int i = 0; i < 6; i++) {
    float r = uPush[i].w, k = uPushK[i]; if (r <= 0.0 || k <= 0.0) continue;
    vec3 d = c - uPush[i].xyz; float dist = length(d.xz);
    float level = smoothstep(r * 1.05, r * 0.4, abs(d.y));          // only the clouds at the pusher's own height
    float f = k * level * smoothstep(r, r * 0.3, dist);
    vec2 dir = dist > 1e-3 ? d.xz / dist : vec2(1.0, 0.0);
    off.xz += dir * f * r * 0.46; off.y -= f * r * 0.4;
    off.y += k * level * r * 0.14 * smoothstep(r * 0.55, r, dist) * smoothstep(r * 1.6, r, dist);   // a bow wave heaped at the rim
    squash = max(squash, f);
  }
  return off;
}`;

// ---- instanced blobs. Per instance: iBlob (centre, radius), iCloud (cloud centre, cloud radius), iTint (rgb, seed),
// iSquash (height over width: 1 a ball, 0.5 a bun)
export const GLSL_BLOB_VERT = /* glsl */`
attribute vec4 iBlob, iCloud, iTint; attribute float iSquash;
#ifdef SHELLS
attribute float iShell;
#endif
uniform sampler3D uNoise; uniform float uTime, uGrow, uFluff, uLump, uRound; uniform vec3 uWind;
#ifdef SHELL_LOD
uniform float uShells, uShellPx, uViewH;
#endif
varying vec3 vN, vNs, vW, vO, vTint; varying float vAO, vH, vSeed;
${GLSL_PUSH}
void main() {
  #ifdef SHELL_LOD
  // far away the skins sit closer together than a pixel or two, so most of them are thrown out before any work:
  // of uShells skins, keep as many as have uShellPx pixels each, and spread those over the same fluff
  vec4 cv = viewMatrix * modelMatrix * vec4(iBlob.xyz, 1.0);
  float fluffPx = iBlob.w * uFluff * projectionMatrix[1][1] * uViewH * 0.5 / max(-cv.z, 0.01);
  float keepN = clamp(floor(fluffPx / max(uShellPx, 0.001)), 1.0, uShells), si = floor(iShell * uShells + 0.5);
  if (si > keepN + 0.5) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float hLod = si / keepN * mix(0.6, 1.0, min(keepN - 1.0, 1.0));   // a lone skin sits mid-way, where tufts are still dense
  #endif
  vec3 n = normalize(position), sq = vec3(1.0, iSquash, 1.0);
  float squash; vec3 push = pushAway((modelMatrix * vec4(iBlob.xyz, 1.0)).xyz, squash);
  float seed = iTint.w, r = iBlob.w * uGrow * (1.0 - 0.55 * squash);
  vec3 o = iBlob.xyz + n * sq * r;
  n = normalize(n / sq);        // a squashed ball's normal
  // lumps: a slow billow pushes the surface in and out, so a ball stops reading as a ball
  float lump = texture(uNoise, o * 0.13 + seed * 0.37 + uWind * uTime * 0.6).b - 0.45;
  o += n * iBlob.w * lump * uLump;
  vO = o;                       // the base surface point: shells sample their noise here, so tufts line up
  float h = 0.0;
  #ifdef SHELLS
  h = iShell;
  #ifdef SHELL_LOD
  h = hLod;
  #endif
  h = pow(h, SHELL_BIAS);       // skins crowd towards the base, where the tufts are dense and hide the ball underneath
  o += n * iBlob.w * (uFluff * h + SHELL_LIFT);
  o += vec3(sin(uTime * 0.9 + seed * 6.0 + o.y * 1.7), 0.0, cos(uTime * 0.7 + seed * 4.0 + o.x * 1.3)) * iBlob.w * uFluff * 0.16 * h * h;
  #endif
  vec3 toC = iCloud.xyz - iBlob.xyz; float dc = length(toC);
  float inward = dc > 1e-4 ? dot(n, toC / dc) : 0.0;
  vAO = clamp(inward * clamp(dc / max(iCloud.w, 1e-3) * 2.2, 0.0, 1.0), 0.0, 1.0);   // folds between blobs sit in shade
  vec3 ns = normalize(mix(n, normalize(o - iCloud.xyz), uRound));                      // lean on the whole cloud's shape
  vN = normalize(mat3(modelMatrix) * ns); vNs = normalize(mat3(modelMatrix) * n);
  vec4 w = modelMatrix * vec4(o, 1.0); w.xyz += push;
  vW = w.xyz; vTint = iTint.rgb; vH = h; vSeed = seed;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const GLSL_BLOB_VARY = /* glsl */`varying vec3 vN, vNs, vW, vO, vTint; varying float vAO, vH, vSeed;`;

const BALLS = {};
// top: only the triangles of the upper part (down to a little below the middle), for things never seen from underneath
export function ball(detail = 2, top = false) {
  const key = detail + (top ? 't' : '');
  if (BALLS[key]) return BALLS[key];
  const g = new THREE.IcosahedronGeometry(1, detail);
  if (top) {
    const p = g.getAttribute('position').array, keep = [];
    for (let i = 0; i < p.length; i += 9) if ((p[i + 1] + p[i + 4] + p[i + 7]) / 3 > -0.3) keep.push(...p.slice(i, i + 9));
    g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  }
  return (BALLS[key] = g);
}

// A blob is [x, y, z, r, tint?, squash?, slot?] or { x, y, z, r, tint?, squash?, slot? }: read one into `out` (an array)
// either way. slot: for lists whose blobs come and go (the puffs of a cloud floor), a whole number that stays with the
// blob, so that its lumps and tufts stay its own whatever place it has in the list this frame. Without one, a blob's
// place in the list is its slot.
export function readBlob(b, out) {
  if (b.length !== undefined) { out[0] = b[0]; out[1] = b[1]; out[2] = b[2]; out[3] = b[3]; out[4] = b[4]; out[5] = b[5] ?? 1; out[6] = b[6] ?? -1; }
  else { out[0] = b.x; out[1] = b.y; out[2] = b.z; out[3] = b.r; out[4] = b.tint; out[5] = b.squash ?? 1; out[6] = b.slot ?? -1; }
  return out;
}
// blobs -> { cx, cy, cz, r } of the whole cloud (weighted by blob size)
const _b = [];
export function cloudBounds(blobs) {
  let cx = 0, cy = 0, cz = 0, w = 0, r = 0;
  for (const q of blobs) { const b = readBlob(q, _b), k = b[3] * b[3] * b[3]; cx += b[0] * k; cy += b[1] * k; cz += b[2] * k; w += k; }
  if (w) { cx /= w; cy /= w; cz /= w; }
  for (const q of blobs) { const b = readBlob(q, _b); r = Math.max(r, Math.hypot(b[0] - cx, b[1] - cy, b[2] - cz) + b[3]); }
  return { cx, cy, cz, r };
}

// An instanced mesh of blobs drawn with `material` (a ShaderMaterial using GLSL_BLOB_VERT).
// shells > 1 draws every blob that many times with iShell 0..1 (for shell fur). mesh.setBlobs(blobs) refills it.
// skins: N draws only the N skins above the surface (iShell 1/N..1), for a separate solid core.
// flat: the blobs are a field (a cloud sea), not one heap. top: draw only the upper part of each ball.
export function blobMesh(blobs, material, { detail = 2, shells = 1, skins = 0, tint = 0xffffff, seed = 1, max = blobs.length, flat = false, top = false } = {}) {
  if (skins) shells = skins;
  const base = ball(detail, top), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position'));
  const n = max * shells, aBlob = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aCloud = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aTint = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const aSquash = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), rb = [];
  geo.setAttribute('iBlob', aBlob); geo.setAttribute('iCloud', aCloud); geo.setAttribute('iTint', aTint); geo.setAttribute('iSquash', aSquash);
  let aShell = null;
  if (shells > 1 || skins) { aShell = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); geo.setAttribute('iShell', aShell); }
  const col = new THREE.Color(tint), own = new THREE.Color(), R = rng(seed * 977 + 13), seeds = Array.from({ length: max }, () => R());
  const mesh = new THREE.Mesh(geo, material);
  mesh.setBlobs = (list) => {
    const B = cloudBounds(list), m = Math.min(list.length, max);
    // shells go outermost first, so the depth buffer can reject the layers underneath
    let i = 0;
    for (let s = 0; s < shells; s++) for (let k = 0; k < m; k++) {
      const b = readBlob(list[k], rb), t = b[4] !== undefined ? own.set(b[4]) : col;
      aSquash.setX(i, b[5]);
      aBlob.setXYZW(i, b[0], b[1], b[2], b[3]); aTint.setXYZW(i, t.r, t.g, t.b, seeds[b[6] >= 0 ? b[6] % max : k]);
      // a flat field of cloud (a cloud sea) has no middle: each blob shades as if the cloud's heart were right below it
      if (flat) aCloud.setXYZW(i, b[0], b[1] - b[3] * 2.5, b[2], b[3] * 2.5); else aCloud.setXYZW(i, B.cx, B.cy, B.cz, B.r);
      if (aShell) aShell.setX(i, skins ? 1 - s / skins : 1 - s / (shells - 1));
      i++;
    }
    geo.instanceCount = i;
    aBlob.needsUpdate = aCloud.needsUpdate = aTint.needsUpdate = aSquash.needsUpdate = true; if (aShell) aShell.needsUpdate = true;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(B.cx, B.cy, B.cz), B.r * 1.5 + 0.5);
    mesh.userData.tris = (base.index ? base.index.count : base.getAttribute('position').count) / 3 * i;
  };
  mesh.setBlobs(blobs);
  return mesh;
}

// a cloud ShaderMaterial on the shared sky uniforms
export function cloudMaterial({ vertexShader = GLSL_BLOB_VERT, fragmentShader, uniforms = {}, defines = {}, ...rest }) {
  // `uniforms` are { value } objects, so one object can drive many materials (a slider in the lab, say)
  const u = { ...SKY, uGrow: { value: 1 }, uFluff: { value: 0 }, ...uniforms };
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, defines: { SHELL_LIFT: '0.0', SHELL_BIAS: '1.0', ...defines }, ...rest });
}

// ---- blob shapes (all [x, y, z, r], around the origin, y up)
// a round puffy heap: one big ball with smaller ones budding off it
export function puffBall(seed = 1, { r = 1, buds = 7, squash = 0.8 } = {}) {
  const R = rng(seed), out = [[0, 0, 0, r]];
  for (let i = 0; i < buds; i++) {
    const a = (i + R() * 0.6) / buds * Math.PI * 2, y = (R() - 0.35) * r * squash, d = r * (0.62 + R() * 0.22), br = r * (0.42 + R() * 0.24);
    out.push([Math.cos(a) * d, y, Math.sin(a) * d, br]);
  }
  out.push([r * 0.15, r * 0.62, -r * 0.05, r * 0.52]);
  return out;
}
// a flat bank to stand on: w x d across, bumpy on top
export function cloudBank(seed = 1, { w = 6, d = 3.6, r = 1, count = 22 } = {}) {
  const R = rng(seed), out = [];
  for (let i = 0; i < count; i++) {
    const a = R() * Math.PI * 2, k = Math.sqrt(R()), x = Math.cos(a) * k * w / 2, z = Math.sin(a) * k * d / 2, edge = 1 - k * 0.45;
    out.push([x, (R() - 0.5) * r * 0.35 - (1 - edge) * r * 0.3, z, r * (0.55 + R() * 0.45) * edge]);
  }
  return out;
}
// a sea of cloud to float over: w x d across, centred on the origin, tops near y = 0
export function cloudSea(seed = 1, { w = 30, d = 22, r = 1.25, gap = 1.55 } = {}) {
  const R = rng(seed), out = [];
  for (let z = -d / 2; z <= d / 2; z += gap * 0.87) for (let x = -w / 2 + ((Math.round(z / gap) & 1) ? gap / 2 : 0); x <= w / 2; x += gap) {
    const br = r * (0.7 + R() * 0.6);
    out.push([x + (R() - 0.5) * gap * 0.7, -br * 0.75 + (R() - 0.5) * r * 0.5, z + (R() - 0.5) * gap * 0.7, br]);
  }
  // a second, sparser layer well below: what shows in the trough when something pushes the top layer aside
  for (let z = -d / 2; z <= d / 2; z += gap * 1.7) for (let x = -w / 2; x <= w / 2; x += gap * 1.7) {
    const br = r * (1.5 + R() * 0.5);
    out.push([x + (R() - 0.5) * gap, -r * 3.4 + (R() - 0.5) * r * 0.4, z + (R() - 0.5) * gap, br, 0x8f93e6]);
  }
  return out;
}
// a long thin streak that tapers at both ends
export function wisp(seed = 1, { len = 5, r = 0.42, count = 9, curl = 0.5 } = {}) {
  const R = rng(seed), out = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), k = Math.sin(t * Math.PI);
    out.push([(t - 0.5) * len, Math.sin(t * 5 + seed) * curl * 0.35 + (R() - 0.5) * 0.12, Math.cos(t * 4 + seed * 2) * curl * 0.3, r * (0.3 + 0.7 * k) * (0.85 + R() * 0.3)]);
  }
  return out;
}
