// A road's weather (route.weather, Moss 2026-12-20: "weather/ambient effects"; content/route-fen.js): drizzle falling
// round the camera and low sheets of mist drifting over the ground. Two draw calls in all: the rain is one set of
// line segments moved in the vertex shader (each streak falls and wraps round a box that follows the camera), the
// mist one instanced mesh of soft discs. Roads without weather draw nothing. Pure looks: the sim never knows.
//
//   rain   { n streaks, area (box width), high (box height), speed, len (streak length, seconds of fall), wind,
//            color, opacity }
//   mist   { n sheets, size [min, max], high [min, max] over the ground, drift (units a second), color, opacity,
//            area (how far round the camera they are spread) }
import * as THREE from 'three';
import { U, BEND } from '../../art/paper.js';
import { makeRandom } from '../../sim/index.js';

let softTex = null;
function soft() {   // a round soft-edged spot, for the mist
  if (softTex || typeof document === 'undefined') return softTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); softTex = new THREE.CanvasTexture(c); return softTex;
}

export function makeRain(W) {
  const n = W.n, pos = new Float32Array(n * 6), seed = new Float32Array(n * 2), end = new Float32Array(n * 2), rnd = makeRandom(97);
  for (let i = 0; i < n; i++) {
    const x = rnd() * W.area, y = rnd() * W.high, z = rnd() * W.area, sd = rnd();   // (both ends of a streak fall together)
    for (let k = 0; k < 2; k++) { pos.set([x, y, z], i * 6 + k * 3); seed[i * 2 + k] = sd; end[i * 2 + k] = k; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const col = new THREE.Color(W.color);
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: U.time, uBend: BEND, uCenter: { value: new THREE.Vector3() }, uColor: { value: new THREE.Vector3(col.r, col.g, col.b) }, uOp: { value: W.opacity },
      uArea: { value: W.area }, uHigh: { value: W.high }, uFall: { value: new THREE.Vector2(W.wind, -W.speed) }, uLen: { value: W.len } },
    vertexShader: `attribute float seed, end; uniform float time, uBend, uArea, uHigh, uLen; uniform vec3 uCenter; uniform vec2 uFall; varying float vA;
      void main(){ vec3 p = position; float t = time * (0.85 + seed * 0.3);
        p.x += uFall.x * t; p.y += uFall.y * t;
        p.x = mod(p.x - uCenter.x + uArea * 0.5, uArea) + uCenter.x - uArea * 0.5;
        p.z = mod(p.z - uCenter.z + uArea * 0.5, uArea) + uCenter.z - uArea * 0.5;
        p.y = mod(p.y, uHigh) + uCenter.y;
        p.xy -= uFall * uLen * 0.06 * end;
        vec4 mv = viewMatrix * vec4(p, 1.0); vA = (1.0 - smoothstep(uArea * 0.25, uArea * 0.5, length(p.xz - uCenter.xz))) * smoothstep(3.0, 7.0, -mv.z);   // (none right in front of the lens)
        mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOp; varying float vA; void main(){ gl_FragColor = vec4(uColor, uOp * vA); }`,
  }));
  m.frustumCulled = false; m.name = 'rain'; m.renderOrder = 5;
  return m;
}

export function makeMist(W, hgt) {
  const n = W.n, rnd = makeRandom(53), geo = new THREE.CircleGeometry(1, 16); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: W.color, map: soft(), transparent: true, opacity: W.opacity, depthWrite: false, fog: false });
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.name = 'mist'; m.renderOrder = 4;
  const sheets = Array.from({ length: n }, () => ({ x: (rnd() - 0.5) * W.area, z: (rnd() - 0.5) * W.area, s: W.size[0] + rnd() * (W.size[1] - W.size[0]), y: W.high[0] + rnd() * (W.high[1] - W.high[0]), sq: 0.5 + rnd() * 0.4, a: rnd() * 6.28, v: 0.6 + rnd() * 0.8 }));
  const o = new THREE.Object3D();
  return {
    m,
    sync(cx, cz, dt) {
      const A = W.area;
      for (let i = 0; i < n; i++) {
        const q = sheets[i]; q.x += W.drift * q.v * dt; q.z += W.drift * 0.4 * q.v * dt;
        if (q.x - cx > A / 2) q.x -= A; if (q.x - cx < -A / 2) q.x += A; if (q.z - cz > A / 2) q.z -= A; if (q.z - cz < -A / 2) q.z += A;
        o.position.set(q.x, hgt(q.x, q.z) + q.y, q.z); o.rotation.set(0, q.a, 0); o.scale.set(q.s, 1, q.s * q.sq); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

export const client = {
  id: 'weather',
  view({ scene, world, hgt }) {
    const W = world.route.weather; if (!W) return {};
    const rain = W.rain && makeRain(W.rain), mist = W.mist && makeMist(W.mist, hgt);
    if (rain) scene.add(rain); if (mist) scene.add(mist.m);
    return {
      sync(S, I, dt, time, cam) {
        const c = cam?.position || { x: I.beetle.x, y: I.beetle.y + 8, z: I.beetle.z };
        if (rain) rain.material.uniforms.uCenter.value.set(c.x, hgt(c.x, c.z) - 1, c.z);   // from just under the ground to `high` over it
        if (mist) mist.sync(c.x, c.z, dt);
      },
    };
  },
};
