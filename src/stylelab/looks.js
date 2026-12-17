// The three looks of the style lab. Each one is a form (how round the models are built), one surface shader
// for everything, and a handful of cheap effects that can each be switched off to see what it adds.
// None of them uses real lights, shadow maps, textures or a bloom chain: light comes from a fixed moon
// direction and from up to eight "light pools" passed as plain numbers, and the scene is drawn into a small
// picture that one last pass finishes and scales up.
import * as THREE from 'three';

export const POOLS = 8;

const VERT = /* glsl */`
attribute vec3 aColor; attribute vec4 aux; attribute vec3 aHull;
uniform float uTime, uBend, uSwayK, uHullW;
varying vec3 vCol, vN, vW; varying vec4 vAux; varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float ph = aux.w * 6.2831, sw = aux.y * uSwayK;
  wp.x += sin(uTime * 1.9 + ph + wp.y * 0.9) * 0.11 * sw;      // wind and flame flicker
  wp.z += cos(uTime * 1.4 + ph * 1.3 + wp.y * 0.7) * 0.08 * sw;
  vec4 vp = viewMatrix * wp;
#ifdef HULL
  vec3 hn = normalize(mat3(viewMatrix) * mat3(modelMatrix) * aHull); hn.z *= 0.4;
  vp.xyz += hn * uHullW * max(-vp.z, 1.0);                      // the outline shell: about the same width on screen at any distance
#endif
  vp.y -= uBend * vp.z * vp.z;                                  // rolling world: the floor curls away with distance
  vCol = aColor; vAux = aux; vW = wp.xyz; vDepth = -vp.z;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * vp;
}`;

const FRAG_HEAD = /* glsl */`
uniform float uTime, uPoolK, uRimK, uBrushK, uHatchK, uGridK, uGround, uFogNear, uFogFar;
uniform vec3 uSun, uShade, uLight, uRim, uFog, uInk;
uniform vec4 uPool[${POOLS}]; uniform vec3 uPoolCol[${POOLS}];
varying vec3 vCol, vN, vW; varying vec4 vAux; varying float vDepth;
`;

