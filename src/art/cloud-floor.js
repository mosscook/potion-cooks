// Cloud floor: the ground layer of the dreamworld as ONE low-poly mesh, not hundreds of cloud balls.
//
// The floor is a single faceted sheet with cloud-like bumps. Its shape is worked out in the vertex shader from the
// shared noise texture, so nothing is uploaded per frame:
//   - bumps: billow noise, drifting slowly, so the mounds morph
//   - windlife: long swells that roll across the map, stronger where a slow "gust" noise says the wind is up
//   - gaps: where a second, larger noise passes a threshold the sheet is open. Its edge sinks away, the facets along
//     it shrink and vanish (whole triangles, so the edge stays angular), and swirls twist the pattern into spirals
//   - stirs: points that force the sheet open (a cafe's hull and the trail behind it: a comet-shaped hole)
// Small cloud puffs live only in the open parts. Which parts are open is asked on the CPU with the very same noise
// (floor.open(x, z)), so a puff list for any cloud technique can be filled each frame: floor.puffs(sites, out).
// The change from sheet to puffs is graded: towards a hole the sheet eases down and breaks into lumps, big flat buns
// come up through its edge, and the puffs get smaller, rounder and livelier the further into the open they are.
//
//   const floor = new CloudFloor();  scene.add(floor.mesh, floor.under);
//   const sites = floor.sites(60, 44);                     // where puffs may come up
//   const puffs = shell.cloud(floor.puffs(sites, []), { flat: true, max: sites.length });
//   each frame: floor.stir(0, ship.x, ship.z, 4.2, 1); puffs.setBlobs(floor.puffs(sites, list));
// Move stirs smoothly (a trail is the points where the hull was 0.5, 1, 1.5 ... seconds ago, each with its own fixed
// strength). A stir that jumps or changes strength in one step makes everything round it twitch.
//
// The look (GLSL_FACET, also used by faceted cloud balls): dim from above, moonlight only on the facets that face the
// moon, with a pearly shift of colour, hard shadows, and the light from below (SKY.uUnder) on everything low.
import * as THREE from 'three';
import { SKY, initSky, GLSL_SKY, GLSL_DEBUG, GLSL_DEBUG_LATE, GLSL_BLOB_VARY, cloudMaterial, noiseSample, rng } from './cloud-kit.js';

export const STIRS = 10, SWIRLS = 3, CASTS = 6;
const U = (v) => ({ value: v });

// ---- the faceted look. N comes from the triangle itself, so every facet is one flat colour.
export const GLSL_FACET = /* glsl */`
uniform float uDim, uIrid, uMoonK;
vec3 facetNormal(vec3 W, vec3 V) { vec3 N = normalize(cross(dFdx(W), dFdy(W))); return dot(N, V) < 0.0 ? -N : N; }
// shadow 0..1. ao 0..1 (folds between balls)
vec3 facetShade(vec3 N, vec3 V, vec3 W, vec3 tint, float shadow, float ao) {
  float ndl = dot(N, uMoonDir), lit = smoothstep(0.18, 0.8, ndl) * (1.0 - shadow);
  // from above there is only a dim sky
  vec3 col = mix(uDeep, uShade, clamp(N.y * 0.55 + 0.45, 0.0, 1.0)) * uDim * (1.0 - 0.45 * ao) * (1.0 - 0.35 * shadow);
  // moonlight, pearly: its colour turns with the facet and with where you stand
  float ph = dot(N, V) * 0.6 + ndl * 0.45 + dot(W.xz, vec2(0.006, 0.004));
  vec3 pearl = 0.5 + 0.5 * cos(6.2832 * (ph + vec3(0.0, 0.33, 0.67)));
  col += uLit * mix(vec3(1.0), 0.6 + 0.8 * pearl, uIrid) * lit * uMoonK;
  // a glint on the facets that mirror the moon, and a silver lining on edges seen against it
  float nv = max(dot(N, V), 0.0);
  col += uRim * pow(max(dot(N, normalize(uMoonDir + V)), 0.0), 18.0) * 0.28 * (1.0 - shadow) * uMoonK;
  col += uRim * pow(1.0 - nv, 2.5) * pow(max(dot(-V, uMoonDir), 0.0), 3.0) * 0.8 * uMoonK * (1.0 - 0.6 * ao);
  col *= tint;
  // bellies catch the light from below (less of it the higher they hang)
  col += underHue(W) * uUnder.x * smoothstep(-0.05, -0.85, N.y) * 0.5 * exp(-max(W.y, 0.0) / 16.0) * (1.0 - 0.5 * ao);
  return col;
}`;
// faceted cloud balls: the same balls as every other technique, each triangle one flat colour
export const FRAG_FACET = `${GLSL_SKY}\n${GLSL_BLOB_VARY}\n${GLSL_FACET}\n` + /* glsl */`
void main() {
  ${GLSL_DEBUG}
  ${GLSL_DEBUG_LATE}
  vec3 V = normalize(cameraPosition - vW);
  gl_FragColor = vec4(cloudFog(facetShade(facetNormal(vW, V), V, vW, vTint, 0.0, vAO), vW), 1.0);
}`;
export function facetMaterial(uniforms = {}) {
  return cloudMaterial({ fragmentShader: FRAG_FACET, uniforms: { uDim: U(1), uIrid: U(0.4), uMoonK: U(0.85), ...uniforms } });
}

