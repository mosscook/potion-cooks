// The dreamworld's sky: deep and far. One full-screen triangle drawn at the very back (after the solid things, so
// only the pixels nothing covers are shaded) and one draw of stars that never come closer however far you travel.
//   const sky = dreamSky(); scene.add(sky);   each frame: sky.userData.update(pictureHeight)
// In it: a night gradient down to the haze on the horizon (SKY.uFog, so far clouds fade into it), nebulae, a river
// of stars, the moon exactly where the clouds' moonlight comes from (SKY.uMoonDir), and a ringed giant, pale as a
// daytime moon, low on the horizon.
import * as THREE from 'three';
import { SKY, initSky, rng } from './cloud-kit.js';

const VERT_DOME = /* glsl */`
varying vec3 vDir;
void main() {
  vec3 v = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0);
  vDir = v * mat3(viewMatrix);            // the ray through this pixel, in the world
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;
const FRAG_DOME = /* glsl */`
uniform sampler3D uNoise; uniform float uTime, uGiant; uniform vec3 uFog, uMoonDir, uRiver, uGiantDir, uUnderA, uUnderB; uniform vec4 uUnder;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir); float h = d.y, up = smoothstep(-0.02, 0.14, h);
  vec3 c = mix(uFog, vec3(0.085, 0.06, 0.27), smoothstep(-0.02, 0.2, h));
  c = mix(c, vec3(0.016, 0.018, 0.085), smoothstep(0.12, 0.8, h));
  // where the light from below leaks into the haze
  c += mix(uUnderA, uUnderB, 0.5 + 0.5 * sin(atan(d.z, d.x) * 2.0 + uTime * 0.05)) * exp(-abs(h) * 20.0) * 0.16 * min(uUnder.x, 1.5);
  // nebulae
  vec3 q = d * 0.85 + vec3(0.0, 0.0, uTime * 0.0012);
  float n1 = texture(uNoise, q).r, n2 = texture(uNoise, q * 2.3 + 0.37).g, n3 = texture(uNoise, q * 1.4 + 0.71).b;
  c += mix(vec3(0.46, 0.16, 0.66), vec3(0.08, 0.44, 0.62), n2) * smoothstep(0.42, 0.9, n1 * 0.62 + n3 * 0.38) * 0.42 * up;
  // the river of stars
  float river = exp(-pow(dot(d, uRiver) / 0.2, 2.0));
  c += vec3(0.46, 0.42, 0.9) * river * (0.06 + 0.5 * n2 * n3) * up;
  // the ringed giant: lit along one limb, see-through, half lost in the haze
  if (uGiant > 0.0 && dot(d, uGiantDir) > 0.0) {
    vec3 gx = normalize(cross(vec3(0.0, 1.0, 0.0), uGiantDir)), gy = cross(uGiantDir, gx);
    vec2 uv = vec2(dot(d, gx), dot(d, gy)) / uGiant; float r2 = dot(uv, uv);
    vec2 ru = vec2(uv.x * 0.93 - uv.y * 0.37, uv.x * 0.37 + uv.y * 0.93); float rr = length(vec2(ru.x, ru.y * 3.8));
    float ring = smoothstep(1.3, 1.36, rr) * (1.0 - smoothstep(2.05, 2.12, rr)) * (0.55 + 0.45 * sin(rr * 38.0));
    float haze = smoothstep(-0.02, 0.16, h);
    if (r2 < 1.0) {
      vec3 n = vec3(uv, sqrt(1.0 - r2)); float lit = smoothstep(-0.15, 0.75, dot(n, normalize(vec3(-0.75, 0.5, 0.25))));
      vec3 pc = mix(vec3(0.46, 0.4, 0.86), vec3(1.0, 0.74, 0.86), 0.5 + 0.5 * sin(ru.y * 11.0 + n1 * 4.0));
      c += pc * (0.035 + 0.4 * lit) * smoothstep(1.0, 0.93, r2) * haze;
      if (ru.y > 0.0) ring = 0.0;              // the far half of the ring passes behind
    }
    c += vec3(0.8, 0.76, 1.0) * ring * 0.2 * haze;
  }
  // the moon
  float ang = acos(clamp(dot(d, uMoonDir), -1.0, 1.0));
  float face = texture(uNoise, d * 3.1 + 0.2).r;
  c += vec3(0.5, 0.56, 1.0) * (exp(-ang * 10.0) * 0.5 + exp(-ang * 3.2) * 0.14);
  c = mix(c, vec3(1.0, 0.965, 0.86) * (0.84 + 0.2 * face), smoothstep(0.066, 0.061, ang));
  gl_FragColor = vec4(c, 1.0);
}`;
const VERT_STARS = /* glsl */`
attribute vec4 aStar;    // size, twinkle speed, phase, warmth
uniform float uTime, uViewH;
varying vec3 vCol;
void main() {
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);   // turned, never moved: always far away
  gl_Position.z = gl_Position.w * 0.99999;
  float tw = 0.72 + 0.28 * sin(uTime * aStar.y + aStar.z);
  gl_PointSize = max(aStar.x * uViewH / 720.0, 1.0);
  vCol = mix(vec3(0.72, 0.8, 1.0), vec3(1.0, 0.86, 0.72), aStar.w) * tw * min(aStar.x, 1.6) * smoothstep(-0.02, 0.12, normalize(position).y);
}`;
const FRAG_STARS = /* glsl */`
varying vec3 vCol;
void main() { vec2 p = gl_PointCoord - 0.5; float a = max(1.0 - dot(p, p) * 4.0, 0.0); gl_FragColor = vec4(vCol * a * a, 1.0); }`;

const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
// stars: how many. giant: the ringed giant's size as an angle in radians (0 = none), giantDir: where it hangs.
export function dreamSky({ stars = 1500, seed = 5, giant = 0.2, giantDir = [-0.14, 0.1, -0.98], river = [0.62, 0.7, -0.35] } = {}) {
  initSky();
  const g = new THREE.Group();
  const dome = new THREE.Mesh(TRI, new THREE.ShaderMaterial({ vertexShader: VERT_DOME, fragmentShader: FRAG_DOME, depthWrite: false,
    uniforms: { uNoise: SKY.uNoise, uTime: SKY.uTime, uFog: SKY.uFog, uMoonDir: SKY.uMoonDir, uUnder: SKY.uUnder, uUnderA: SKY.uUnderA, uUnderB: SKY.uUnderB,
      uGiant: { value: giant }, uGiantDir: { value: new THREE.Vector3(...giantDir).normalize() }, uRiver: { value: new THREE.Vector3(...river).normalize() } } }));
  dome.frustumCulled = false; dome.renderOrder = 5;         // after the solid things: it only fills what is left
  const R = rng(seed), pos = new Float32Array(stars * 3), st = new Float32Array(stars * 4), rv = dome.material.uniforms.uRiver.value;
  for (let i = 0; i < stars; i++) {
    let x, y, z;
    for (let tries = 0; tries < 8; tries++) {        // more of them along the river
      const a = R() * Math.PI * 2; y = R() * 0.98 + 0.01; const r = Math.sqrt(1 - y * y); x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (i % 3 || Math.abs(x * rv.x + y * rv.y + z * rv.z) < 0.22) break;
    }
    pos.set([x * 100, y * 100, z * 100], i * 3);
    const big = R(); st.set([big > 0.97 ? 3.4 : big > 0.85 ? 2.3 : 1 + R() * 0.7, 0.6 + R() * 2.4, R() * 6.283, R()], i * 4);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aStar', new THREE.BufferAttribute(st, 4));
  const pts = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: VERT_STARS, fragmentShader: FRAG_STARS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: SKY.uTime, uViewH: SKY.uViewH } }));
  pts.frustumCulled = false; pts.renderOrder = 6;
  g.add(dome, pts); g.userData.dome = dome.material; g.userData.stars = pts;
  return g;
}