// ---------------------------------------------------------------- 1. Toybox: soft, round, painted
const TOYBOX = /* glsl */`
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), base = vCol;
  // brush wobble: the edge of the shadow wanders like a loaded brush, and the paint is never quite even
  float brush = (sin(dot(vW, vec3(3.1, 1.7, 2.3))) * sin(dot(vW, vec3(-1.9, 2.9, 1.3))) + 0.5 * sin(dot(vW, vec3(7.3, -5.1, 6.7)))) * uBrushK;
  float ndl = dot(N, uSun) * 0.5 + 0.5 + brush * 0.09;
  float lit = smoothstep(0.38, 0.5, ndl) * 0.55 + smoothstep(0.64, 0.8, ndl) * 0.45;   // two soft bands
  if (uGround > 0.5) {                                                                  // the floor is lit flat and carries a painted pattern of pale dabs
    lit = mix(lit, 0.8, 0.75);
    vec2 cell = vW.xz * 0.9, id = floor(cell); vec2 o = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 43758.5) * 0.5 + 0.25;
    base *= 1.0 + 0.16 * uBrushK * step(length(fract(cell) - o), 0.13) * step(0.5, N.y);
  }
  vec3 col = base * mix(uShade, uLight, lit) * (1.0 + brush * 0.07);
  col += base * vec3(0.10, 0.14, 0.24) * (N.y * 0.5 + 0.5);                             // sky fill from above
  for (int i = 0; i < ${POOLS}; i++) {                                                   // warm light pools
    vec3 d = uPool[i].xyz - vW; float a = clamp(1.0 - length(d) / uPool[i].w, 0.0, 1.0);
    col += base * mix(vec3(1.0), uPoolCol[i], 0.6) * a * a * (0.4 + 0.6 * max(dot(N, normalize(d)), 0.0)) * 0.5 * uPoolK;
  }
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += uRim * fr * (0.35 + 0.65 * max(N.y, 0.0)) * uRimK * (1.0 - uGround);           // moonlit rim
  col += smoothstep(0.93, 0.975, dot(N, normalize(uSun + V))) * vAux.z * 0.55;          // glossy toy highlight
  col = mix(col, base * 1.04 + 0.03, vAux.x);                                           // things that shine by themselves
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth) * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- 2. Papercut: faceted, flat inks, hatched shadow
const PAPERCUT = /* glsl */`
void main() {
  vec3 N = normalize(vN), base = vCol;
  float lit = step(0.08, dot(N, uSun));
  float lamp = 0.0; vec3 lampCol = vec3(0.0);
  for (int i = 0; i < ${POOLS}; i++) {                                                   // lantern light as flat cut discs
    float d = length(uPool[i].xyz - vW) / uPool[i].w, a = step(d, 0.42) * 0.6 + step(d, 0.78) * 0.4;
    if (a > lamp) { lamp = a; lampCol = uPoolCol[i]; }
  }
  lamp *= uPoolK;
  vec3 shade = base * uShade;
  float hatch = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) / 7.0));              // printed hatching in the shadow
  shade = mix(shade, shade * 0.66 + uInk * 0.08, hatch * uHatchK);
  vec3 col = mix(shade, base * uLight, lit);
  col = mix(col, base * 1.22 + lampCol * 0.07, lamp * 0.85);                             // lamplight is a lighter sheet of the same paper
  col = mix(col, base * 1.08 + 0.1, vAux.x);
  float f = floor(smoothstep(uFogNear, uFogFar, vDepth) * 3.0 + 0.5) / 3.0;             // distance fades in three flat steps
  gl_FragColor = vec4(mix(col, uFog, f * 0.7), 1.0);
}`;

// ---------------------------------------------------------------- 3. Night glass: dark solids, neon contour, light from inside
const GLASS = /* glsl */`
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), base = vCol;
  vec3 hue = base / max(max(base.r, base.g), max(base.b, 0.1));                          // the colour at full strength
  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.4);
  vec3 col = base * (0.035 + 0.075 * (N.y * 0.5 + 0.5));                                 // nearly black body
  col += mix(base, hue, 0.5) * fr * 0.75 * uRimK * (1.0 - uGround);                      // light catching the edge
  vec3 lampSum = vec3(0.0);
  for (int i = 0; i < ${POOLS}; i++) {
    vec3 d = uPool[i].xyz - vW; float a = clamp(1.0 - length(d) / uPool[i].w, 0.0, 1.0);
    lampSum += uPoolCol[i] * a * a * (0.35 + 0.65 * max(dot(N, normalize(d)), 0.0));
  }
  lampSum *= uPoolK;
  col += mix(base, hue, 0.3) * lampSum * 0.8;
  col += smoothstep(0.95, 0.985, dot(N, normalize(uSun + V))) * vAux.z * 0.35;
  if (uGround > 0.5) {                                                                    // the floor grid wakes up where light falls
    vec2 g = abs(fract(vW.xz * 0.8) - 0.5);
    float line = step(0.465, max(g.x, g.y)) * step(0.6, N.y);
    col += line * (hue * 0.07 + lampSum * 0.5) * uGridK;
  }
  col = mix(col, hue * (0.5 + 0.42 * vAux.x) + 0.07 * vAux.x, vAux.x);
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth)), 1.0);
}`;

const HULL_FRAG = /* glsl */`
uniform vec3 uInk, uFog; uniform float uHullTint, uFogNear, uFogFar;
varying vec3 vCol; varying float vDepth; varying vec4 vAux;
void main() {
  vec3 hue = vCol / max(max(vCol.r, vCol.g), max(vCol.b, 0.1));
  vec3 col = mix(uInk, mix(vCol, hue, 0.75) * (0.8 + 0.4 * vAux.x), uHullTint);
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth) * 0.9), 1.0);
}`;

// ---------------------------------------------------------------- small extras, one draw call each
const SKY_VERT = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const SKY_FRAG = /* glsl */`
uniform vec3 uSkyTop, uSkyLow, uSkyGlow; uniform float uSkyKind, uAspect, uTime;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 uv = vUv; vec2 q = vec2((uv.x - 0.5) * uAspect, uv.y);
  vec3 col = mix(uSkyLow, uSkyTop, smoothstep(0.0, 1.0, uv.y));
  if (uSkyKind < 0.5) {                      // toybox: horizon glow and big soft out-of-focus lights
    col += uSkyGlow * exp(-pow((uv.y - 0.36) * 3.2, 2.0)) * 0.55;
    for (int i = 0; i < 7; i++) {
      float f = float(i); vec2 c = vec2((hash(vec2(f, 1.0)) - 0.5) * uAspect * 1.1, 0.25 + hash(vec2(f, 2.0)) * 0.7);
      c.y += sin(uTime * 0.2 + f) * 0.02;
      float r = 0.05 + hash(vec2(f, 3.0)) * 0.08;
      col += mix(vec3(1.0, 0.85, 0.5), vec3(0.5, 0.9, 1.0), hash(vec2(f, 4.0))) * smoothstep(r, r * 0.55, length(q - c)) * 0.09;
    }
  } else if (uSkyKind < 1.5) {               // papercut: a paper moon and two layers of cut hills
    float moon = step(length(q - vec2(-0.42, 0.78)), 0.13);
    float bite = step(length(q - vec2(-0.36, 0.81)), 0.11);
    col = mix(col, vec3(1.0, 0.93, 0.74), moon * (1.0 - bite));
    vec2 sg = floor(q * 26.0); float st = step(0.94, hash(sg)) * step(length(fract(q * 26.0) - 0.5), 0.12) * step(0.45, uv.y);
    col = mix(col, vec3(1.0, 0.95, 0.8), st);
    float h1 = 0.34 + 0.06 * sin(q.x * 3.0 + 1.0) + 0.03 * sin(q.x * 9.0);
    float h2 = 0.24 + 0.05 * sin(q.x * 4.0 + 3.0) + 0.02 * sin(q.x * 13.0 + 1.0);
    col = mix(col, uSkyGlow, step(uv.y, h1)); col = mix(col, uSkyGlow * 0.72, step(uv.y, h2));
  } else {                                    // night glass: black, a few hard stars
    vec2 sg = floor(q * 60.0); col += step(0.985, hash(sg)) * step(0.3, uv.y) * vec3(0.35, 0.45, 0.5) * (0.6 + 0.4 * sin(uTime * 1.5 + hash(sg + 3.0) * 6.3));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const HALO_VERT = /* glsl */`
attribute vec3 aCenter; attribute vec4 aTint;
uniform float uBend, uHaloK;
varying vec2 vQ; varying vec3 vTint;
void main() {
  vec4 vp = viewMatrix * vec4(aCenter, 1.0);
  vp.xy += position.xy * aTint.a * uHaloK; vp.z += aTint.a * 0.45;      // face the camera, sit a little in front of its source
  vp.y -= uBend * vp.z * vp.z;
  vQ = position.xy; vTint = aTint.rgb; gl_Position = projectionMatrix * vp;
}`;
const HALO_FRAG = /* glsl */`
uniform float uHaloKind, uHaloGain; varying vec2 vQ; varying vec3 vTint;
void main() {
  float r = length(vQ); if (r > 1.0) discard;
  float a = uHaloKind > 0.5 ? step(r, 0.34) * 0.2 + step(r, 0.52) * 0.1 : pow(1.0 - r, 2.2);   // flat tissue discs, or a soft glow
  gl_FragColor = vec4(vTint * a * uHaloGain, 1.0);
}`;

const SHADOW_VERT = /* glsl */`
uniform float uBend; varying vec2 vQ;
void main() { vQ = uv; vec4 vp = viewMatrix * modelMatrix * vec4(position, 1.0); vp.y -= uBend * vp.z * vp.z; gl_Position = projectionMatrix * vp; }`;
const SHADOW_FRAG = /* glsl */`
uniform float uShadowKind; uniform vec3 uShadowCol; varying vec2 vQ;
void main() {
  float r = length(vQ); if (r > 1.0) discard;
  float a = uShadowKind > 0.5 ? step(r, 0.8) * 0.42 : smoothstep(1.0, 0.25, r) * 0.5;
  gl_FragColor = vec4(uShadowCol, a);
}`;

const MOTE_VERT = /* glsl */`
attribute vec4 aSeed; uniform float uTime, uBend, uMoteSize; varying vec3 vTint; varying float vA;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.35 + aSeed.x * 6.3) * 0.9; p.y += sin(uTime * 0.5 + aSeed.y * 6.3) * 0.5; p.z += cos(uTime * 0.3 + aSeed.z * 6.3) * 0.9;
  vec4 vp = viewMatrix * vec4(p, 1.0); vp.y -= uBend * vp.z * vp.z;
  vA = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed.w) + aSeed.x * 20.0);
  vTint = mix(vec3(1.0, 0.86, 0.45), vec3(0.6, 1.0, 0.8), step(0.6, aSeed.w));
  gl_Position = projectionMatrix * vp; gl_PointSize = uMoteSize * (0.6 + aSeed.w) / max(-vp.z, 1.0);
}`;
const MOTE_FRAG = /* glsl */`
uniform float uMoteKind; varying vec3 vTint; varying float vA;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q);
  float a = uMoteKind > 0.5 ? 1.0 : pow(max(1.0 - r, 0.0), 1.6);                         // paper confetti / pixels are square
  gl_FragColor = vec4(vTint * a * vA, 1.0);
}`;

// ---------------------------------------------------------------- the last pass over the small picture
const POST_VERT = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FRAG = /* glsl */`
uniform sampler2D tMap; uniform vec2 uRes; uniform float uTime, uTiltK, uGrainK, uVigK, uWobbleK, uPaperK, uSat;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 uv = vUv, px = 1.0 / uRes;
  if (uWobbleK > 0.0) {                       // hand-cut edges that boil a few times a second
    float t = floor(uTime * 6.0);
    uv += (vec2(vnoise(uv * uRes / 14.0 + t * 7.0), vnoise(uv * uRes / 14.0 + 40.0 - t * 5.0)) - 0.5) * px * 3.2 * uWobbleK;
  }
  vec3 col = texture2D(tMap, uv).rgb;
  float blur = smoothstep(0.1, 0.5, abs(uv.y - 0.47)) * uTiltK;   // tilt-shift: sharp band across the middle, soft above and below
  if (blur > 0.01) {
    vec3 acc = col; float r = blur * uRes.y * 0.008;
    for (int i = 0; i < 8; i++) { float f = float(i), a = f * 2.39996; acc += texture2D(tMap, uv + vec2(cos(a), sin(a)) * px * r * sqrt((f + 0.5) / 8.0)).rgb; }
    col = acc / 9.0;
  }
  float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, uSat);
  if (uPaperK > 0.0) {                        // paper: soft fibres and a little tooth
    vec2 fp = gl_FragCoord.xy; float fib = vnoise(fp * vec2(0.9, 0.12)) * 0.5 + vnoise(fp * 0.45) * 0.5;
    col *= 1.0 - (fib - 0.5) * 0.09 * uPaperK; col += (hash(fp) - 0.5) * 0.03 * uPaperK;
  }
  vec2 c = vUv - 0.5; col *= 1.0 - dot(c, c) * 1.25 * uVigK;
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * uGrainK;
  gl_FragColor = vec4(col, 1.0);
}`;

const col = (h) => new THREE.Color(h);
const vec3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };

// Each style: how its models are built, its picture size, its colours, and its effects (key, name, what it costs).
export const STYLES = [
  {
    id: 'toybox', name: 'Toybox', frag: TOYBOX,
    blurb: 'Round, chunky and hand-painted, like a toy diorama on a shelf. Soft two-band shading with a wandering brush edge, cool moonlit shadows, warm light pooling round anything that glows.',
    form: { seg: 1, flat: false, round: 0.3, chunk: 1 },
    maxH: 900, pixel: false, hull: 0, hullTint: 0,
    sun: [0.45, 0.8, 0.4], shade: 0x4a4f96, light: 0xf2f6ff, rim: 0x6fa8ff, fog: 0x141a3c, fogNear: 30, fogFar: 62, ink: 0x1a1430,
    sky: { kind: 0, top: 0x0a0e2a, low: 0x1c2452, glow: 0x2f6a78 }, shadowCol: 0x0c1030, haloGain: 0.26, moteSize: 150, sat: 1.1, vig: 0.7,
    fx: [
      ['pools', 'Light pools', 'Up to 8 glowing things light the surfaces near them. A short loop in the surface shader, no real lights.', 1],
      ['rim', 'Moon rim', 'A blue edge light from the view angle. A few instructions per pixel.', 1],
      ['brush', 'Brush wobble', 'The shadow edge and the paint wander with a cheap wave pattern. No texture.', 1],
      ['shadows', 'Blob shadows', 'One soft dark disc under each thing, all in one draw call. No shadow maps.', 1],
      ['halos', 'Glow halos', 'Soft sprites over lights instead of a bloom pass. One draw call.', 1],
      ['motes', 'Fireflies', 'Sixty drifting points animated on the GPU. One draw call.', 1],
      ['sway', 'Wind and flicker', 'Grass, plants and flames move in the vertex shader. Free on the CPU.', 1],
      ['bend', 'Rolling world', 'The floor curls away from the camera, as in Animal Crossing. One line in the vertex shader.', 0],
      ['tilt', 'Tilt-shift', 'Blurs the top and bottom of the small picture: 8 samples in the final pass.', 1],
    ],
  },
  {
    id: 'papercut', name: 'Papercut', frag: PAPERCUT,
    blurb: 'A storybook cut from coloured paper: faceted shapes, flat inks, one hard shadow tone with printed hatching, dark outlines, lantern light as flat discs, and edges that boil like stop-motion.',
    form: { seg: 0.62, flat: true, ico: 1, round: 0, chunk: 0.8 },
    maxH: 1000, pixel: false, hull: 2.6, hullTint: 0,
    sun: [0.5, 0.75, 0.42], shade: 0x5c68b4, light: 0xffffff, rim: 0, fog: 0x1b2a55, fogNear: 30, fogFar: 60, ink: 0x161236,
    sky: { kind: 1, top: 0x182452, low: 0x2a3f7a, glow: 0x1d3a5e }, shadowCol: 0x161236, haloGain: 1, moteSize: 90, sat: 1.14, vig: 0.45,
    fx: [
      ['outline', 'Ink outline', 'Each model drawn a second time, slightly swollen and dark. Doubles the draw calls of what it outlines, still tiny.', 1],
      ['hatch', 'Hatched shadow', 'Diagonal print lines inside the shadow tone, from the pixel position. Almost free.', 1],
      ['pools', 'Lantern discs', 'Light pools with hard edges, like discs of lighter paper.', 1],
      ['shadows', 'Cut shadows', 'Hard dark discs under each thing. One draw call.', 1],
      ['halos', 'Tissue halos', 'Flat see-through discs round lights. One draw call.', 0],
      ['motes', 'Confetti', 'Square paper flecks drifting. One draw call.', 1],
      ['sway', 'Wind and flicker', 'Vertex shader movement.', 1],
      ['twos', 'On twos', 'Movement updates 8 times a second, like stop-motion. Free.', 1],
      ['wobble', 'Edge boil', 'Every edge shifts by a pixel or two, six times a second. One lookup in the final pass.', 1],
      ['paper', 'Paper grain', 'Fibres and tooth in the final pass. No texture.', 1],
      ['bend', 'Rolling world', 'The floor curls away from the camera.', 0],
    ],
  },
  {
    id: 'glass', name: 'Night glass', frag: GLASS,
    blurb: 'The current black-and-neon look grown solid: dark glassy bodies, a bright contour in each thing\'s own colour, glow from inside, and a floor that only shows where light falls. Kept chunky-pixelled.',
    form: { seg: 0.75, flat: false, round: 0.2, chunk: 0.45 },
    maxH: 500, pixel: true, hull: 1.5, hullTint: 1,
    sun: [0.3, 0.85, 0.4], shade: 0, light: 0xffffff, rim: 0, fog: 0x000000, fogNear: 26, fogFar: 58, ink: 0x000000,
    sky: { kind: 2, top: 0x000000, low: 0x03060a, glow: 0 }, shadowCol: 0x000000, haloGain: 0.5, moteSize: 60, sat: 1.05, vig: 1,
    fx: [
      ['outline', 'Neon contour', 'Each model drawn a second time, swollen, in its own bright colour. Replaces the wireframe lines.', 1],
      ['rim', 'Edge glow', 'Colour gathers toward the silhouette. A few instructions per pixel.', 1],
      ['pools', 'Light pools', 'Glowing things light what is near them; the floor is dark elsewhere.', 1],
      ['grid', 'Floor grid', 'The floor\'s grid lines appear only inside light pools. Drawn in the shader, no line geometry.', 1],
      ['halos', 'Glow halos', 'Soft sprites over lights. One draw call.', 1],
      ['motes', 'Fireflies', 'Drifting pixels. One draw call.', 1],
      ['sway', 'Wind and flicker', 'Vertex shader movement.', 1],
      ['pixel', 'Chunky pixels', 'Draws a 500-line picture and scales it up unsmoothed: the biggest saving of all.', 1],
      ['tilt', 'Tilt-shift', '8 samples in the final pass.', 1],
      ['grain', 'Film grain', 'Noise in the final pass.', 1],
      ['bend', 'Rolling world', 'The floor curls away from the camera.', 0],
    ],
  },
];