// ---- the floor's shape, in the vertex shader. p is world xz.
const GLSL_FIELD = /* glsl */`
uniform highp sampler3D uNoise; uniform float uTime; uniform vec3 uMoonDir;
uniform float uY, uAmp, uBump, uSwell, uGap, uGapSize, uSink, uBow, uCrumble, uLong, uEdge;
uniform vec2 uDrift; uniform vec4 uStir[STIRS], uSwirl[SWIRLS];
// swirls twist the gap pattern round their middles, most at the middle, and open two spiral arms there
vec2 swirlAt(vec2 p, out float arms) {
  arms = 0.0;
  for (int i = 0; i < SWIRLS; i++) {
    vec4 s = uSwirl[i]; vec2 d = p - s.xy; float f = max(1.0 - dot(d, d) / (s.z * s.z), 0.0), a = s.w * f * f, c = cos(a), n = sin(a);
    if (f > 0.0) arms += f * min(abs(s.w), 1.0) * sin(2.0 * atan(d.y, d.x) + 2.0 * a + uTime * 0.12 * sign(s.w));
    p = s.xy + vec2(c * d.x - n * d.y, n * d.x + c * d.y);
  }
  return p;
}
// 0 closed .. 1 open, from the drifting pattern. raw: how far past the edge the pattern is (below 0 the sheet is whole)
float gapAt(vec2 p, out float raw) {
  float arms; vec2 q = swirlAt(p, arms);
  vec2 w = textureLod(uNoise, vec3(q * 0.021, uTime * 0.006 + 0.3), 0.0).rg - 0.5;
  vec2 g = (q + w * 9.0 + uDrift * uTime) * uGapSize;
  // two looks at the noise, blended: how much of the floor is open then stays steadier as the pattern drifts
  float n = textureLod(uNoise, vec3(g, uTime * 0.008 + 0.71), 0.0).r * 0.6 + textureLod(uNoise, vec3(g.yx * 1.7 + 0.37, uTime * 0.006 + 0.23), 0.0).r * 0.4 + arms * 0.1;
  float th = mix(0.7, 0.46, uGap);        // half way opens about a seventh of the floor
  raw = n - th;
  return smoothstep(-0.03, 0.03, raw);
}
// 0..1 open because something stirred it. bow: the heaped rim round the stir
float stirAt(vec2 p, out float bow) {
  float o = 0.0; bow = 0.0;
  for (int i = 0; i < STIRS; i++) {
    vec4 s = uStir[i]; if (s.w <= 0.0) continue;
    float d = distance(p, s.xy) / s.z;
    o = max(o, s.w * (1.0 - smoothstep(0.55, 1.0, d)));
    bow = max(bow, s.w * smoothstep(0.75, 1.05, d) * (1.0 - smoothstep(1.05, 1.7, d)));
  }
  return o;
}
float bumpsAt(vec2 p) {
  vec2 q = (p + uDrift * uTime) * uBump;
  float z = dot(p, vec2(0.0031, 0.0047)) + uTime * 0.012;   // the slice wanders across the map (hides the repeat) and in time (the mounds morph)
  float a = textureLod(uNoise, vec3(q, z), 0.0).b, b = textureLod(uNoise, vec3(q.yx * 1.9 + 0.37, z * 1.7 + 0.5), 0.0).a;
  a = 1.0 - (1.0 - a) * (1.0 - a);                          // domes, not cones
  return a * 0.85 + b * 0.15;
}
float swellAt(vec2 p) {
  float gust = textureLod(uNoise, vec3(p * 0.006 - uTime * vec2(0.011, 0.004), 0.15), 0.0).r;
  float s = sin(dot(p, vec2(0.21, 0.09)) - uTime * 0.7) * 0.6 + sin(dot(p, vec2(-0.07, 0.17)) - uTime * 0.45 + 1.3) * 0.4;
  return s * (0.3 + 1.4 * gust);
}
float heightAt(vec2 p) { return uY + (bumpsAt(p) - 0.62) * uAmp + swellAt(p) * uSwell; }
// the lumps the sheet breaks into near a hole: small domes, a few facets across
float lumpsAt(vec2 p) {
  float a = textureLod(uNoise, vec3((p + uDrift * uTime) * 0.1, uTime * 0.02 + 0.6), 0.0).b;
  return (1.0 - (1.0 - a) * (1.0 - a)) - 0.55;
}`;

