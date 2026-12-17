// Tissue halos (the paper look): the flat see-through discs round anything that glows, as in the style lab's Papercut.
// halo() in assets.js returns one of these instead of a sprite. A halo is not drawn by itself: every halo in a scene
// is gathered just before the scene is drawn and written into ONE mesh of camera-facing discs, so a hundred lanterns,
// potions and spirits cost one draw call instead of a hundred.
//
// A halo behaves like the sprite it replaces: move it, parent it, hide it, scale it (scale.x is its size), set
// h.material.color / .opacity (0 = off). h.material.depthTest = false draws it over everything (map pins).
import * as THREE from 'three';
import { GL_PAPER, paperUniforms, U } from './paper.js';

const ALL = [];   // WeakRefs, so a halo on a spirit that left the game is collected with it
let sweep = 0;

export class Halo extends THREE.Object3D {
  constructor(color, size, opacity = 0.5) {
    super(); this.isHalo = true; this.type = 'Halo';
    this.material = { color: new THREE.Color(color), opacity, depthTest: true, transparent: true, userData: {}, dispose() {} };
    this.scale.set(size, size, 1); ALL.push(new WeakRef(this));
  }
}

const VERT = /* glsl */`
attribute vec3 aCenter; attribute vec4 aTint;
uniform float uBend;
varying vec2 vQ; varying vec3 vTint; varying float vD;
void main() {
  vec4 mv = viewMatrix * vec4(aCenter, 1.0);
  mv.xy += position.xy * aTint.a * 0.5; mv.z += aTint.a * 0.07;     // face the camera, a little in front of its source: the middle of a body shows through, its edges and the ground behind take the tint
  vD = -mv.z; mv.y -= uBend * mv.z * mv.z;
  vQ = position.xy; vTint = aTint.rgb; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying vec2 vQ; varying vec3 vTint; varying float vD;
${GL_PAPER}
void main() {
  float r = length(vQ); if (r > 0.82) discard;
  float a = step(r, 0.5) * 0.66 + step(r, 0.8) * 0.34;               // two flat steps: a disc of tissue on a wider, fainter one
  float far = 1.0 - floor(smoothstep(fogNear, fogFar, vD) * 4.0 + 0.5) / 4.0;
  gl_FragColor = vec4(vTint * a * far, 1.0);
}`;

function makeLayer(depthTest) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const L = { cap: 0, n: 0, g, C: null, T: null };
  L.grow = v => { const cap = Math.max(v, L.cap * 2, 64), C = new Float32Array(cap * 3), T = new Float32Array(cap * 4);
    if (L.C) { C.set(L.C.subarray(0, L.n * 3)); T.set(L.T.subarray(0, L.n * 4)); }
    L.C = C; L.T = T; L.cap = cap;
    g.setAttribute('aCenter', new THREE.InstancedBufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(T, 4).setUsage(THREE.DynamicDrawUsage)); };
  L.grow(64);
  L.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: paperUniforms(), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending }));
  L.mesh.frustumCulled = false; L.mesh.renderOrder = depthTest ? 6 : 30; L.mesh.userData.haloLayer = true;
  return L;
}

// how bright a halo of sprite opacity `op` is as tissue (sprites were soft, so the same number reads a little stronger flat)
const GAIN = 0.42;
const _e = new THREE.Matrix4().elements;
// gather every visible halo under `scene` into its two layers (depth-tested, and drawn over everything)
export function gatherHalos(scene) {
  let H = scene.userData.halos, dead = 0; if (H) H[0].n = H[1].n = 0;
  for (let i = 0; i < ALL.length; i++) {
    const h = ALL[i].deref(); if (!h) { dead++; continue; }
    const m = h.material; if (!h.visible || !h.parent || m.opacity <= 0.004) continue;
    let p = h.parent, ok = true; for (;;) { if (!p.visible) { ok = false; break; } if (!p.parent) break; p = p.parent; }
    if (!ok || p !== scene) continue;
    if (!H) { H = scene.userData.halos = [makeLayer(true), makeLayer(false)]; scene.add(H[0].mesh, H[1].mesh); }   // a scene gets its layers with its first halo
    const L = H[m.depthTest === false ? 1 : 0], e = h.matrixWorld.elements, size = Math.hypot(e[0], e[1], e[2]), k = Math.min(1.6, m.opacity * 2) * GAIN;
    if (L.n >= L.cap) L.grow(L.n + 1);
    const c = L.n * 3, t = L.n * 4; L.C[c] = e[12]; L.C[c + 1] = e[13]; L.C[c + 2] = e[14];
    L.T[t] = m.color.r * k; L.T[t + 1] = m.color.g * k; L.T[t + 2] = m.color.b * k; L.T[t + 3] = size; L.n++;
  }
  if (H) for (const L of H) { L.g.instanceCount = L.n; L.mesh.visible = L.n > 0; L.g.attributes.aCenter.needsUpdate = L.g.attributes.aTint.needsUpdate = true; }
  if (dead > 32 && ++sweep > 120) { sweep = 0; for (let i = ALL.length - 1; i >= 0; i--) if (!ALL[i].deref()) ALL.splice(i, 1); }
}
export const haloCount = () => ALL.length;

// every scene gathers its halos as it is about to be drawn (world matrices are fresh by then)
let hooked = false;
export function hookHalos() {
  if (hooked) return; hooked = true;
  const was = THREE.Scene.prototype.onBeforeRender;
  THREE.Scene.prototype.onBeforeRender = function (renderer, scene, camera, target) { was.call(this, renderer, scene, camera, target);
    U.viewH.value = target ? target.height : renderer.domElement.height;   // thin sticks keep a pixel of width (claymesh.js)
    gatherHalos(scene); };
}