// Build a style's materials. They all share one set of uniforms, so a toggle changes every material at once.
export function makeLook(style) {
  const U = {
    uTime: { value: 0 }, uBend: { value: 0 }, uSwayK: { value: 1 }, uHullW: { value: 0.003 },
    uPoolK: { value: 1 }, uRimK: { value: 1 }, uBrushK: { value: 1 }, uHatchK: { value: 1 }, uGridK: { value: 1 }, uGround: { value: 0 },
    uFogNear: { value: style.fogNear }, uFogFar: { value: style.fogFar },
    uSun: { value: new THREE.Vector3(...style.sun).normalize() }, uShade: { value: vec3(style.shade) }, uLight: { value: vec3(style.light) },
    uRim: { value: vec3(style.rim) }, uFog: { value: vec3(style.fog) }, uInk: { value: vec3(style.ink) }, uHullTint: { value: style.hullTint },
    uPool: { value: Array.from({ length: POOLS }, () => new THREE.Vector4(0, -99, 0, 1)) }, uPoolCol: { value: Array.from({ length: POOLS }, () => new THREE.Vector3()) },
    uSkyTop: { value: vec3(style.sky.top) }, uSkyLow: { value: vec3(style.sky.low) }, uSkyGlow: { value: vec3(style.sky.glow) }, uSkyKind: { value: style.sky.kind }, uAspect: { value: 1 },
    uHaloK: { value: 1 }, uHaloKind: { value: style.id === 'papercut' ? 1 : 0 }, uHaloGain: { value: style.haloGain },
    uShadowKind: { value: style.id === 'papercut' ? 1 : 0 }, uShadowCol: { value: vec3(style.shadowCol) },
    uMoteSize: { value: style.moteSize }, uMoteKind: { value: style.id === 'toybox' ? 0 : 1 },
  };
  const mat = (o) => new THREE.ShaderMaterial({ uniforms: U, ...o });
  const body = mat({ vertexShader: VERT, fragmentShader: FRAG_HEAD + style.frag });
  // the floor is the same shader with uGround on: a copy that shares every uniform but that one
  const floor = new THREE.ShaderMaterial({ uniforms: { ...U, uGround: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG_HEAD + style.frag });
  const hull = style.hull ? mat({ vertexShader: VERT, fragmentShader: HULL_FRAG, defines: { HULL: 1 }, side: THREE.BackSide }) : null;
  const sky = mat({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false });
  const halo = mat({ vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const shadow = mat({ vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mote = mat({ vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const P = { tMap: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: U.uTime, uTiltK: { value: 0 }, uGrainK: { value: 0 }, uVigK: { value: style.vig }, uWobbleK: { value: 0 }, uPaperK: { value: 0 }, uSat: { value: style.sat } };
  const post = new THREE.ShaderMaterial({ uniforms: P, vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
  return { U, P, body, floor, hull, sky, halo, shadow, mote, post, background: col(style.sky.low) };
}