const VERT_FLOOR = /* glsl */`
attribute vec2 aCentre;      // the middle of this corner's triangle: what a whole facet agrees on is worked out there
${GLSL_FIELD}
varying vec3 vW; varying float vOpen, vShade, vRnd;
void main() {
  vec2 p = position.xz, c = aCentre; float bowC, bowP, rawC, rawP;
  float openC = max(gapAt(c, rawC), stirAt(c, bowC));
  // An open facet is gone. It does not blink out at the surface: by the time it goes it has sunk under the puffs, and
  // there it shrinks to its middle. (uCrumble starts the shrinking earlier, up at the surface.)
  float keep = 1.0 - smoothstep(0.5 - 0.3 * uCrumble, 0.8, openC);
  if (keep < 0.02) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float openP = max(gapAt(p, rawP), stirAt(p, bowP));
  // towards a hole the sheet eases down and breaks into lumps, well before its edge
  float nearP = max(smoothstep(-0.17, 0.0, rawP), bowP) * uEdge, nearC = max(smoothstep(-0.17, 0.0, rawC), bowC) * uEdge;
  float hC = heightAt(c);
  float yP = heightAt(p) + (lumpsAt(p) * 1.5 - 0.45) * nearP - (smoothstep(0.05, 0.6, openP) + smoothstep(0.5, 0.85, openP)) * uSink + bowP * uBow;
  float yC = hC + (lumpsAt(c) * 1.5 - 0.45) * nearC - (smoothstep(0.05, 0.6, openC) + smoothstep(0.5, 0.85, openC)) * uSink + bowC * uBow;
  vec3 w = mix(vec3(c.x, yC, c.y), vec3(p.x, yP, p.y), keep);
  // hard shadows: is there floor between this facet and the moon? Two looks along the moon's bearing
  vec2 l = normalize(uMoonDir.xz); float rise = uMoonDir.y / max(length(uMoonDir.xz), 0.05) * uLong;
  float s1 = heightAt(c + l * 1.5) - hC - rise * 1.5, s2 = heightAt(c + l * 3.8) - hC - rise * 3.8;
  vShade = smoothstep(-0.12, 0.22, max(s1, s2));
  vOpen = max(openP, nearP * 0.62); vRnd = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);   // the glow from below reaches a little way in under the lumps
  vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FRAG_FLOOR = `${GLSL_SKY}\n${GLSL_FACET}\n` + /* glsl */`
