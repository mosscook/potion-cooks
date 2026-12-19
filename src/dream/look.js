// The dream diorama's look: chibi plastic toys under a moon. One surface shader for every solid model (painted
// vinyl: soft wrapped moonlight, a sky/cloud-bounce fill, a sharp plastic highlight, a lilac rim), the sky
// backdrop, glow halos, and the last pass (tilt-shift, vignette). No textures, shadow maps or real lights:
// light comes from the moon direction and up to eight lantern "pools" passed as plain numbers.
// Models are baked with Clay (src/art/clay.js): position, normal, aColor, aux = (glow, sway, gloss, phase).
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;   // colours are used as written, like the rest of the project

export const POOLS = 8;

// three moods to try the same toys under. Each: sky top/horizon/low, moon colour + direction, shadow fill, rim, fog
export const SKIES = {
  moonlit: { name: 'Moonlit', top: 0x0b0d2e, mid: 0x34296e, low: 0x6f58ae, moon: 0xd4dcff, shade: 0x40357e, bounce: 0xa47cd0, rim: 0xc6b8ff, fog: 0x3e3378, cloud: 0xe6deff, cloudShade: 0x6a5cb0, dir: [-0.45, 0.75, 0.48], stars: 1 },
  dusk: { name: 'Dusk', top: 0x2a2266, mid: 0xb0608e, low: 0xffb48a, moon: 0xffe6cf, shade: 0x6a4a8c, bounce: 0xff9fae, rim: 0xffd0e8, fog: 0x9a6a9e, cloud: 0xfff1ea, cloudShade: 0xc08ab8, dir: [-0.6, 0.45, 0.4], stars: 0.35 },
  deep: { name: 'Deep dream', top: 0x020a1c, mid: 0x0d3550, low: 0x1f8a8a, moon: 0xb8fff0, shade: 0x163a5c, bounce: 0x50c8b8, rim: 0x8affea, fog: 0x0d3350, cloud: 0xdafaf6, cloudShade: 0x3a7a96, dir: [0.35, 0.8, 0.4], stars: 1.4 },
};

const col = (h) => new THREE.Color(h);

// uniforms shared by every material, so a mood or switch change is one write
export const U = {
  uTime: { value: 0 },
  uMoon: { value: new THREE.Vector3(-0.45, 0.75, 0.48).normalize() },
  uMoonCol: { value: col(0xdfe6ff) }, uShade: { value: col(0x4b3f8c) }, uBounce: { value: col(0xb48ad8) },
  uRim: { value: col(0xc6b8ff) }, uFog: { value: col(0x4a3d8a) },
  uFogNear: { value: 30 }, uFogFar: { value: 110 },
  uGlossK: { value: 1 }, uRimK: { value: 1 }, uPoolK: { value: 1 }, uSwayK: { value: 1 }, uBands: { value: 0 },
  uPool: { value: Array.from({ length: POOLS }, () => new THREE.Vector4(0, -999, 0, 0.001)) },
  uPoolCol: { value: Array.from({ length: POOLS }, () => new THREE.Color(0)) },
  uCloud: { value: col(0xf4eeff) }, uCloudShade: { value: col(0x8c7fd0) }, uBreathe: { value: 1 },
};

const VERT = /* glsl */`
attribute vec3 aColor; attribute vec4 aux;
uniform float uTime, uSwayK;
varying vec3 vCol, vN, vW; varying vec4 vAux; varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float ph = aux.w * 6.2831, sw = aux.y * uSwayK;
  wp.x += sin(uTime * 1.7 + ph + wp.y * 0.8) * 0.12 * sw;      // floppy hats, streamers, grass
  wp.z += cos(uTime * 1.3 + ph * 1.3 + wp.y * 0.6) * 0.09 * sw;
  vec4 vp = viewMatrix * wp;
  vCol = aColor; vAux = aux; vW = wp.xyz; vDepth = -vp.z;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * vp;
}`;

const LIGHT = /* glsl */`
uniform float uTime, uGlossK, uRimK, uPoolK, uFogNear, uFogFar, uBands;
uniform vec3 uMoon, uMoonCol, uShade, uBounce, uRim, uFog;
uniform vec4 uPool[${POOLS}]; uniform vec3 uPoolCol[${POOLS}];
vec3 pools(vec3 N, vec3 W) {
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${POOLS}; i++) {
    vec3 d = uPool[i].xyz - W; float a = clamp(1.0 - length(d) / uPool[i].w, 0.0, 1.0);
    s += uPoolCol[i] * a * a * (0.3 + 0.7 * max(dot(N, normalize(d)), 0.0));
  }
  return s * uPoolK;
}
`;

const FRAG = /* glsl */`
${LIGHT}
varying vec3 vCol, vN, vW; varying vec4 vAux; varying float vDepth;
void main() {
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW), base = vCol;
  float ndl = dot(N, uMoon);
  float wrap = clamp((ndl + 0.4) / 1.4, 0.0, 1.0);
  wrap = mix(wrap, smoothstep(0.42, 0.5, wrap) * 0.6 + smoothstep(0.72, 0.8, wrap) * 0.4, uBands);   // optional painted bands
  vec3 fill = mix(uBounce * 0.55, uShade, N.y * 0.5 + 0.5);              // cloud bounce from below, night sky above
  vec3 col = base * (fill * 0.72 + uMoonCol * wrap * 0.66);
  col += base * pools(N, vW) * 0.7;                                         // lantern light
  float gloss = (0.35 + vAux.z) * uGlossK;                                 // everything is a bit of vinyl; glass and gold more
  vec3 H = normalize(uMoon + V);
  col += uMoonCol * smoothstep(0.972, 0.99, dot(N, H)) * gloss * 0.6;   // the crisp toy highlight
  col += vec3(1.0) * pow(max(dot(N, normalize(V + vec3(0.0, 0.9, 0.0))), 0.0), 40.0) * gloss * 0.08;   // soft sheen from above the camera
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += uRim * fr * (0.25 + 0.75 * max(ndl * 0.5 + 0.5, 0.0)) * uRimK * 0.55;   // moonlit rim
  col = mix(col, base * 1.25 + 0.06, clamp(vAux.x, 0.0, 1.0));            // things that glow by themselves
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth) * 0.9 * step(vAux.x, 1.5));   // glow over 1.5: sky things, no fog
  gl_FragColor = vec4(col, 1.0);
}`;

export const toyMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });   // some lathes are spun top-down; the shader flips their normals

// ---- clouds (simple spheres to start; see clouds.js) ----
// instanced unit balls. Per instance: matrix, colour tint. The ball breathes a little along its normal so a
// cluster reads as soft and alive; light wraps far round (clouds scatter), the shadow side takes the bounce colour,
// and the edge picks up a silver lining.
const CLOUD_VERT = /* glsl */`
uniform float uTime, uBreathe;
varying vec3 vN, vW, vTint; varying float vDepth;
void main() {
  vec3 n = normalize(normal);
  vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float s = length(instanceMatrix[0].xyz);
  float wob = sin(dot(n, vec3(3.1, 2.3, 1.7)) * 2.0 + uTime * 1.1 + c.x * 0.7 + c.z * 0.5) * 0.045
            + sin(dot(n, vec3(-1.9, 4.1, 2.9)) * 2.4 - uTime * 0.8 + c.y) * 0.03;
  vec3 p = position * (1.0 + wob * uBreathe);
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vec4 vp = viewMatrix * wp;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n);
  vW = wp.xyz; vDepth = -vp.z;
#ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
#else
  vTint = vec3(1.0);
#endif
  gl_Position = projectionMatrix * vp;
}`;
const CLOUD_FRAG = /* glsl */`
${LIGHT}
uniform vec3 uCloud, uCloudShade;
varying vec3 vN, vW, vTint; varying float vDepth;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float wrap = clamp((dot(N, uMoon) + 0.7) / 1.7, 0.0, 1.0);
  vec3 lit = uCloud * vTint, dark = uCloudShade * mix(vec3(1.0), vTint, 0.6);
  vec3 col = mix(dark, lit, smoothstep(0.15, 0.95, wrap));
  col = mix(col, col * 0.7 + uBounce * 0.3, smoothstep(0.0, -0.8, N.y) * 0.6);   // bounce light on the bellies
  col += lit * pools(N, vW) * 0.6;
  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  col += mix(uRim, vec3(1.0), 0.4) * fr * (0.35 + 0.65 * wrap) * uRimK * 0.5;   // silver lining
  col = mix(col, uFog, smoothstep(uFogNear, uFogFar, vDepth) * 0.75);
  gl_FragColor = vec4(col, 1.0);
}`;
export const cloudMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG });

// ---- glow halos: soft additive dots (one draw call per group). Positions are local to the group they ride in ----
const HALO_VERT = /* glsl */`
attribute float aSize; attribute vec3 aCol; attribute float aPhase;
uniform float uTime, uPx;
varying vec3 vCol;
void main() {
  vec4 vp = modelViewMatrix * vec4(position, 1.0);
  vCol = aCol * (0.85 + 0.15 * sin(uTime * 2.3 + aPhase * 6.28));
  gl_PointSize = aSize * uPx / max(-vp.z, 0.5);
  gl_Position = projectionMatrix * vp;
}`;
const HALO_FRAG = /* glsl */`
uniform float uHaloK;
varying vec3 vCol;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = exp(-d * d * 4.0) * (1.0 - d) * uHaloK;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;
export const haloU = { uPx: { value: 500 }, uHaloK: { value: 1 } };
const haloMat = new THREE.ShaderMaterial({ uniforms: { ...haloU, uTime: U.uTime }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
// list: [{ p: [x,y,z], size, color, phase }]
export function halos(list) {
  const g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(h => h.p), 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(list.map(h => h.size), 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(list.flatMap(h => (c.setHex(h.color), [c.r, c.g, c.b])), 3));
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(list.map(h => h.phase ?? Math.random()), 1));
  const p = new THREE.Points(g, haloMat); p.renderOrder = 5; p.frustumCulled = false; p.userData.halo = true;
  return p;
}

// ---- the sky: one full-screen triangle drawn behind everything, plus the stars and the moon as halos ----
export const skyU = { uTop: { value: col(0) }, uMid: { value: col(0) }, uLow: { value: col(0) }, uStars: { value: 1 }, uAspect: { value: 1 },
  uInvProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix4() } };
const SKY_VERT = `varying vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const SKY_FRAG = /* glsl */`
uniform vec3 uTop, uMid, uLow; uniform float uStars, uTime; uniform mat4 uInvProj, uCamRot;
varying vec2 vUv;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec4 v = uInvProj * vec4(vUv, 1.0, 1.0); vec3 d = normalize((uCamRot * vec4(v.xyz / v.w, 0.0)).xyz);
  float h = d.y;
  vec3 col = mix(uMid, uTop, smoothstep(0.0, 0.7, h));
  col = mix(col, uLow, smoothstep(0.08, -0.35, h));
  col += uMid * exp(-pow(h * 5.0, 2.0)) * 0.35;                             // a glow along the horizon
  vec3 g = d * 140.0, id = floor(g);                                        // stars fixed to the sky, twinkling
  float r = hash(id), st = step(0.985, r) * smoothstep(0.36, 0.0, length(fract(g) - 0.5));
  st *= 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 40.0);
  col += vec3(1.0, 0.95, 0.85) * st * uStars * smoothstep(-0.05, 0.25, h);
  gl_FragColor = vec4(col, 1.0);
}`;
export function skyMesh() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...skyU, uTime: U.uTime }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthWrite: false }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

export function setSky(id) {
  const s = SKIES[id] || SKIES.moonlit;
  U.uMoon.value.set(...s.dir).normalize();
  U.uMoonCol.value.setHex(s.moon); U.uShade.value.setHex(s.shade); U.uBounce.value.setHex(s.bounce);
  U.uRim.value.setHex(s.rim); U.uFog.value.setHex(s.fog); U.uCloud.value.setHex(s.cloud); U.uCloudShade.value.setHex(s.cloudShade);
  skyU.uTop.value.setHex(s.top); skyU.uMid.value.setHex(s.mid); skyU.uLow.value.setHex(s.low); skyU.uStars.value = s.stars;
  return s;
}

// ---- the last pass: the scene is drawn into a picture a bit smaller than the screen, then finished here ----
export const postU = { tMap: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTilt: { value: 1 }, uFocusY: { value: 0.45 }, uVig: { value: 1 } };
const POST_VERT = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FRAG = /* glsl */`
uniform sampler2D tMap; uniform vec2 uRes; uniform float uTilt, uFocusY, uVig;
varying vec2 vUv;
void main() {
  vec3 col = texture2D(tMap, vUv).rgb;
  float blur = smoothstep(0.16, 0.5, abs(vUv.y - uFocusY)) * uTilt;          // tilt-shift: sharp band, soft top and bottom
  if (blur > 0.01) {
    vec2 px = blur * 3.2 / uRes; vec3 s = col;
    // 12 taps on two rings (golden-angle), cheap enough for an iPad at this size
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.39996, r = (i < 6) ? 1.0 : 2.0;
      s += texture2D(tMap, vUv + vec2(cos(a), sin(a)) * px * r).rgb;
    }
    col = s / 13.0;
  }
  vec2 q = vUv - 0.5;
  col *= mix(1.0, smoothstep(0.95, 0.25, length(q * vec2(1.1, 1.0))), 0.55 * uVig);   // vignette
  gl_FragColor = vec4(col, 1.0);
}`;
export const postMat = new THREE.ShaderMaterial({ uniforms: postU, vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false });