uniform vec4 uCast[CASTS]; uniform float uShadow, uLeak; uniform vec2 uFloorFog;
varying vec3 vW; varying float vOpen, vShade, vRnd;
void main() {
  ${GLSL_DEBUG}
  ${GLSL_DEBUG_LATE}
  vec3 V = normalize(cameraPosition - vW), N = facetNormal(vW, V);
  float sh = vShade;
  for (int i = 0; i < CASTS; i++) {      // round things overhead (the cafe, standing heaps) throw shadows too
    vec4 c = uCast[i]; if (c.w <= 0.0) continue;
    vec3 d = c.xyz - vW; float along = dot(d, uMoonDir);
    sh = max(sh, step(0.0, along) * (1.0 - smoothstep(c.w * 0.8, c.w * 1.08, length(d - uMoonDir * along))));
  }
  vec3 col = facetShade(N, V, vW, vec3(0.94 + 0.12 * vRnd), sh * uShadow, 0.0);
  col += underLight(vW, vOpen * vOpen * uLeak);       // the light from below leaks up round the holes
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFloorFog.x, uFloorFog.y, distance(cameraPosition, vW))), 1.0);
}`;
// the glowing lands below, seen through the holes: one flat sheet of slow light
const FRAG_UNDER = `${GLSL_SKY}\n` + /* glsl */`
uniform vec2 uFloorFog; varying vec3 vW;
void main() {
  ${GLSL_DEBUG}
  ${GLSL_DEBUG_LATE}
  vec2 p = vW.xz;
  float a = texture(uNoise, vec3(p * 0.013 + uTime * 0.003, uTime * 0.011)).r, b = texture(uNoise, vec3(p * 0.045, 0.4 + uTime * 0.016)).b;
  float lamps = smoothstep(0.8, 0.97, texture(uNoise, vec3(p * 0.13, 0.9)).g);
  vec3 col = underHue(vW) * (0.42 + 0.75 * smoothstep(0.3, 0.8, a) * (0.45 + 0.55 * b)) * uUnder.x + vec3(1.0, 0.92, 0.72) * lamps * 0.5 * uUnder.x;
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFloorFog.x, uFloorFog.y, distance(cameraPosition, vW))), 1.0);
}`;

// A jittered grid as loose triangles (each corner knows its triangle's middle). Even cells of size `cell` out to the
// radius `even`, then every ring 9% deeper than the one before, out to `radius`: fine underfoot, coarse at the horizon.
function floorGeometry(radius, cell, even, seed) {
  const rr = [0]; let step = cell;
  while (rr[rr.length - 1] < radius) { const r = rr[rr.length - 1]; if (r > even) step *= 1.09; rr.push(r + step); }
  const half = rr.length - 1, cells = half * 2, n = cells + 1, R = rng(seed), px = new Float32Array(n * n), pz = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const gi = i - half + (R() - 0.5) * 0.72, gj = j - half + (R() - 0.5) * 0.72, d = Math.hypot(gi, gj) || 1e-6, k = Math.min(Math.floor(d), half - 1);
    const r = rr[k] + (rr[k + 1] - rr[k]) * (d - k);
    px[j * n + i] = gi / d * r; pz[j * n + i] = gj / d * r;
  }
  const pos = [], cen = [];
  const tri = (a, b, c) => {
    const cx = (px[a] + px[b] + px[c]) / 3, cz = (pz[a] + pz[b] + pz[c]) / 3; if (Math.hypot(cx, cz) > radius) return;
    for (const k of [a, b, c]) { pos.push(px[k], 0, pz[k]); cen.push(cx, cz); }
  };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (R() < 0.5) { tri(a, c, b); tri(b, c, d); } else { tri(a, c, d); tri(a, d, b); }   // either diagonal, so no grain shows
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aCentre', new THREE.Float32BufferAttribute(cen, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius * 1.1);
  return geo;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class CloudFloor {
  // radius: how far the sheet reaches. cell: the size of a facet underfoot, even: how far out facets stay that size
  // (beyond it they grow towards the rim). y: the floor's level. amp, bump: the mounds' height and size (a mound is
  // about 1 / (3 * bump) across). swell: the rolling swells' height. gap: how much of the floor is open (0..1),
  // gapSize: the size of the patches (smaller number, bigger patches). sink: how far the edge of a hole dips.
  // crumble: how wide the band of shrinking facets along an edge is (0 = a clean cut). edge: how much the sheet eases
  // down and breaks into lumps towards a hole (0 = it stays smooth right up to the cut). dim, irid, moon, shadow: the
  // look. leak: how much of the light from below shows round the holes. underY: how far down the glowing lands lie.
  constructor({ radius = 170, cell = 1.4, even = 46, y = -0.2, amp = 2.2, bump = 1 / 22, swell = 0.45, gap = 0.45, gapSize = 0.02, sink = 1.7, bow = 0.5,
    crumble = 0, edge = 1, dim = 0.5, irid = 0.45, moon = 0.6, shadow = 0.9, long = 0.6, leak = 0.55, underY = -9, drift = [0.35, 0.18], seed = 7, uniforms = {} } = {}) {
    initSky();
    this.radius = radius;
    this.u = { uY: U(y), uAmp: U(amp), uBump: U(bump), uSwell: U(swell), uGap: U(gap), uGapSize: U(gapSize), uSink: U(sink), uBow: U(bow), uCrumble: U(crumble), uEdge: U(edge),
      uLong: U(long), uDrift: U(new THREE.Vector2(drift[0], drift[1])), uDim: U(dim), uIrid: U(irid), uMoonK: U(moon), uShadow: U(shadow), uLeak: U(leak),
      uStir: U(Array.from({ length: STIRS }, () => new THREE.Vector4())), uSwirl: U(Array.from({ length: SWIRLS }, () => new THREE.Vector4(0, 0, 1, 0))),
      uCast: U(Array.from({ length: CASTS }, () => new THREE.Vector4())), uFloorFog: U(new THREE.Vector2(radius * 0.22, radius * 0.96)),
      ...uniforms };    // uniforms: { value } objects to use in place of these (one set of sliders driving several floors)
    const defines = { STIRS, SWIRLS, CASTS };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT_FLOOR, fragmentShader: FRAG_FLOOR, uniforms: { ...SKY, ...this.u }, defines });
    this.mesh = new THREE.Mesh(floorGeometry(radius, cell, even, seed), this.mat); this.mesh.frustumCulled = false;
    this.tris = this.mesh.geometry.getAttribute('position').count / 3;
    // the lands below: drawn after the floor and the puffs, so only what shows through the holes is ever shaded
    this.underMat = new THREE.ShaderMaterial({ fragmentShader: FRAG_UNDER, uniforms: { ...SKY, uFloorFog: this.u.uFloorFog },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }' });
    this.under = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.05, 24).rotateX(-Math.PI / 2), this.underMat); this.under.position.y = underY; this.under.renderOrder = 4;
    this.mats = [this.mat, this.underMat];
  }
  // stir i (0..9): the floor opens within `radius` of the point, by `strength` (0 = off)
  stir(i, x, z, radius, strength = 1) { this.u.uStir.value[i].set(x, z, radius, strength); }
  // swirl i (0..2): the gap pattern within `radius` is twisted by up to `twist` radians at the middle
  swirl(i, x, z, radius, twist) { this.u.uSwirl.value[i].set(x, z, Math.max(radius, 0.001), twist); }
  // shadow caster i (0..5): a ball of radius r at a world point (0 = off)
  cast(i, x, y, z, r) { this.u.uCast.value[i].set(x, y, z, r); }
  // ---- the same field on the CPU. gapRaw: how far past a hole's edge the drifting pattern is at world (x, z), now
  // (below 0 the sheet is whole; the edge band is about 0.06 wide). gapAt: the same as 0 closed .. 1 open
  gapRaw(x, z) {
    const u = this.u, t = SKY.uTime.value;
    let arms = 0;
    for (const s of u.uSwirl.value) {
      const dx = x - s.x, dz = z - s.y, f = Math.max(1 - (dx * dx + dz * dz) / (s.z * s.z), 0), a = s.w * f * f, c = Math.cos(a), n = Math.sin(a);
      if (f > 0) arms += f * Math.min(Math.abs(s.w), 1) * Math.sin(2 * Math.atan2(dz, dx) + 2 * a + t * 0.12 * Math.sign(s.w));
      x = s.x + c * dx - n * dz; z = s.y + n * dx + c * dz;
    }
    const wz = t * 0.006 + 0.3, wr = noiseSample(x * 0.021, z * 0.021, wz, 0) - 0.5, wg = noiseSample(x * 0.021, z * 0.021, wz, 1) - 0.5, d = u.uDrift.value, gs = u.uGapSize.value;
    const gx = (x + wr * 9 + d.x * t) * gs, gz = (z + wg * 9 + d.y * t) * gs;
    const n = noiseSample(gx, gz, t * 0.008 + 0.71, 0) * 0.6 + noiseSample(gz * 1.7 + 0.37, gx * 1.7 + 0.37, t * 0.006 + 0.23, 0) * 0.4 + arms * 0.1, th = 0.7 + (0.46 - 0.7) * u.uGap.value;
    return n - th;
  }
  gapAt(x, z) { return smooth(-0.03, 0.03, this.gapRaw(x, z)); }
  stirAt(x, z) {
    let o = 0;
    for (const s of this.u.uStir.value) { if (s.w <= 0) continue; const d = Math.hypot(x - s.x, z - s.y) / s.z; o = Math.max(o, s.w * (1 - smooth(0.55, 1, d))); }
    return o;
  }
  open(x, z) { return Math.max(this.gapAt(x, z), this.stirAt(x, z)); }
  // ---- puffs for the open parts. sites(w, d): the places a puff may come up, over a w x d patch round (cx, cz)
  sites(w, d, { spacing = 1.75, r = 1.45, seed = 3, cx = 0, cz = 0 } = {}) {
    const R = rng(seed), out = [];
    for (let z = -d / 2, row = 0; z <= d / 2; z += spacing * 0.87, row++) for (let x = -w / 2 + (row & 1 ? spacing / 2 : 0); x <= w / 2; x += spacing)
      out.push({ x: cx + x + (R() - 0.5) * spacing * 0.7, z: cz + z + (R() - 0.5) * spacing * 0.7, r: r * (0.7 + R() * 0.6), a: R() * 6.283, s: R() });
    return out;
  }
  // Fill `out` with the balls of the puffs that are up now: none where the floor is whole, big flat buns coming up
  // through the edge of a hole, smaller rounder livelier ones the further into the open they are. Returns out (its
  // length is the number of puffs). Each ball is [x, y, z, r, , squash, slot]: the slot is the puff's place in `sites`,
  // so every technique keeps a puff's own lumps and tufts while others come and go round it.
  // Nothing here steps: a puff swells up and sinks away over about a third of a second, and its turning is a phase
  // that is added to, never worked out afresh from the clock. (The drifting gap pattern is slow, so each call asks it
  // for only a sixth of the sites; stirs are asked for all of them.) Call it once a frame per list of sites.
  puffs(sites, out = []) {
    const t = SKY.uTime.value, y0 = this.u.uY.value, sw = this.u.uSwell.value, tick = sites.tick = (sites.tick || 0) + 1;
    const dt = sites.t === undefined ? -1 : t - sites.t, snap = dt < 0 || dt > 0.5, e = snap ? 1 : 1 - Math.exp(-dt / 0.3); sites.t = t;
    let n = 0;
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i]; if (s.g === undefined || snap || (i + tick) % 6 === 0) s.g = this.gapRaw(s.x, s.z);
      const st = this.stirAt(s.x, s.z), rate = 0.25 + s.s * 0.5;
      const up = smooth(0.25, 0.62, Math.max(st, smooth(-0.03, 0.03, s.g))), deep = Math.max(smooth(0.0, 0.1, s.g), smooth(0.55, 1, st));
      if (snap) { s.up = up; s.deep = deep; s.st = st; s.ph = t * rate * 0.5; }      // first call, or the clock jumped: no easing
      else { s.up += (up - s.up) * e; s.deep += (deep - s.deep) * e; s.st += (st - s.st) * e; s.ph += dt * rate * (0.5 + s.st); }
      if (s.up < 0.06) continue;
      const k = s.up, d = s.deep, q = 0.6 + 0.4 * d, a = s.a + s.ph, b = out[n] || (out[n] = [0, 0, 0, 0, undefined, 1, 0]);
      const r = s.r * k * (1.45 - 0.6 * d) * (0.9 + 0.1 * Math.sin(s.ph * 2.6 + s.a * 2));
      // they ride the same long swells as the sheet
      const swell = (Math.sin(s.x * 0.21 + s.z * 0.09 - t * 0.7) * 0.6 + Math.sin(-s.x * 0.07 + s.z * 0.17 - t * 0.45 + 1.3) * 0.4) * sw;
      b[0] = s.x + Math.cos(a) * (0.12 + 0.3 * d) * k; b[2] = s.z + Math.sin(a) * (0.12 + 0.3 * d) * k;
      b[1] = y0 - 0.25 - r * q * 0.5 - (1 - k) * 1.2 + swell + Math.sin(s.ph * 1.6 + s.a) * (0.08 + 0.14 * d); b[3] = r; b[5] = q; b[6] = i; n++;
    }
    out.length = n;
    return out;
  }
  dispose() { this.mesh.geometry.dispose(); this.under.geometry.dispose(); this.mat.dispose(); this.underMat.dispose(); }
}

// ---- far cloud formations, in balls (for faceted balls: facetMaterial). A tower is a cumulus: a broad flat-bottomed
// base, storeys of big balls piled on it and small bumps budding off them. Returns { big, small }: draw the big
// balls with 80 triangles each and the small ones with 20.
export function cloudTower(seed = 1, { storeys = 3 } = {}) {
  const R = rng(seed), big = [], small = [], nb = 5 + Math.floor(R() * 3); let x = 0, z = 0;
  for (let i = 0; i < nb; i++) { const a = (i + R() * 0.6) / nb * 6.283, d = 0.9 + R() * 0.7; big.push([Math.cos(a) * d, 0.1 + R() * 0.15, Math.sin(a) * d * 0.8, 0.75 + R() * 0.3, undefined, 0.62]); }
  for (let s = 0; s < storeys; s++) {
    const k = 1 - s / (storeys + 1.2), r = 1.05 * k + 0.15, y = 0.55 + s * 0.98 * (0.8 + 0.2 * k), n = 4 + Math.round(R() * 2);
    big.push([x, y, z, r]);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, e = (R() - 0.25) * 1.2, c = Math.cos(e), d = r * 0.8;
      small.push([x + Math.cos(a) * c * d, y + Math.sin(e) * d, z + Math.sin(a) * c * d, r * (0.38 + R() * 0.25)]);
    }
    x += (R() - 0.35) * 0.45; z += (R() - 0.5) * 0.3;
  }
  return { big, small };
}
// A ring of towers round the origin as two lists of balls ({ big, small }): `count` towers between the radii
// near..far, `size` their scale, `wide` stretches them sideways into banks.
export function cloudRing(seed, { count = 8, near = 80, far = 110, size = [8, 12], y = 0, storeys = [2, 4], wide = 1 } = {}) {
  const R = rng(seed), out = { big: [], small: [] };
  for (let i = 0; i < count; i++) {
    const a = (i + R() * 0.8) / count * 6.283, d = near + R() * (far - near), s = size[0] + R() * (size[1] - size[0]), cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    const st = storeys[0] + Math.floor(R() * (storeys[1] - storeys[0] + 1)), rot = R() * 6.283, c = Math.cos(rot), n = Math.sin(rot), t = cloudTower(seed * 31 + i, { storeys: st });
    for (const key of ['big', 'small']) for (const b of t[key]) out[key].push([cx + (b[0] * c - b[2] * n) * s * wide, y + (b[1] - 0.12) * s, cz + (b[0] * n + b[2] * c) * s * wide, b[3] * s, undefined, b[5]]);
  }
  return out;
}
