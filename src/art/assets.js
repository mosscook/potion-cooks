// Spirit cafe: shared 3D assets.
// Every model the game draws is built here, so the game (index.html) and the asset viewer use the same code.
// Edit a builder here and both pick it up. Coordinates: +y up, +z is the front of a model, -x is its right side.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

// Drinks, feral colour and deck stations are game content now (src/content); re-exported here so older imports keep working.
import { DRINKS, FERAL, WHITE as WHITE_DRINK } from '../content/drinks.js';
import { DECK_STATIONS } from '../content/stations.js';
import { BEETLE_STYLES } from '../content/beetles.js';
export { DRINKS, FERAL, DECK_STATIONS, BEETLE_STYLES };
// shared clock for every shader (set U.time.value each frame)
// shared uniforms: the clock, and where custom line shaders fade to black (match scene.fog; the game tightens
// them outside, see makeWorldView().setFog)
import { U, PAPER, HAZE, PALETTE, glv, paperMat, paperHex, paperUniforms, GL_PAPER } from './paper.js';
import { Halo, hookHalos } from './halos.js';
import { hookStrips } from './strips.js';
import { clay, M, PAL, mix } from './claymesh.js';
export { U, PAPER, HAZE };
if (PAPER.on) { hookHalos(); hookStrips(); }

// ---------------------------------------------------------------- post: crisp low-res lines, tilt-shift, grain, vignette
const POST_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_F = `
uniform sampler2D tDiffuse; uniform vec2 res; uniform float time; uniform float tilt; uniform float focus; uniform float day;
varying vec2 vUv;
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
void main(){
  vec2 uv = vUv;
#ifdef PAPER
  float bt = floor(time * 6.0);   // hand-cut edges that boil a little, six times a second
  uv += (vec2(vn(uv * res / 14.0 + bt * 7.0), vn(uv * res / 14.0 + 40.0 - bt * 5.0)) - 0.5) * 1.4 / res;
#endif
  vec3 c = texture2D(tDiffuse, uv).rgb;
  float r = tilt * smoothstep(0.10, 0.5, abs(vUv.y - focus)) * 3.2;
  if (r > 0.05) {
    vec3 acc = c; float ws = 1.0;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.39996;
      float rr = sqrt((float(i) + 0.5) / 12.0) * r;
      acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * rr / res).rgb; ws += 1.0;
    }
    c = acc / ws;
  }
#ifdef PAPER
  vec2 fp = gl_FragCoord.xy; float fib = vn(fp * vec2(0.9, 0.12)) * 0.5 + vn(fp * 0.45) * 0.5;   // paper fibres and tooth
  c *= 1.0 - (fib - 0.5) * 0.09; c += (h21(fp) - 0.5) * 0.03;
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55 * (1.0 - day * 0.6);
  c = mix(c, c * 1.1 + 0.035, day);   // full daylight (art/paper.js setDaylight)
#else
  c += (h21(floor(vUv * res) + fract(time * 7.13) * 91.7) - 0.5) * 0.075;
  vec2 q = (vUv - 0.5) * vec2(1.15, 1.0);
  c *= 1.0 - smoothstep(0.38, 0.85, length(q)) * 0.8;
#endif
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;
export function postMat(tex, tilt) {
  return new THREE.ShaderMaterial({ vertexShader: POST_V, fragmentShader: POST_F, depthTest: false, depthWrite: false, defines: PAPER.on ? { PAPER: 1 } : {},
    uniforms: { tDiffuse: { value: tex }, res: { value: new THREE.Vector2(4, 4) }, time: U.time, tilt: { value: tilt }, focus: { value: 0.45 }, day: U.day } });
}

// ---------------------------------------------------------------- helpers
export const GL_NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
float moon(vec2 p, float t){
  float n = vnoise(p*0.05 + vec2(t*0.02, t*0.011)) * 0.62 + vnoise(p*0.17 + vec2(-t*0.05, t*0.03)) * 0.38;
  return smoothstep(0.46, 0.64, n);
}`;
export const haloTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
export function halo(color, size, op = 0.5) {
  if (PAPER.on) return new Halo(color, size, op);   // paper: a tissue disc, all of a scene's halos in one draw (halos.js)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1); return s;
}
export function wire(geo, color, fill = 0x030406, opts = {}) {
  const g = new THREE.Group();
  if (PAPER.on) {
    // paper: one flat-shaded cut in the part's colour. The line set is still made (code all over recolours, fades and
    // hides userData.lines) but sits on a layer no camera draws, and the paper shares its colour object.
    const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: paperHex(color, opts.add ? color : fill), transparent: opts.lo !== undefined, opacity: opts.lo ?? 1 }));
    l.layers.set(31); g.add(l); g.userData.lines = l;
    if (fill !== null) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox, tall = bb.max.y - bb.min.y;
      const m = new THREE.Mesh(geo, paperMat({ color: l.material.color, glow: opts.add ? 0.85 : 0, opacity: opts.add ? 0.8 : 1, grad: !opts.add && opts.grad !== false && tall > 1e-3 ? [bb.min.y, bb.max.y] : null }));
      g.add(m); g.userData.fill = m;
    } else { l.geometry = new THREE.EdgesGeometry(geo, opts.th ?? 1); l.layers.set(0); }   // a part that was lines only stays a line drawing
    return g;
  }
  if (fill !== null) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: fill, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
      transparent: opts.fo !== undefined, opacity: opts.fo ?? 1, blending: opts.add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !opts.add, side: THREE.DoubleSide }));
    g.add(m); g.userData.fill = m;
  }
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, opts.th ?? 1), new THREE.LineBasicMaterial({ color, transparent: opts.lo !== undefined, opacity: opts.lo ?? 1 }));
  g.add(l); g.userData.lines = l; return g;
}
export function polyline(pts, color, opts = {}) {
  const g = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p)));
  const M = opts.loop ? THREE.LineLoop : THREE.Line;
  return new M(g, new THREE.LineBasicMaterial({ color, transparent: opts.o !== undefined, opacity: opts.o ?? 1 }));
}
export function circlePts(r, n = 48, y = 0) { const a = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; a.push([Math.cos(t) * r, y, Math.sin(t) * r]); } return a; }
export function label(text, color) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const f = '600 44px "Pixelify Sans", system-ui, sans-serif'; g.font = f;
  const w = Math.ceil(g.measureText(text).width) + 28; c.width = w; c.height = 64;
  g.font = f; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 6, w, 52);
  g.strokeStyle = '#' + color.toString(16).padStart(6, '0'); g.lineWidth = 3; g.strokeRect(1.5, 7.5, w - 3, 49);
  g.fillStyle = g.strokeStyle; g.textBaseline = 'middle'; g.fillText(text, 14, 33);
  const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.scale.set(w / 64 * 0.9, 0.9, 1); s.renderOrder = 10; return s;
}

// ---------------------------------------------------------------- forest props
// a rock's shape: a lumpy squashed icosahedron of radius r (the same for a given r and seed)
function rockGeo(r, seed) {
  const g = new THREE.IcosahedronGeometry(1, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.78 + 0.44 * Math.abs(Math.sin(x * 12.9 + y * 7.3 + z * 3.1 + r + seed)); p.setXYZ(i, x * k, y * k * 0.72, z * k); }
  g.scale(r, r, r); return g;
}
// paper look: a clay stone, dark at the foot, pale on top, with a pad of moss on the bigger ones (into Clay c)
function rockClay(c, r, seed) {
  c.add(rockGeo(r, seed), { color: mix(PAL.rock, 0x3a3a5c, 0.35), top: PAL.rockTop });
  if (r > 0.6) c.ball({ m: M(r * 0.12, r * 0.5, -r * 0.08, 0, seed, 0, r * 0.52, r * 0.2, r * 0.44), color: PAL.mossDark, top: PAL.moss, dome: 0.2, lod: 0.5 });
}
export function makeRock(r, seed = 0) {
  if (PAPER.on) { const m = clay(c => rockClay(c, r, seed)); const w = new THREE.Group(); w.add(m); w.userData.fill = m; return w; }
  return wire(rockGeo(r, seed), 0x8b9cab, 0x05070a);
}
// a rock added to a static batch (art/batch.js makeBatch) at placement t ({ p, r }): the same rock as makeRock,
// but a whole stretch of the forest's rocks draws in one call instead of one call per rock
export function addRock(B, r, seed, t) {
  if (PAPER.on) B.clay(c => rockClay(c, r, seed), t); else B.wire(rockGeo(r, seed), 0x8b9cab, 0x05070a, t);
  return B;
}
export function makeMushroom(s, capColor, house) {
  const g = new THREE.Group();
  if (PAPER.on) {   // clay: a pale stalk, a glowing cap with spots (the style lab's puffcap), its halo, a lit door on a house
    const hi = mix(capColor, 0xffffff, 0.45);
    g.add(clay(c => {
      c.lathe([[0.62 * s, 0], [0.47 * s, 0.7 * s], [0.42 * s, 1.5 * s], [0.5 * s, 2.0 * s]], { color: mix(PAL.stem, capColor, 0.35), top: PAL.stem, glow: 0.08, sides: 6 });
      c.ball({ m: M(0, 1.95 * s, 0, 0, 0.3, 0, 1.6 * s, 1.15 * s, 1.6 * s), dome: 0.1, color: capColor, top: hi, glow: [0.22, 0.5], lod: s > 2 ? 1.7 : 1 });
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, r = 0.95 * s; c.ball({ m: M(Math.cos(a) * r, 1.95 * s + 1.15 * s * Math.sqrt(1 - (r / (1.6 * s)) ** 2) - 0.02 * s, Math.sin(a) * r, 0, 0, 0, 0.2 * s, 0.09 * s, 0.2 * s), color: 0xfff6e0, glow: 0.9, lod: 0.3 }); }
      if (house) { c.slab(0.5 * s, 0.62 * s, 0.08 * s, { m: M(0, 1.1 * s, 0.46 * s), color: 0xffa040, top: PAL.window, glow: 1 });
        c.slab(0.66 * s, 0.08 * s, 0.14 * s, { m: M(0, 1.45 * s, 0.47 * s), color: PAL.wood, top: PAL.woodTop }); }
    }));
    const h = halo(capColor, 4 * s, 0.25); h.position.y = 2.6 * s; g.add(h);
    if (house) { const hw = halo(0xffb050, 2.4 * s, 0.4); hw.position.set(0, 1.1 * s, 0.6 * s); g.add(hw); }
    return g;
  }
  const st = wire(new THREE.CylinderGeometry(0.45 * s, 0.6 * s, 2.0 * s, 5), 0xb7c4d6, 0x06070a); st.position.y = 1.0 * s; g.add(st);
  const cg = new THREE.SphereGeometry(1.6 * s, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2); cg.scale(1, 0.75, 1);
  const cap = wire(cg, capColor, capColor, { fo: 0.1, add: true }); cap.position.y = 1.9 * s; g.add(cap);
  const h = halo(capColor, 4 * s, 0.25); h.position.y = 2.6 * s; g.add(h);
  if (house) {
    const w = wire(new THREE.PlaneGeometry(0.5 * s, 0.6 * s), 0xffc070, 0xffa040, { fo: 0.7, add: true }); w.position.set(0, 1.1 * s, 0.47 * s); g.add(w);
    const hw = halo(0xffb050, 2.4 * s, 0.4); hw.position.set(0, 1.1 * s, 0.6 * s); g.add(hw);
  }
  return g;
}
// the fallen log used as a creek bridge: 23 long along z, centred on the origin
export function makeLog() {
  const g = new THREE.Group();
  if (PAPER.on) {   // clay: bark dark below and warm on top, pale cut ends, a few knots and a patch of moss
    g.add(clay(c => {
      c.at(M(0, 0, -11.5, Math.PI / 2, 0, 0), () => c.cyl(1.25, 1.15, { m: M(0, 0, 0, 0, 0, 0, 1, 23, 1), color: PAL.bark, top: PAL.barkTop, sides: 7 }));
      for (const z of [-11.52, 11.52]) c.at(M(0, 0, z, Math.PI / 2, 0, 0), () => c.cyl(0.95, 0.95, { m: M(0, -0.02, 0, 0, 0, 0, 1, 0.04, 1), color: PAL.woodTop, top: PAL.cream, sides: 7 }));
      for (const [x, z, k] of [[0.7, -6, 0.3], [-0.8, 2.5, 0.26], [0.6, 7.5, 0.22]]) c.ball({ m: M(x, 0.75, z, 0, 0, 0, k, k * 0.6, k), color: PAL.bark, top: PAL.barkTop, lod: 0.5 });
      c.ball({ m: M(0.1, 1.02, -2.2, 0, 0.5, 0, 0.8, 0.16, 1.9), color: PAL.mossDark, top: PAL.moss, dome: 0.2, lod: 0.5 });
      c.ball({ m: M(-0.2, 1.0, 6.2, 0, 0.2, 0, 0.6, 0.14, 1.2), color: PAL.mossDark, top: PAL.moss, dome: 0.2, lod: 0.5 });
    }));
    return g;
  }
  const lg = new THREE.CylinderGeometry(1.15, 1.25, 23, 7, 5); lg.rotateX(Math.PI / 2);
  g.add(wire(lg, 0x9a7a5a, 0x0a0705));
  for (const z of [-11.4, 11.4]) { const r = polyline(circlePts(1.2, 7).map(([x, y, zz]) => [x, zz, 0]), 0xbfa07a, { loop: true }); r.position.z = z; g.add(r); }
  return g;
}
// a town lantern on a post, 2.2 tall
export function makeLantern() {
  const g = new THREE.Group();
  if (PAPER.on) {   // clay: a wooden post with a foot, a glowing paper lamp under a little cap, its halo
    g.add(clay(c => {
      c.tube([[0, 0, 0], [0, 1.95, 0]], [0.07, 0.045], { color: PAL.bark, top: PAL.barkTop, sides: 4 });
      c.cyl(0.16, 0.1, { m: M(0, 0, 0, 0, 0, 0, 1, 0.12, 1), color: PAL.bark, top: PAL.barkTop, sides: 5 });
      c.ball({ m: M(0, 2.2, 0, 0, 0, 0, 0.25, 0.3, 0.25), color: 0xffb050, top: 0xfff0c0, glow: [0.8, 1] });
      c.cyl(0.3, 0.04, { m: M(0, 2.42, 0, 0, 0, 0, 1, 0.16, 1), color: PAL.wood, top: PAL.woodTop, sides: 6 });
    }));
    const h = halo(0xffb050, 2.2, 0.5); h.position.y = 2.2; g.add(h);
    return g;
  }
  const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lamp.position.y = 2.2; g.add(lamp);
  const h = halo(0xffb050, 2.2, 0.5); h.position.y = 2.2; g.add(h);
  g.add(polyline([[0, 2.2, 0], [0, 0, 0]], 0x6a5a48));
  return g;
}
// grass: push one blade's line segments into arrays A = { pos, aT, aP, aH, aB (its foot, x and z) }; rand() returns 0..1
export function pushBlade(A, x, y0, z, height, w, rand = Math.random) {
  const a = rand() * 6.28, wx = Math.cos(a), wz = Math.sin(a), ph = rand() * 6.28, segs = 2;
  if (PAPER.on) {   // paper: a solid tapered blade (two quads and a tip), wider than the line blade it replaces
    const v = (t, side) => { const ww = w * 1.6 * (1 - t * 0.85) * side * 0.5; A.pos.push(x + wx * ww, y0 + t * height, z + wz * ww); A.aT.push(t); A.aP.push(ph); A.aH.push(height); A.aB?.push(x, z); };
    v(0, -1); v(0, 1); v(0.5, 1); v(0, -1); v(0.5, 1); v(0.5, -1); v(0.5, -1); v(0.5, 1); v(1, 0);
    return;
  }
  for (const side of [-1, 1]) for (let k = 0; k < segs; k++) for (const q of [k, k + 1]) {
    const t = q / segs, ww = w * (1 - t) * side * 0.5;
    A.pos.push(x + wx * ww, y0 + t * height, z + wz * ww); A.aT.push(t); A.aP.push(ph); A.aH.push(height); A.aB?.push(x, z);
  }
}
// gap: a shared uniform { value: Vector4 (x, z of the cafe, and the unit way out of its window) }: blades whose foot is
// between the Bar's window and GAP.deep out are not drawn, so none stands in front of the patrons (all zero: every blade)
const GAP = { deep: 10, wide: 3 };   // wide: half the clear strip at the cafe; it opens out with the view from the window
export function makeGrass(A, gap = null) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(A.aT, 1));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(A.aP, 1)); g.setAttribute('aH', new THREE.Float32BufferAttribute(A.aH, 1));
  if (gap) g.setAttribute('aB', new THREE.Float32BufferAttribute(A.aB, 2));
  const GRASS_V = `attribute float aT, aP, aH; ${gap ? 'attribute vec2 aB; uniform vec4 uGap;' : ''} uniform float time, uBend; varying float vD, vT; varying vec3 vW;
      void main(){ vec3 p = position; float b = aT * aT * aH;
        p.x += (cos(aP) * 0.2 + sin(time * 1.1 + aP * 3.0 + p.z * 0.05) * 0.05) * b; p.z += sin(aP) * 0.2 * b;
        vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz; vT = aT; vec4 mv = viewMatrix * w; vD = -mv.z; mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv;
        ${gap ? `vec2 d = aB - uGap.xy; float o = dot(d, uGap.zw); if (o > 0.0 && o < ${GAP.deep.toFixed(1)} && abs(dot(d, vec2(uGap.w, -uGap.z))) < ${GAP.wide.toFixed(1)} + o) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);` : ''} }`;
  if (PAPER.on) {
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...paperUniforms(), ...(gap && { uGap: gap }) }, side: THREE.DoubleSide, vertexShader: GRASS_V,
      fragmentShader: `uniform float time; varying float vD, vT; varying vec3 vW; ${GL_NOISE} ${GL_PAPER}
        void main(){ float m = step(0.5, moon(vW.xz, time)); vec3 c = mix(${glv(PALETTE.grass[0])}, ${glv(PALETTE.grass[1])}, step(0.45, vT));
          c = mix(c, ${glv(PALETTE.grass[2])}, step(0.86, vT) * 0.7) * (0.82 + 0.3 * m);
          gl_FragColor = vec4(paperHaze(c, vD), 1.0); }` }));
    m.frustumCulled = false; return m;
  }
  const grass = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar, ...(gap && { uGap: gap }) },
    vertexShader: GRASS_V,
    fragmentShader: `uniform float time, fogNear, fogFar; varying float vD, vT; varying vec3 vW; ${GL_NOISE}
      void main(){ float m = moon(vW.xz, time); vec3 c = mix(vec3(0.06,0.11,0.08), vec3(0.32,0.46,0.36), m) * (0.55 + 0.7 * vT);
        gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear,fogFar,vD)), 1.0); }` }));
  grass.frustumCulled = false; return grass;
}

// ---------------------------------------------------------------- the beetle cafe
// A dung beetle automaton: shovel-toothed head, broad pronotum shield, grooved wing covers (elytra),
// spindly three-part legs with toothed digging forelegs. makeBeetle(style) builds any preset in BEETLE_STYLES;
// every part is placed from the shell sizes, so presets (and later metamorphosis stages) are just numbers.
export const SHELL = 0xd9c9a6, RIM = 0xfff1cc, LIMB = 0xc4b490, HULL = 0x07060a;
// BEETLE_STYLES (the preset numbers) live in src/content/beetles.js.
// an ellipsoid shell with a flattened belly; taper(uz) narrows it toward the ends
export function shellGeo(rx, ry, rz, w, h, taper, poles = 'z') {
  const g = new THREE.SphereGeometry(1, w, h); if (poles === 'z') g.rotateX(Math.PI / 2); else if (poles === 'x') g.rotateZ(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= taper(z); if (y < 0) y *= 0.38;
    p.setXYZ(i, x * rx, y * ry, z * rz);
  }
  g.computeVertexNormals(); return g;
}
// a line drawn along the top of that shell at a fixed fraction of its width
export function shellLine(rx, ry, rz, taper, xf, z0, z1, n = 14) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const uz = z0 + (z1 - z0) * k / n, ux = xf * Math.sqrt(Math.max(0, 1 - uz * uz)), uy = Math.sqrt(Math.max(0, 1 - ux * ux - uz * uz));
    pts.push([ux * taper(uz) * rx, uy * ry + 0.015, uz * rz]);
  }
  return pts;
}
// the crisp outer edge where the shell meets the belly
export function rimLine(rx, ry, rz, taper, n = 40) {
  const pts = []; for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, uz = Math.cos(t), ux = Math.sin(t); pts.push([ux * taper(uz) * rx * 1.01, 0, uz * rz * 1.01]); }
  return pts;
}
// a tapered limb segment spanning y 0..1, stretched between two joints each frame
export function limb(r0, r1, sides = 4, color = LIMB, fill = HULL, wo = {}) {
  const geo = new THREE.CylinderGeometry(r1, r0, 1, sides, 1); geo.translate(0, 0.5, 0);
  return wire(geo, color, fill, wo);
}
const UP = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
export function span(m, a, b) {
  _a.set(...a); _b.set(...b); _d.subVectors(_b, _a); const len = _d.length();
  m.position.copy(_a); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(UP, _d.normalize());
}
// [hip, knee, ankle, foot] for each leg at rest on the sleek body; s = side (+1 left, -1 right)
const LEG_REST = [
  s => [[s * 0.95, 1.05, 1.15], [s * 1.85, 1.3, 1.6], [s * 2.25, 0.3, 2.15], [s * 2.4, 0, 2.55]],
  s => [[s * 1.1, 0.95, 0.05], [s * 2.15, 1.32, 0.15], [s * 2.55, 0.32, -0.05], [s * 2.7, 0, -0.4]],
  s => [[s * 1.0, 0.95, -0.9], [s * 2.05, 1.38, -1.35], [s * 2.4, 0.36, -2.05], [s * 2.45, 0, -2.65]],
];
const TRIPOD_A = [true, false, true, false, true, false];
export function makeBeetle(style = 'sleek', over = {}) {
  const S = { ...(BEETLE_STYLES[style] || BEETLE_STYLES.sleek), ...over };
  // colours can be overridden (palettes, life stages); wo = wire options for see-through shells
  const C = { shell: SHELL, rim: RIM, limb: LIMB, hull: HULL, groove: 0x8f8468, wo: {}, ...(over.colors || {}) };
  const sw = geo => wire(geo, C.shell, C.hull, C.wo);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.rotation.order = 'YXZ';
  const E = S.E, P = S.P, y = S.y, hs = S.head, kz = E[2] / 1.7, dy = y - 1.3;
  // wing covers
  const eT = uz => 1 - Math.max(0, -uz) * S.eTaper[0] - Math.max(0, uz - 0.6) * S.eTaper[1];
  const zE = -0.8 * kz;
  const ely = sw(shellGeo(...E, S.facets[0], S.facets[1], eT, 'z')); ely.position.set(0, y, zE); body.add(ely);
  const seams = new THREE.Group(); seams.position.copy(ely.position); body.add(seams);
  seams.add(polyline(shellLine(...E, eT, 0, -0.98, 0.9), C.shell));
  for (let k = 1; k <= S.grooves; k++) for (const s of [-1, 1]) seams.add(polyline(shellLine(...E, eT, s * k / (S.grooves + 1.3), -0.9, 0.82), C.groove));
  seams.add(polyline(rimLine(...E, eT), C.rim, { loop: true }));
  // pronotum: the wide shield behind the head
  const pT = uz => 1 - Math.max(0, uz) * 0.18;
  const zP = zE + E[2] + 0.08, yP = y + 0.1;
  const pro = sw(shellGeo(...P, Math.max(8, S.facets[0] - 4), Math.max(5, S.facets[1] - 2), pT, 'x')); pro.position.set(0, yP, zP); body.add(pro);
  const prim = polyline(rimLine(...P, pT), C.rim, { loop: true }); prim.position.copy(pro.position); body.add(prim);
  // head: a flat shovel (clypeus) with a toothed front edge, tipped down
  const cl = new THREE.Shape(); cl.moveTo(-0.72, 0);
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.92 - 0.84 * i / 12), r = i % 2 ? 0.84 : 1; cl.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.8); }
  cl.lineTo(0.72, 0); cl.closePath();
  const cg = new THREE.ExtrudeGeometry(cl, { depth: 0.14, bevelEnabled: false }); cg.rotateX(Math.PI / 2);
  const hY = y - 0.12, hZ = zP + P[2] * 0.88;
  const head = sw(cg); head.position.set(0, hY, hZ); head.rotation.x = 0.28; head.scale.setScalar(hs); body.add(head);
  // horn rising off the pronotum, its tip lit as the cafe's lantern
  const hg = new THREE.ConeGeometry(0.11 * Math.max(1, S.horn[0] / 1.2), S.horn[0], 4); hg.translate(0, S.horn[0] / 2, 0);
  const horn = sw(hg); horn.position.set(0, yP + P[1] * 0.76, zP + P[2] * 0.56); horn.rotation.x = S.horn[1]; body.add(horn);
  const tip = new THREE.Vector3(0, S.horn[0], 0).applyEuler(horn.rotation).add(horn.position);
  const lampOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0x9ff5e6 })); lampOrb.position.copy(tip); body.add(lampOrb);
  const lamp = halo(0x9ff5e6, 1.8, 0.6); lamp.position.copy(tip); body.add(lamp);
  // prongs: two forward horns on the pronotum's front corners
  if (S.prongs) for (const s of [-1, 1]) {
    const pg = new THREE.ConeGeometry(0.09, S.prongs, 4); pg.translate(0, S.prongs / 2, 0);
    const pr = sw(pg); pr.position.set(s * P[0] * 0.42, yP + P[1] * 0.55, zP + P[2] * 0.45); pr.rotation.set(1.05, 0, -s * 0.25); body.add(pr);
  }
  // clubbed antennae
  for (const s of [-1, 1]) {
    const a0 = [s * 0.42 * hs, hY + 0.02, hZ + 0.23 * hs], a1 = [s * 0.72 * hs, hY + 0.24 * hs, hZ + 0.53 * hs];
    body.add(polyline([a0, a1], C.limb));
    for (const [ddy, ddz] of [[0.16, 0.1], [0.05, 0.2], [-0.06, 0.22]]) body.add(polyline([a1, [a1[0] + s * 0.2 * hs, a1[1] + ddy * hs, a1[2] + ddz * hs]], C.shell));
  }
  // counter window on the right flank (-x) with an awning
  const wz = zE + 0.25 * kz, wl = 1.7 * Math.min(1, kz + 0.1);
  const win = wire(new THREE.PlaneGeometry(wl, 0.7), 0xffc070, 0xffa040, { fo: 0.55, add: true }); win.position.set(-(E[0] - 0.02), y - 0.02, wz); win.rotation.y = -Math.PI / 2; body.add(win);
  const ax = E[0] + 0.1, aw = wl / 2 + 0.1;
  body.add(polyline([[-ax, y + 0.55, wz - aw], [-ax - 0.7, y + 0.35, wz - aw], [-ax - 0.7, y + 0.35, wz + aw], [-ax, y + 0.55, wz + aw]], 0xffc070));
  const wh = halo(0xffa040, 3.2, 0.5); wh.position.set(-(E[0] + 0.12), y, wz); body.add(wh);
  // brew launcher on top of the wing covers
  const turret = new THREE.Group(); turret.position.set(0, y + E[1] * 0.98, zE); turret.scale.setScalar(S.gun ?? 1); body.add(turret);
  turret.add(wire(new THREE.CylinderGeometry(0.5, 0.62, 0.32, 7), 0xff6f91, 0x0a0508));
  const pivot = new THREE.Group(); pivot.position.y = 0.22; pivot.rotation.x = -0.7; turret.add(pivot);
  const bg = new THREE.CylinderGeometry(0.18, 0.26, 1.8, 6); bg.rotateX(Math.PI / 2); bg.translate(0, 0, 0.9);
  pivot.add(wire(bg, 0xff6f91, 0x0a0508));
  const hop = wire(new THREE.BoxGeometry(0.55, 0.42, 0.55), 0xff6f91, 0x0a0508); hop.position.set(0, 0.45, -0.5); turret.add(hop);
  // brew ball (roller): glass shell, a glowing core of brew inside; the hind legs hold it
  let ball = null, ballZ = 0;
  if (S.ball) {
    const R = S.ball; ballZ = zE - E[2] - R * 0.78;
    ball = new THREE.Group(); ball.position.set(0, R, ballZ); g.add(ball);
    ball.add(wire(new THREE.IcosahedronGeometry(R, 1), 0xffc070, 0x0a0703, { fo: 0.9 }));
    const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R * 0.55, 0)), new THREE.LineBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.8 }));
    ball.add(core); ball.userData.core = core;
    const bh = halo(0xff9f50, R * 3.2, 0.45); bh.position.set(0, R, ballZ); g.add(bh);
  }
  // legs: femur, tibia, tarsus; the forelegs get a broad toothed digging tibia
  const legs = new THREE.Group(); body.add(legs);
  const legParts = [], lt = S.legThick;
  const rest = (k, s) => {
    if (ball && k === 2) { const R = S.ball; return [[s * 0.9, y - 0.3, zE - E[2] * 0.5], [s * (E[0] * 0.95), y + 0.25, zE - E[2] * 0.85], [s * R * 0.95, R * 1.45, ballZ + R * 0.75], [s * R * 0.62, R * 1.55, ballZ + R * 0.25]]; }
    return LEG_REST[k](s).map(([px, py, pz], j) => [px * (j ? S.legReach : 1) * (j ? 1 : E[0] / 1.6), j < 2 ? py + dy : py * Math.min(1, y / 1.3), pz * kz]);
  };
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
    const L = (a, c, n = 4) => limb(a, c, n, C.limb, C.hull, C.wo);
    const fem = L(0.12 * lt, 0.08 * lt), tib = k === 0 ? L(0.16 * lt ** 0.55, 0.1 * lt ** 0.55, 3) : L(0.08 * lt, 0.05 * lt), tar = null;   // no foot segment (Moss 2026-12-15): the tibia reaches the ground
    if (k === 0) for (const t of [0.35, 0.6, 0.85]) { const tg = new THREE.ConeGeometry(0.04 * lt, 0.18, 3); tg.rotateZ(s * Math.PI / 2); const tooth = sw(tg); tooth.position.set(s * 0.17 * lt, t, 0); tib.add(tooth); }
    legs.add(fem, tib); legParts.push({ s, k, fem, tib, tar });
  }
  // phase advances with distance walked; moving is 0..1
  // ground: floor height in body space (raise it to crouch); spread: splay the knees outward (bracing)
  const updateLegs = (phase, moving, ground = 0, spread = 0) => {
    legParts.forEach(({ s, k, fem, tib, tar }, i) => {
      let [hip, knee, ankle, foot] = rest(k, s);
      if (ground || spread) { knee = [knee[0] * (1 + spread * 0.25 + ground * 0.25), knee[1] + ground * 0.3, knee[2]]; ankle = [ankle[0] * (1 + spread * 0.3 + ground * 0.1), ankle[1] + ground, ankle[2]]; foot = [foot[0] * (1 + spread * 0.35), foot[1] + ground, foot[2]]; }
      if (ball && k === 2) { const push = Math.sin(phase * 2 + (s > 0 ? 0 : Math.PI)) * 0.12 * moving; span(fem, hip, knee); span(tib, knee, [foot[0], foot[1], foot[2] + push]); return; }
      const p = phase + (TRIPOD_A[i] ? 0 : Math.PI), sw = Math.sin(p) * 0.4 * moving * kz, lift = Math.max(0, Math.cos(p)) * 0.38 * moving;
      const kn = [knee[0], knee[1] + lift * 0.4, knee[2] + sw * 0.4], an = [ankle[0], ankle[1] + lift, ankle[2] + sw * 0.8], ft = [foot[0], foot[1] + lift * 0.6, foot[2] + sw];
      span(fem, hip, kn); span(tib, kn, ft);
    });
    if (ball) { ball.rotation.x = phase * 0.55; ball.userData.core.rotation.y = phase * 0.3; }
  };
  updateLegs(0, 0);
  // named attach points for later accessories and enhancements (local to body)
  const sockets = { horn: tip.clone(), back: turret.position.clone(), flank: win.position.clone(), rear: new THREE.Vector3(0, y, zE - E[2]), head: new THREE.Vector3(0, hY, hZ) };
  const hips = legParts.map(({ s, k }) => ({ s, k, p: new THREE.Vector3(...rest(k, s)[0]) }));
  const dims = { E, P, y, zE, zP, hY, hZ, kz, wl, wz };
  return { g, body, turret, pivot, legs, win, ball, updateLegs, style, sockets, hips, dims, colors: C };
}

// ---------------------------------------------------------------- spirits
// A spirit is a soft gooey body with its mind-eye orb inside, a crown of flame tips on top and optional goo drips.
// Tips and drips are "tongues": low-poly lathes whose spine bends and flickers every frame. All tongues of one
// spirit share one dynamic buffer (one draw for the fill, one for the lines), so any count is cheap.
export const FLAME_DEFAULTS = { count: 3, center: 1, size: 1, spread: 0.6, falloff: 0.3, jitter: 0.2, lean: 0.35, curl: 0.3, height: 1, flicker: 1, speed: 1, swirl: 0, drips: 0, seed: 1 };
// [min, max, step, label] for UI sliders
export const FLAME_RANGES = {
  count: [1, 9, 1, 'Tips'], center: [0, 1, 1, 'Centre tip'], size: [0.3, 2, 0.05, 'Tip size'], height: [0.4, 2.2, 0.05, 'Height'],
  spread: [0, 1.3, 0.05, 'Spread'], falloff: [0, 0.9, 0.05, 'Outer smaller'], jitter: [0, 1, 0.05, 'Unevenness'],
  lean: [-0.6, 1.2, 0.05, 'Lean out'], curl: [-1.5, 1.5, 0.05, 'Curl'], flicker: [0, 3, 0.05, 'Flicker'], speed: [0, 3, 0.05, 'Speed'],
  swirl: [-2, 2, 0.05, 'Swirl'], drips: [0, 10, 1, 'Drips'], seed: [1, 99, 1, 'Seed'],
};
// body: lathe profile [r, y]; orb: [y, r]; crown: [y, ring radius at spread 1, how far the ring sinks at the rim];
// tip: [height, width] of a full-size tip; dripY: where drips hang from
export const SPIRIT_STYLES = {
  drop:  { name: 'Drop', desc: 'The classic: a soft teardrop with three tips licking up.', body: [[0, 0], [0.44, 0.05], [0.58, 0.24], [0.55, 0.46], [0.38, 0.66], [0, 0.76]], orb: [0.3, 0.23], crown: [0.62, 0.36, 0.12], tip: [0.75, 0.78], dripY: 0.14,
           flame: { count: 3, center: 1, spread: 0.6, falloff: 0.3, lean: 0.45, curl: -0.2 } },
  mochi: { name: 'Mochi', desc: 'Wide and squishy with a fringe of small tips and goo dripping off the sides.', body: [[0, 0], [0.62, 0.04], [0.78, 0.2], [0.72, 0.4], [0.46, 0.55], [0, 0.6]], orb: [0.27, 0.24], crown: [0.5, 0.52, 0.1], tip: [0.5, 0.62], dripY: 0.16,
           flame: { count: 5, center: 1, spread: 0.75, falloff: 0.45, jitter: 0.3, lean: 0.3, curl: -0.15, drips: 5 } },
  bell:  { name: 'Bell', desc: 'A little skirt that flares at the bottom, drips hanging off the hem, two tips on top.', body: [[0, 0.02], [0.74, 0], [0.62, 0.1], [0.5, 0.3], [0.46, 0.54], [0.3, 0.74], [0, 0.8]], orb: [0.38, 0.21], crown: [0.68, 0.3, 0.1], tip: [0.7, 0.72], dripY: 0.04,
           flame: { count: 2, center: 1, spread: 0.55, falloff: 0.5, lean: 0.4, curl: -0.1, drips: 7 } },
  wisp:  { name: 'Wisp', desc: 'Small and slender with one tall curling flame, like a candle that wandered off.', body: [[0, 0], [0.3, 0.06], [0.42, 0.24], [0.38, 0.42], [0.22, 0.56], [0, 0.6]], orb: [0.25, 0.19], crown: [0.48, 0.2, 0.05], tip: [1.25, 0.74], dripY: 0.1,
           flame: { count: 1, center: 1, lean: 0, curl: 0.9, flicker: 1.3, speed: 1.2 } },
  crown: { name: 'Crown', desc: 'A round ball ringed by five even tips curling inward, slowly turning.', body: [[0, 0], [0.4, 0.06], [0.56, 0.26], [0.54, 0.48], [0.36, 0.66], [0, 0.72]], orb: [0.34, 0.23], crown: [0.6, 0.42, 0.14], tip: [0.5, 0.6], dripY: 0.14,
           flame: { count: 5, center: 0, spread: 0.85, falloff: 0, jitter: 0.08, lean: 0.45, curl: -0.45, swirl: 0.35 } },
  pip:   { name: 'Pip', desc: 'A round little bean with two flame tips that curl in like ears.', body: [[0, 0], [0.38, 0.06], [0.5, 0.26], [0.47, 0.47], [0.3, 0.62], [0, 0.66]], orb: [0.3, 0.24], crown: [0.52, 0.38, 0.1], tip: [0.62, 0.7], dripY: 0.12,
           flame: { count: 2, center: 0, spread: 0.95, falloff: 0, jitter: 0, lean: 0.65, curl: -0.75, flicker: 0.8 } },
};
export const SPIRIT_STYLE_IDS = Object.keys(SPIRIT_STYLES);
const TIP_R = [0, 0.36, 0.42, 0.36, 0.25, 0.12, 0], DRIP_R = [0.5, 0.3, 0.2, 0.24, 0.27, 0.18, 0];
const RINGS = TIP_R.length, SIDES = 5, TV = RINGS * SIDES;
function seeded(seed) { let s = Math.floor(Math.abs(seed) * 7919 + 13) % 233280 || 1; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function bodyRadiusAt(st, y) { const b = st.body; for (let i = 1; i < b.length; i++) if (b[i][1] >= y) { const [r0, y0] = b[i - 1], [r1, y1] = b[i]; return r0 + (r1 - r0) * (y - y0) / Math.max(1e-4, y1 - y0); } return 0; }
// lay out the tongues for a style + params (pure data: positions, sizes, phases)
export function flameTips(st, p) {
  const r = seeded(p.seed), out = [], [cy, cr, sink] = st.crown, [TH, TW] = st.tip;
  const ring = p.pattern ? 0 : Math.max(0, Math.round(p.count) - (p.center ? 1 : 0)), a0 = r() * Math.PI * 2;
  // ember patterns: tips laid out in crown units (see emberLayout), each with its own lean, curl and wave phase
  if (p.pattern) for (const n of emberLayout(p)) {
    const d = Math.min(1.2, Math.hypot(n.x, n.z)), k = n.h;
    out.push({ x: n.x * cr, y: cy + 0.02 - d * d * sink, z: n.z * cr, a: n.a, h: TH * p.size * p.height * k, w: TW * p.size * (n.w ?? 0.6 + 0.4 * Math.min(1, k)),
      lf: 1, ph: r() * 6.28, up: 1, ln: n.lean, cu: n.curl, wv: n.wv });
  }
  else if (p.center) out.push({ x: 0, y: cy + 0.02, z: 0, a: a0, h: TH * p.size * p.height * 1.1, w: TW * p.size, lf: 0.2, ph: r() * 6.28, up: 1 });
  for (let i = 0; i < ring; i++) {
    const a = a0 + (i / ring) * Math.PI * 2 + (r() - 0.5) * p.jitter * 0.9;
    const k = (1 - p.falloff * (p.center ? 1 : 0.35)) * (1 - p.jitter * 0.45 * r());
    const rad = cr * p.spread * (1 - p.jitter * 0.25 * r()), y = cy - (rad / Math.max(0.01, cr)) ** 2 * sink;
    out.push({ x: Math.cos(a) * rad, y, z: Math.sin(a) * rad, a, h: TH * p.size * p.height * k, w: TW * p.size * (0.6 + 0.4 * k), lf: 1, ph: r() * 6.28, up: 1 });
  }
  const nd = Math.round(p.drips);
  for (let i = 0; i < nd; i++) {
    const a = a0 + 0.4 + (i / nd) * Math.PI * 2 + (r() - 0.5) * 0.5, rad = bodyRadiusAt(st, st.dripY) * 0.9;
    out.push({ x: Math.cos(a) * rad, y: st.dripY + 0.04, z: Math.sin(a) * rad, a, h: 0.16 + r() * 0.18, w: 0.2 + r() * 0.1, lf: 1, ph: r() * 6.28, up: -1 });
  }
  return out;
}
// write every tongue's vertices for time t; wild (0..1) makes them thrash (feral)
function writeTongues(pos, tips, p, t, wild) {
  const A = pos.array, T = t * p.speed * (1 + wild * 1.6), fl = p.flicker * (1 + wild * 1.8), sw = p.swirl * T;
  let o = 0;
  for (const tp of tips) {
    const a = tp.a + sw, ca = Math.cos(a), sa = Math.sin(a), cs = Math.cos(sw), ss = Math.sin(sw);
    const bx = tp.x * cs - tp.z * ss, bz = tp.x * ss + tp.z * cs, ph = tp.ph;
    let H, lean, curl, side, R;
    if (tp.up > 0) {
      H = tp.h * (1 + 0.1 * fl * Math.sin(T * 6.3 + ph) + 0.05 * fl * Math.sin(T * 11.7 + ph * 1.7));
      lean = (tp.ln ?? p.lean * tp.lf) + 0.07 * fl * Math.sin(T * 2.1 + ph); curl = (tp.cu ?? p.curl * (tp.lf > 0.5 ? 1 : 0.6)) + 0.12 * fl * Math.sin(T * 1.6 + ph * 0.7);
      side = 0.12 * fl * Math.sin(T * 2.7 + ph * 1.3); R = TIP_R;
      // wave pattern: a swell rolls around the ring; crackle: sharp random pops and twitches
      if (tp.wv !== undefined) { const s = Math.sin(t * 2.4 - tp.wv); H *= 1 + 0.42 * s; lean += 0.12 * s; }
      if (p.crackle) { const c = p.crackle; H *= 1 + c * 0.55 * Math.max(0, Math.sin(T * 5.3 + ph * 3.1)) ** 14; side += c * 0.16 * Math.sin(T * 23 + ph * 5); }
    } else {
      H = -tp.h * (1 + 0.3 * Math.sin(T * 0.9 + ph)); lean = 0.06; curl = 0; side = 0.03 * Math.sin(T * 1.3 + ph); R = DRIP_R;
    }
    for (let k = 0; k < RINGS; k++) {
      const v = k / (RINGS - 1), y = tp.y + v * H, ah = Math.abs(H);
      const out = (lean * v + curl * v * v * v) * ah, sd = side * v * v * ah;
      const cx = bx + ca * out - sa * sd, cz = bz + sa * out + ca * sd;
      const rr = R[k] * tp.w * (k ? 1 - 0.07 * fl * Math.sin(T * 9 + ph + k) : 1);
      // tilt each ring square to the bending spine so leaning tips stay round instead of shearing flat
      const phi = Math.atan2((lean + 3 * curl * v * v) * ah, ah), cp = Math.cos(phi), sp = Math.sin(phi) * Math.sign(H);
      for (let j = 0; j < SIDES; j++) {
        const th = (j / SIDES) * Math.PI * 2, u = Math.cos(th) * rr, w = Math.sin(th) * rr;
        A[o++] = cx + ca * u * cp - sa * w; A[o++] = y - u * sp; A[o++] = cz + sa * u * cp + ca * w;
      }
    }
  }
  pos.needsUpdate = true;
}
function tongueGeos(n) {
  const pos = new THREE.BufferAttribute(new Float32Array(n * TV * 3), 3); pos.setUsage(THREE.DynamicDrawUsage);
  const tri = [], seg = [];
  for (let i = 0; i < n; i++) {
    const b = i * TV;
    for (let k = 0; k < RINGS - 1; k++) for (let j = 0; j < SIDES; j++) {
      const j2 = (j + 1) % SIDES, p00 = b + k * SIDES + j, p01 = b + k * SIDES + j2, p10 = p00 + SIDES, p11 = p01 + SIDES;
      tri.push(p00, p10, p11, p00, p11, p01);
      seg.push(p00, p10); if (k > 0) seg.push(p00, p01);
    }
  }
  const fg = new THREE.BufferGeometry(), lg = new THREE.BufferGeometry();
  fg.setAttribute('position', pos); fg.setIndex(tri); lg.setAttribute('position', pos); lg.setIndex(seg);
  const bs = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); fg.boundingSphere = bs; lg.boundingSphere = bs;
  return { pos, fg, lg };
}
const bodyCache = {};
function spiritBody(id) {
  if (!bodyCache[id]) { const geo = new THREE.LatheGeometry(SPIRIT_STYLES[id].body.map(p => new THREE.Vector2(p[0], p[1])), 6); bodyCache[id] = { geo, edges: new THREE.EdgesGeometry(geo, 1) }; }
  return bodyCache[id];
}
const orbGeo = new THREE.IcosahedronGeometry(0.3, 1); // the mind eye
export const iconEdges = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.3, 0));
// makeSpiritMesh(color, scale, { style, flame: {...overrides} }); call m.tick(t, wild) each frame to animate the flames
export function makeSpiritMesh(color, scale = 1, opts = {}) {
  const style = SPIRIT_STYLES[opts.style] ? opts.style : 'drop', st = SPIRIT_STYLES[style];
  const params = { ...FLAME_DEFAULTS, ...st.flame, ...(opts.flame || {}) };
  const g = new THREE.Group(), flame = new THREE.Group();
  const fillMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const lineMat = new THREE.LineBasicMaterial({ color, transparent: true });
  const bd = spiritBody(style);
  const fill = new THREE.Mesh(bd.geo, fillMat), lines = new THREE.LineSegments(bd.edges, lineMat);
  const crownFill = new THREE.Mesh(new THREE.BufferGeometry(), fillMat), crownLines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat);
  flame.add(fill, lines, crownFill, crownLines); g.add(flame);
  const orb = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); orb.position.y = st.orb[0]; orb.scale.setScalar(st.orb[1] / 0.3); g.add(orb);
  const h = halo(color, 3.4, 0.42); h.position.y = 0.7; g.add(h);
  g.scale.setScalar(scale);
  let tips = [], pos = null, lastT = 0;
  const m = { g, flame, fill, lines, orb, h, style, params, crownFill, crownLines,
    sockets: { top: new THREE.Vector3(0, st.crown[0] + st.tip[0], 0), orb: orb.position.clone(), base: new THREE.Vector3(0, 0, 0), side: new THREE.Vector3(st.body.reduce((a, b) => Math.max(a, b[0]), 0), st.orb[0], 0) },
    setFlame(p = {}) {
      Object.assign(params, p); tips = flameTips(st, params);
      crownFill.geometry.dispose(); crownLines.geometry.dispose();
      const tg = tongueGeos(tips.length); pos = tg.pos; crownFill.geometry = tg.fg; crownLines.geometry = tg.lg;
      writeTongues(pos, tips, params, lastT, 0); return m;
    },
    tick(t, wild = 0) { lastT = t; if (pos) writeTongues(pos, tips, params, t, wild); },
    tipCount: () => tips.length,
    tipList: () => tips,
  };
  m.setFlame();
  return m;
}
// ---------------------------------------------------------------- player spirit embers
// The family's own spirits. An ember is a spirit body (any SPIRIT_STYLES shape) wearing a patterned crown of flame
// tips, walking on a wireframe rig, at any size and colour, crackling as wildly as you like. Everything is plain
// numbers in one settings object (EMBER_DEFAULTS), so an ember can be saved, shared and later dressed with accessories.
export const EMBER_PATTERNS = {
  symmetrical: { name: 'Symmetrical', desc: 'A mirrored fan of tips, tallest in the middle, like a classic candle flame.' },
  asymmetrical: { name: 'Asymmetrical', desc: 'Uneven tips swept off to one side, the tallest one off-centre.' },
  wave: { name: 'Wave', desc: 'A ring of tips with a swell rolling round and round it.' },
  crown: { name: 'Crown', desc: 'An even ring of tips leaning out and curling back in.' },
  bunched: { name: 'Bunched', desc: 'Tips packed tight in the middle, like one bushy flame.' },
  custom: { name: 'Custom', desc: 'Your own tips, placed and shaped one by one in the tip editor.' },
};
export const EMBER_MOVES = {
  legs2: { name: '2 legs', desc: 'Two stubby wire legs.' },
  legs4: { name: '4 legs', desc: 'Four bent critter legs that trot in diagonal pairs.' },
  slither: { name: 'Slither', desc: 'A ringed wire tail that waves along the ground.' },
  hover: { name: 'Hover', desc: 'Floats over rings of light that pulse down to the ground.' },
};
export const EMBER_DEFAULTS = { body: 'pip', pattern: 'symmetrical', count: 3, height: 1, seed: 7, custom: [], move: 'legs2', size: 1, color: 0x9ff5e6, crackle: 0.3 };
// [min, max, step, label] for UI sliders; a custom tip is { x, z (crown units, 1 = crown rim), h, w, lean, curl, turn (radians off outward) }
export const EMBER_RANGES = { count: [1, 9, 1, 'Tips'], height: [0.5, 1.8, 0.05, 'Height'], size: [0.6, 1.6, 0.05, 'Size'], crackle: [0, 1, 0.05, 'Crackle'] };
export const EMBER_TIP_RANGES = { h: [0.2, 1.6, 0.05, 'Height'], w: [0.4, 1.4, 0.05, 'Width'], lean: [-0.6, 1.2, 0.05, 'Lean'], curl: [-1.5, 1.5, 0.05, 'Curl'], turn: [-3.14, 3.14, 0.05, 'Turn'] };
export const EMBER_PRESETS = {
  sprout:  { name: 'Sprout', desc: 'The starter ember: a round bean on two stubby legs with a mirrored three-tip flame.', body: 'pip', pattern: 'symmetrical', count: 3, height: 1, move: 'legs2', size: 1, color: 0x9ff5e6, crackle: 0.25 },
  foxfire: { name: 'Foxfire', desc: 'Trots on four legs with a lopsided flame streaming back like a tail.', body: 'drop', pattern: 'asymmetrical', count: 5, height: 1.15, seed: 12, move: 'legs4', size: 1.05, color: 0xff8a3d, crackle: 0.5 },
  ripple:  { name: 'Ripple', desc: 'Slithers on a ringed wire tail while a wave rolls round its crown.', body: 'mochi', pattern: 'wave', count: 7, height: 0.9, move: 'slither', size: 1, color: 0x5cc8ff, crackle: 0.15 },
  halo:    { name: 'Halo', desc: 'Hovers on rings of light under an even crown of curling tips.', body: 'crown', pattern: 'crown', count: 6, height: 0.85, move: 'hover', size: 0.95, color: 0xc49bff, crackle: 0.15 },
  bonfire: { name: 'Bonfire', desc: 'A big bunched flame on sturdy legs that crackles and spits sparks.', body: 'bell', pattern: 'bunched', count: 7, height: 1.35, move: 'legs2', size: 1.3, color: 0xffc070, crackle: 0.9 },
  mote:    { name: 'Mote', desc: 'A tiny hovering wisp with one tall tip.', body: 'wisp', pattern: 'symmetrical', count: 1, height: 1.1, move: 'hover', size: 0.7, color: 0x8be36b, crackle: 0.4 },
};
export const EMBER_PRESET_IDS = Object.keys(EMBER_PRESETS);
const outward = (x, z) => Math.hypot(x, z) < 0.06 ? Math.PI / 2 : Math.atan2(z, x);
// tips for a pattern in crown units: { x, z, h, w?, lean, curl, a (lean direction), wv? (wave phase) }
export function emberLayout(p) {
  const n = Math.max(1, Math.round(p.count)), r = seeded(p.seed || 1), out = [];
  if (p.pattern === 'custom') {
    for (const c of p.custom || []) out.push({ x: c.x, z: c.z, h: c.h ?? 0.8, w: c.w, lean: c.lean ?? 0.3, curl: c.curl ?? -0.2, a: outward(c.x, c.z) + (c.turn || 0) });
  } else if (p.pattern === 'symmetrical') {
    for (let i = 0; i < n; i++) { const s = n === 1 ? 0 : i / (n - 1) * 2 - 1, as = Math.abs(s);
      out.push({ x: s * 0.9, z: -0.15 * as * as, h: 1 - 0.5 * as ** 1.3, lean: 0.06 + 0.5 * as, curl: -0.4 * as, a: as < 0.01 ? Math.PI / 2 : s > 0 ? -0.15 : Math.PI + 0.15 }); }
  } else if (p.pattern === 'asymmetrical') {
    const sweep = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.9 - 0.5, big = Math.floor(r() * n);
    for (let i = 0; i < n; i++) { const ang = i * 2.39996 + r() * 0.7, d = n === 1 ? 0.25 : 0.85 * Math.sqrt((i + 0.5) / n);
      out.push({ x: Math.cos(ang) * d - Math.cos(sweep) * 0.2, z: Math.sin(ang) * d - Math.sin(sweep) * 0.2, h: i === big ? 1.15 : 0.4 + 0.45 * r(), w: 0.6 + 0.5 * r(),
        lean: 0.3 + 0.35 * r(), curl: (r() - 0.35) * 0.8, a: sweep + (r() - 0.5) * 0.8 }); }
  } else if (p.pattern === 'wave') {
    for (let i = 0; i < n; i++) { const ang = i / n * Math.PI * 2 + Math.PI / 2, d = n === 1 ? 0 : 0.8;
      out.push({ x: Math.cos(ang) * d, z: Math.sin(ang) * d, h: 0.8, lean: 0.3, curl: -0.15, a: n === 1 ? Math.PI / 2 : ang, wv: i / n * Math.PI * 2 }); }
  } else if (p.pattern === 'crown') {
    for (let i = 0; i < n; i++) { const ang = i / n * Math.PI * 2 + Math.PI / 2, d = n === 1 ? 0 : 0.95;
      out.push({ x: Math.cos(ang) * d, z: Math.sin(ang) * d, h: 0.72, lean: n === 1 ? 0 : 0.55, curl: n === 1 ? 0 : -0.75, a: ang }); }
  } else { // bunched
    for (let i = 0; i < n; i++) { const ang = i * 2.39996 + r() * 0.3, f = n === 1 ? 0 : Math.sqrt(i / (n - 1)), d = 0.34 * f;
      out.push({ x: Math.cos(ang) * d, z: Math.sin(ang) * d, h: 1.05 - 0.4 * f + (r() - 0.5) * 0.15, w: 0.85, lean: 0.1 + 0.22 * f, curl: -0.25 - 0.3 * r(), a: d < 0.05 ? r() * 6.28 : ang }); }
  }
  return out;
}
// a pattern's tips as editable custom tips (to start the tip editor from a pattern)
export function emberCustomFrom(p) {
  return emberLayout(p).map(t => { const o = outward(t.x, t.z); let turn = ((t.a - o) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const k = v => Math.round(v * 100) / 100; return { x: k(t.x), z: k(t.z), h: k(t.h), w: k(t.w ?? 0.6 + 0.4 * Math.min(1, t.h)), lean: k(t.lean), curl: k(t.curl), turn: k(turn) }; });
}
const emberFlame = o => ({ pattern: o.pattern, count: o.count, height: o.height, seed: o.seed, custom: o.custom, size: 1, drips: 0,
  crackle: o.crackle, flicker: 0.7 + 1.5 * o.crackle, speed: 0.8 + 0.9 * o.crackle });
const RING5 = 5, SPARKS = 48;
// makeEmber(opts): opts override EMBER_DEFAULTS. Call e.tick(t, dt, moving 0..1) each frame. e.set({...}) changes
// tips, colour, size and crackle live and returns false when body or move changed (build a new ember then).
export function makeEmber(opts = {}) {
  const o = { ...EMBER_DEFAULTS, ...opts }, st = SPIRIT_STYLES[o.body] || SPIRIT_STYLES.pip;
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const sp = makeSpiritMesh(o.color, 1, { style: o.body, flame: emberFlame(o) }); rig.add(sp.g);
  const bodyR = st.body.reduce((a, b) => Math.max(a, b[0]), 0), bw = bodyR / 0.5, col = new THREE.Color(o.color);
  const lineMats = [], fillMats = [];
  const goo = (geo) => { const w = wire(geo, o.color, o.color, { fo: 0.16, add: true }); lineMats.push(w.userData.lines.material); fillMats.push(w.userData.fill.material); return w; };
  const gooLimb = (r0, r1, sides = 4) => { const geo = new THREE.CylinderGeometry(r1, r0, 1, sides, 1); geo.translate(0, 0.5, 0); return goo(geo); };
  let lift = 0.4; const legs = [], parts = {};
  if (o.move === 'legs2' || o.move === 'legs4') {
    const four = o.move === 'legs4'; lift = four ? 0.3 : 0.38;
    const sides = four ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0]];
    for (const [sx, sz] of sides) {
      const th = four ? gooLimb(0.05, 0.04) : gooLimb(0.08, 0.065), sh = four ? gooLimb(0.04, 0.025) : gooLimb(0.065, 0.05);
      root.add(th, sh); legs.push({ sx, sz, th, sh });   // no foot blobs (Moss 2026-12-15)
    }
  } else if (o.move === 'slither') {
    lift = 0.14; const K = 8, pos = new THREE.BufferAttribute(new Float32Array(K * RING5 * 3), 3); pos.setUsage(THREE.DynamicDrawUsage);
    const seg = [], tri = [];
    for (let k = 0; k < K; k++) for (let j = 0; j < RING5; j++) { const a = k * RING5 + j, b = k * RING5 + (j + 1) % RING5; seg.push(a, b); if (k < K - 1) { seg.push(a, a + RING5); tri.push(a, a + RING5, b + RING5, a, b + RING5, b); } }
    const lg = new THREE.BufferGeometry(), fg = new THREE.BufferGeometry(); lg.setAttribute('position', pos); lg.setIndex(seg); fg.setAttribute('position', pos); fg.setIndex(tri);
    const bs = new THREE.Sphere(new THREE.Vector3(0, 0, -0.8), 2); lg.boundingSphere = fg.boundingSphere = bs;
    const lm = new THREE.LineBasicMaterial({ color: o.color, transparent: true }), fm = new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    lineMats.push(lm); fillMats.push(fm); root.add(new THREE.Mesh(fg, fm), new THREE.LineSegments(lg, lm)); parts.tail = { pos, K };
  } else { // hover
    lift = 0.55; const rings = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.LineBasicMaterial({ color: o.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(1, 6).map(p => new THREE.Vector3(...p))), m); lineMats.push(m); root.add(l); rings.push(l); }
    const sm = new THREE.LineBasicMaterial({ color: o.color, transparent: true, opacity: 0.3 }); lineMats.push(sm);
    const shadow = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(1, 8).map(p => new THREE.Vector3(...p))), sm); shadow.position.y = 0.01; root.add(shadow);
    parts.rings = rings; parts.shadow = shadow;
  }
  sp.g.position.y = lift;
  // sparks: short additive streaks thrown off the tip ends, fading to black
  const spos = new Float32Array(SPARKS * 6), scol = new Float32Array(SPARKS * 6), sv = Array.from({ length: SPARKS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1 }));
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(spos, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(scol, 3).setUsage(THREE.DynamicDrawUsage));
  sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 3);
  const sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sp.flame.add(sparks);
  const hot = new THREE.Color();
  let spawnAcc = 0, walk = 0, phase = 0, flick = 0;
  const e = { root, rig, spirit: sp, opts: o, lift,
    sockets: { top: new THREE.Vector3(0, lift + st.crown[0] + st.tip[0] * o.height, 0), orb: new THREE.Vector3(0, lift + st.orb[0], 0), base: new THREE.Vector3(0, 0, 0), back: new THREE.Vector3(0, lift + st.orb[0], -bodyR) },
    set(patch = {}) {
      if ((patch.body && patch.body !== o.body) || (patch.move && patch.move !== o.move)) return false;
      Object.assign(o, patch);
      if (['pattern', 'count', 'height', 'seed', 'custom', 'crackle'].some(k => k in patch)) sp.setFlame(emberFlame(o));
      if ('color' in patch) { col.setHex(o.color); for (const m of [sp.lines.material, sp.fill.material, sp.h.material, ...lineMats, ...fillMats]) m.color.setHex(o.color); }
      root.scale.setScalar(o.size); return true;
    },
    tick(t, dt = 1 / 60, moving = 0) {
      walk += (moving - walk) * Math.min(1, dt * 6); phase += dt * (2 + 7 * walk); const m = walk, c = o.crackle;
      sp.tick(t, 0);
      let bob = 0;
      if (legs.length) {
        const four = legs.length === 4, hx = (four ? 0.24 : 0.17) * bw, stride = four ? 0.13 : 0.15;
        bob = m > 0.02 ? Math.abs(Math.sin(phase)) * 0.05 * m : Math.sin(t * 2) * 0.015; const ly = lift + bob;
        for (const L of legs) {
          const p = phase + (four ? (L.sx * L.sz > 0 ? 0 : Math.PI) : (L.sx > 0 ? 0 : Math.PI)), sw = Math.sin(p) * stride * m, up = Math.max(0, Math.cos(p)) * (four ? 0.08 : 0.11) * m;
          const hz = L.sz * 0.15 * bw, hip = [L.sx * hx, ly + 0.07, hz], foot = [L.sx * (hx + (four ? 0.12 : 0.03)), 0.035 + up, hz + L.sz * (four ? 0.14 : 0) + sw];
          const knee = four ? [L.sx * (hx + 0.17), ly + 0.13 + up * 0.5, hz + L.sz * 0.1 + sw * 0.5] : [L.sx * (hx + 0.02), (hip[1] + foot[1]) / 2 + 0.02, sw * 0.5 + 0.07];
          span(L.th, hip, knee); span(L.sh, knee, foot);
        }
        rig.rotation.x = 0.1 * m; rig.rotation.z = Math.sin(phase) * 0.05 * m;
      } else if (parts.tail) {
        const { pos, K } = parts.tail, A = pos.array, w = 2.2 + 4 * m; let o3 = 0;
        const P = [];
        for (let k = 0; k < K; k++) { const f = k / (K - 1), rr = (0.27 * (1 - f * 0.85) + 0.02) * bw;
          P.push([Math.sin(t * w - k * 0.85) * (0.05 + 0.16 * f) * (0.6 + m), rr * 0.9, (-0.05 - k * 0.19) * bw, rr]); }
        for (let k = 0; k < K; k++) {
          const [x, y, z, rr] = P[k], q = P[Math.min(K - 1, k + 1)], pr = P[Math.max(0, k - 1)], yaw = Math.atan2(q[0] - pr[0], q[2] - pr[2] || -1e-3);
          const rx = Math.cos(yaw), rz = -Math.sin(yaw);
          for (let j = 0; j < RING5; j++) { const th = j / RING5 * Math.PI * 2 + 0.3, u = Math.cos(th) * rr, v = Math.sin(th) * rr; A[o3++] = x + rx * u; A[o3++] = y + v; A[o3++] = z + rz * u; }
        }
        pos.needsUpdate = true; bob = Math.sin(t * w) * 0.02; rig.rotation.z = Math.sin(t * w + 0.8) * 0.06; rig.position.x = P[0][0] * 0.5;
      } else {
        bob = Math.sin(t * 1.8) * 0.08; rig.rotation.x = 0.2 * m;
        parts.rings.forEach((l, i) => { const f = (t * (0.7 + 0.5 * m) + i / 3) % 1; l.position.set(0, lift + bob - 0.02 - f * (lift - 0.08), -f * 0.25 * m); l.scale.setScalar(bodyR * 0.95 * (1 - 0.55 * f)); l.rotation.y = t * 0.6 + i; l.material.opacity = Math.sin(Math.PI * f) * 0.9; });
        parts.shadow.scale.setScalar(bodyR * (0.75 - bob * 0.8));
      }
      sp.g.position.y = lift + bob;
      // crackle: halo flicker, and sparks thrown off the tip ends
      flick += (Math.random() - 0.5) * c * 0.6; flick *= 0.85;
      sp.h.material.opacity = 0.42 * (1 + c * 0.25 + flick); sp.orb.scale.setScalar(st.orb[1] / 0.3 * (1 + flick * 0.15));
      const tips = sp.tipList().filter(tp => tp.up > 0);
      spawnAcc += dt * (c > 0.04 ? 4 + c * c * 50 : 0);
      for (const s of sv) {
        if (s.life <= 0 && spawnAcc >= 1 && tips.length) { spawnAcc -= 1; const tp = tips[Math.floor(Math.random() * tips.length)], ln = (tp.ln ?? 0.3) * tp.h * 0.7;
          s.p.set(tp.x + Math.cos(tp.a) * ln, tp.y + tp.h * 0.8, tp.z + Math.sin(tp.a) * ln); s.v.set((Math.random() - 0.5) * 0.7, 0.7 + Math.random() * 0.9, (Math.random() - 0.5) * 0.7).multiplyScalar(0.7 + c);
          s.max = s.life = 0.35 + Math.random() * 0.55; }
        if (s.life > 0) { s.life -= dt; s.v.y -= 0.6 * dt; s.v.x += (Math.random() - 0.5) * c * 9 * dt; s.v.z += (Math.random() - 0.5) * c * 9 * dt; s.p.addScaledVector(s.v, dt); }
      }
      if (spawnAcc > 1) spawnAcc = 1;
      for (let i = 0; i < SPARKS; i++) { const s = sv[i], k = Math.max(0, s.life / s.max), j = i * 6;
        hot.copy(col).lerp(WHITE, 0.5 * k).multiplyScalar(k);
        spos[j] = s.p.x; spos[j + 1] = s.p.y; spos[j + 2] = s.p.z; spos[j + 3] = s.p.x - s.v.x * 0.06; spos[j + 4] = s.p.y - s.v.y * 0.06; spos[j + 5] = s.p.z - s.v.z * 0.06;
        scol[j] = scol[j + 3] = hot.r; scol[j + 1] = scol[j + 4] = hot.g; scol[j + 2] = scol[j + 5] = hot.b; }
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
    },
  };
  root.scale.setScalar(o.size); e.tick(0, 0, 0);
  return e;
}
const WHITE = new THREE.Color(1, 1, 1);
export const projGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.35, 0));
// a lobbed drink
// a lobbed drink: its bottle, tumbling, in a glow (kind 'ember' | 'dew' | 'moss' | 'white'); with no kind, the old spark
export function makeProjectile(color, kind) {
  const m = new THREE.Group();
  if (kind) { const b = makeBottle(kind, color); b.scale.setScalar(1.5); b.position.y = -0.4; m.add(b); }
  else m.add(new THREE.LineSegments(projGeo, new THREE.LineBasicMaterial({ color })));
  m.add(halo(color, 2, 0.6)); return m;
}

// ---------------------------------------------------------------- potion bottles
// One very low-poly bottle per drink, so a glance at the rack tells them apart (Moss, 2026-12-15):
//   ember = round flask with twine and a flame stopper, dew = teardrop vial on a foot with a droplet stopper and a
//   hanging tag, moss = two-bulb gourd jug with a handle and a leaf sprout, white = plain milk bottle with a cap.
// All squat (Moss, 2026-12-16: "less tall/thin, height and width closer to similar"): each look has `squat`
// [sr, sy, st] = the body's width and height scale and the stopper/cork's height scale, applied to the profiles below.
// Each bottle is two draw calls (one line mesh, one fill mesh, both vertex-coloured) and its geometry is built once
// per kind and shared, so a full rack of 18 costs no more than the old plain cylinders. Origin is the base, +y up.
export const BOTTLE_KINDS = ['ember', 'dew', 'moss', 'white'];
const BOTTLE_LOOK = {
  //        body profile [radius, y] from the base up, sides, liquid level (0..1 of the body), cork colour
  ember: { prof: [[0, 0], [0.13, 0.01], [0.23, 0.09], [0.25, 0.19], [0.2, 0.3], [0.09, 0.37], [0.065, 0.4], [0.065, 0.5]], sides: 6, fill: 0.55, squat: [1, 0.72, 0.7] },
  dew:   { prof: [[0, 0], [0.11, 0], [0.11, 0.03], [0.05, 0.06], [0.12, 0.16], [0.16, 0.3], [0.13, 0.44], [0.07, 0.56], [0.05, 0.62], [0.05, 0.66]], sides: 5, fill: 0.62, squat: [1.35, 0.58, 0.65] },
  moss:  { prof: [[0, 0], [0.19, 0.01], [0.25, 0.1], [0.22, 0.21], [0.12, 0.26], [0.15, 0.32], [0.14, 0.4], [0.07, 0.44], [0.07, 0.5]], sides: 7, fill: 0.5, squat: [1, 0.72, 0.7] },
  white: { prof: [[0, 0], [0.17, 0], [0.18, 0.06], [0.17, 0.3], [0.11, 0.4], [0.085, 0.47], [0.09, 0.5]], sides: 6, fill: 0.78, glass: 0.08, liq: 0.26, squat: [1.15, 0.84, 0.8] },
};
const CORK = 0xd9c9a6, TWINE = 0xb08a5a;
const bottleCache = new Map();
function lathe(prof, sides) { return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), sides); }
// bake a part into flat [x,y,z] + [r,g,b] arrays: its faces into F, its edges into L
function bakePart(F, L, geo, lineCol, fillCol, xf, edges = true) {
  if (xf) geo.applyMatrix4(xf);
  if (fillCol !== null) {
    const ng = geo.index ? geo.toNonIndexed() : geo, p = ng.attributes.position.array, c = new THREE.Color(fillCol);
    for (let i = 0; i < p.length; i += 3) { F.p.push(p[i], p[i + 1], p[i + 2]); F.c.push(c.r, c.g, c.b); }
  }
  if (edges) addLines(L, new THREE.EdgesGeometry(geo, 1).attributes.position.array, lineCol);
}
function addLines(L, p, col) { const c = new THREE.Color(col); for (let i = 0; i < p.length; i += 3) { L.p.push(p[i], p[i + 1], p[i + 2]); L.c.push(c.r, c.g, c.b); } }
function ring(L, r, y, n, col, rot = 0) { const a = []; for (let i = 0; i < n; i++) { const t0 = rot + i / n * Math.PI * 2, t1 = rot + (i + 1) / n * Math.PI * 2; a.push(Math.cos(t0) * r, y, Math.sin(t0) * r, Math.cos(t1) * r, y, Math.sin(t1) * r); } addLines(L, a, col); }
function strip(L, pts, col) { const a = []; for (let i = 0; i < pts.length - 1; i++) a.push(...pts[i], ...pts[i + 1]); addLines(L, a, col); }
// radius of a profile at height y (for the liquid and the decorations)
function profR(prof, y) { for (let i = 1; i < prof.length; i++) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return prof[prof.length - 1][0]; }
function bottleGeos(kind, color, withTop = true) {
  const key = kind + ':' + color + (withTop ? '' : ':open'); if (bottleCache.has(key)) return bottleCache.get(key);
  const lk = BOTTLE_LOOK[kind] || BOTTLE_LOOK.white, F = { p: [], c: [] }, L = { p: [], c: [] }, TF = { p: [], c: [] }, TL = { p: [], c: [] };   // T* = the parts above the neck
  const col = new THREE.Color(color), dim = k => col.clone().multiplyScalar(k).getHex(), bright = col.clone().lerp(WHITE, 0.45).getHex();
  // paper: every part is a cut of its own colour with no edge lines (twine, handles and rings stay drawn lines)
  const bp = (F2, L2, geo, lc, fc, xf, edges = true) => PAPER.on ? bakePart(F2, L2, geo, lc, fc === null ? null : paperHex(lc, fc), xf, false) : bakePart(F2, L2, geo, lc, fc, xf, edges);
  const prof = lk.prof, top = prof[prof.length - 1][1], neckR = prof[prof.length - 1][0];
  // glass: faint fill, drink-coloured facets
  bp(F, L, lathe(prof, lk.sides), color, dim(lk.glass ?? 0.16));
  // liquid: an inset copy of the body up to the fill level, brighter fill and a bright surface ring
  const ly = top * lk.fill, lp = []; for (const [r, y] of prof) { if (y >= ly) break; lp.push([r * 0.8, y + 0.012]); }
  const lr = profR(prof, ly) * 0.8; lp.push([lr, ly], [0, ly]);
  if (!PAPER.on) bp(F, L, lathe(lp, lk.sides), color, dim(lk.liq ?? 0.5), null, false);   // (paper glass is solid: the drink is the bottle's colour)
  ring(L, lr, ly, lk.sides, bright, Math.PI / lk.sides);
  // cork
  const cork = new THREE.CylinderGeometry(neckR * 1.15, neckR * 1.0, 0.07, lk.sides, 1); cork.translate(0, top + 0.03, 0);
  bp(TF, TL, cork, CORK, 0x2a2318);
  const m = new THREE.Matrix4();
  if (kind === 'ember') {
    // twine twice round the neck, a little bow, and a leaning flame for a stopper
    ring(L, profR(prof, 0.385) + 0.012, 0.385, 6, TWINE); ring(L, profR(prof, 0.36) + 0.015, 0.36, 6, TWINE, 0.4);
    strip(L, [[0.08, 0.37, 0], [0.13, 0.3, 0.03], [0.11, 0.26, 0.05]], TWINE);
    const fl = lathe([[0, 0], [0.06, 0.035], [0.065, 0.08], [0.035, 0.15], [0, 0.24]], 4), p = fl.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 1.6); p.setZ(i, p.getZ(i) + Math.sin(y * 18) * 0.012); }
    bp(TF, TL, fl, bright, dim(0.45), m.makeTranslation(0, top + 0.06, 0));
    const fl2 = lathe([[0, 0], [0.03, 0.03], [0.02, 0.07], [0, 0.11]], 4); fl2.rotateZ(0.5);
    bp(TF, TL, fl2, color, dim(0.35), m.makeTranslation(-0.04, top + 0.07, 0.02));
  } else if (kind === 'dew') {
    // droplet stopper pointing up, and a paper tag hanging on a thread
    bp(TF, TL, lathe([[0, 0], [0.05, 0.025], [0.065, 0.06], [0.045, 0.11], [0, 0.2]], 5), bright, dim(0.4), m.makeTranslation(0, top + 0.06, 0));
    const ty = 0.5, tx = profR(prof, ty) + 0.01;
    strip(L, [[0.05, 0.6, 0.02], [tx + 0.02, ty, 0.05], [tx + 0.03, 0.4, 0.06]], CORK);
    const tag = new THREE.BoxGeometry(0.012, 0.1, 0.07); tag.rotateZ(0.15);
    bp(F, L, tag, CORK, 0x1a1610, m.makeTranslation(tx + 0.035, 0.35, 0.06));
  } else if (kind === 'moss') {
    // a loop handle from the neck to the belly, a sprout of two leaves from the cork, a band round the waist
    strip(L, [[0.08, 0.42, 0], [0.2, 0.43, 0], [0.27, 0.36, 0], [0.27, 0.27, 0], [0.22, 0.2, 0]], color);
    strip(L, [[0.08, 0.4, 0.02], [0.18, 0.41, 0.02], [0.24, 0.35, 0.02], [0.24, 0.28, 0.02], [0.2, 0.22, 0.02]], color);
    ring(L, profR(prof, 0.26) + 0.012, 0.26, 7, TWINE);
    strip(TL, [[0, top + 0.06, 0], [0.01, top + 0.14, 0], [-0.01, top + 0.2, 0]], bright);
    for (const [a, y, s] of [[0.7, 0.13, 1], [-0.9, 0.18, 0.8]]) {
      const leaf = new THREE.OctahedronGeometry(1, 0); leaf.scale(0.11 * s, 0.012, 0.045 * s); leaf.translate(0.1 * s, 0, 0); leaf.rotateZ(0.5); leaf.rotateY(a);
      bp(TF, TL, leaf, bright, dim(0.45), m.makeTranslation(0, top + y, 0));
    }
  } else {
    // milk bottle: a flat paper cap and a label band
    const cap = new THREE.CylinderGeometry(neckR * 1.35, neckR * 1.35, 0.02, lk.sides); cap.translate(0, top + 0.075, 0);
    bp(TF, TL, cap, CORK, 0x2a2318);
    ring(L, profR(prof, 0.12) + 0.008, 0.12, lk.sides, bright, Math.PI / lk.sides); ring(L, profR(prof, 0.22) + 0.008, 0.22, lk.sides, bright, Math.PI / lk.sides);
  }
  // squash: the body (and what hangs on it) by [sr, sy, sr]; the top parts sit on the lower neck, as wide as it, sy -> st
  const [sr, sy, st] = lk.squat || [1, 1, 1], sq = (A, y0, ky, top0) => { for (let i = 0; i < A.length; i += 3) { A[i] *= sr; A[i + 1] = top0 + (A[i + 1] - y0) * ky; A[i + 2] *= sr; } };
  for (const A of [F.p, L.p]) sq(A, 0, sy, 0);
  for (const A of [TF.p, TL.p]) sq(A, top, st, top * sy);
  if (withTop) { F.p.push(...TF.p); F.c.push(...TF.c); L.p.push(...TL.p); L.c.push(...TL.c); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(F.p, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(F.c, 3));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3));
  const fm = PAPER.on ? paperMat({ vertexColors: true, glow: 0.3 }) : new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const lm = new THREE.LineBasicMaterial({ vertexColors: true });
  const out = { fg, lg, fm, lm, height: withTop ? top * sy + 0.3 * st : top * sy, neck: neckR * sr }; bottleCache.set(key, out); return out;
}
// a bottle of drink `kind` ('ember' | 'dew' | 'moss' | 'white'), tinted `color` (defaults to the drink's own).
// open: no cork or stopper, the neck left open (the logo's white potion, art/logo.js, has its spirit popping out of it)
export function makeBottle(kind = 'ember', color, { open = false } = {}) {
  const c = color ?? (DRINKS.find(d => d.id === kind) || WHITE_DRINK).color, G = bottleGeos(kind, c, !open), g = new THREE.Group();
  const f = new THREE.Mesh(G.fg, G.fm), l = new THREE.LineSegments(G.lg, G.lm); g.add(f, l);
  g.userData.fill = f; g.userData.lines = l; g.userData.kind = kind; g.userData.height = G.height; g.userData.neck = G.neck; return g;
}
// ---------------------------------------------------------------- bots and the deck inside the beetle
export function makeBot(color) {
  const g = new THREE.Group();
  g.add(polyline([[-0.22, 0, 0], [-0.18, 0.35, 0]], color), polyline([[0.22, 0, 0], [0.18, 0.35, 0]], color));
  [0.48, 0.72].forEach((y, i) => { const seg = wire(new THREE.BoxGeometry(0.55 - i * 0.1, 0.22, 0.36), color, 0x05070a); seg.position.y = y; g.add(seg); });
  const head = wire(new THREE.BoxGeometry(0.95, 0.7, 0.75), color, 0x05070a); head.position.y = 1.25; g.add(head);
  for (const ex of [-0.2, 0.2]) { const eye = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshBasicMaterial({ color })); eye.position.set(ex, 1.28, 0.38); g.add(eye); }
  g.add(polyline([[-0.3, 0.75, 0], [-0.55, 0.6, 0.2], [-0.45, 0.42, 0.4]], color), polyline([[0.3, 0.75, 0], [0.55, 0.6, 0.2], [0.45, 0.42, 0.4]], color));
  g.add(polyline([[0, 1.6, 0], [0.1, 2.0, 0]], color));
  const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color })); tip.position.set(0.1, 2.05, 0); g.add(tip);
  g.scale.setScalar(1.25);
  return g;
}
export function makeDeck(stations = DECK_STATIONS, rackMax = 6) {
  const deckRoot = new THREE.Group(), padRings = {}, bots = {}, bottles = []; let avatar, cauldronGlow;
  const rx = 6, rz = 9, pts = [], top = [];
  for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; pts.push([Math.sin(t) * rx, 0, Math.cos(t) * rz]); top.push([Math.sin(t) * rx, 1.5, Math.cos(t) * rz]); }
  deckRoot.add(polyline(pts, 0xd9c9a6, { loop: true }), polyline(top, 0x6f6656, { loop: true }));
  for (let i = 0; i < 64; i += 4) deckRoot.add(polyline([pts[i], top[i]], 0x4a4438));
  const shape = new THREE.Shape(); shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), new THREE.MeshBasicMaterial({ color: 0x07080b })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; deckRoot.add(floor);
  for (let x = -4.8; x <= 4.8; x += 1.2) { const zz = rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) - 0.2; deckRoot.add(polyline([[x, 0, -zz], [x, 0, zz]], 0x1b2026)); }
  // front viewport: one wide window in the bow
  const vp = []; for (let i = 0; i <= 12; i++) { const t = (i / 12 - 0.5) * 0.9; vp.push([Math.sin(t) * 6, 0.9, Math.cos(t) * 9 - 0.25]); }
  const vpTop = vp.map(([x, y, z]) => [x * 0.98, 1.4, z]);
  deckRoot.add(polyline(vp, 0x9ff5e6), polyline(vpTop, 0x9ff5e6), polyline([vp[0], vpTop[0]], 0x9ff5e6), polyline([vp[12], vpTop[12]], 0x9ff5e6));
  const vh = halo(0x9ff5e6, 4, 0.25); vh.position.set(0, 1.15, 8.6); deckRoot.add(vh);
  // steer console
  const con = wire(new THREE.BoxGeometry(2.2, 1.0, 0.7), 0x7fe0d0, 0x05080a); con.position.set(0, 0.5, 7.7); deckRoot.add(con);
  for (const s of [-0.5, 0.5]) deckRoot.add(polyline([[s, 1.0, 7.6], [s * 1.2, 1.9, 7.3]], 0x7fe0d0));
  // launcher column
  const col = wire(new THREE.CylinderGeometry(0.55, 0.7, 3.2, 7, 2), 0xff6f91, 0x0a0508); col.position.set(0, 1.6, 2.6); deckRoot.add(col);
  for (let y = 0.4; y < 3; y += 0.5) deckRoot.add(polyline([[-0.4, y, 1.85], [0.4, y, 1.85]], 0x7a4050));
  // counter + window on the right wall (-x)
  const ctr = wire(new THREE.BoxGeometry(0.9, 1.0, 3.2), 0xffc070, 0x0a0805); ctr.position.set(-5.2, 0.5, -0.6); deckRoot.add(ctr);
  const win = wire(new THREE.PlaneGeometry(2.6, 0.9), 0xffc070, 0xffa040, { fo: 0.4, add: true }); win.position.set(-5.75, 1.6, -0.6); win.rotation.y = Math.PI / 2; deckRoot.add(win);
  // cauldron
  const cg = new THREE.SphereGeometry(1.0, 9, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const caul = wire(cg, 0xc49bff, 0x07050a); caul.position.set(4.3, 1.0, -4.6); deckRoot.add(caul);
  const rim = polyline(circlePts(1.0, 18), 0xc49bff, { loop: true }); rim.position.set(4.3, 1.0, -4.6); deckRoot.add(rim);
  cauldronGlow = halo(0xc49bff, 3.4, 0.45); cauldronGlow.position.set(4.3, 1.2, -4.6); deckRoot.add(cauldronGlow);
  // rack shelf with bottles
  const shelf = polyline([[5.1, 1.3, -1.9], [5.1, 1.3, 1.0]], 0x6f6656); deckRoot.add(shelf);
  // each slot holds one bottle of every drink; setBottle(slot, drinkIndex) shows the right one (-1 = empty)
  for (let i = 0; i < rackMax; i++) {
    const b = new THREE.Group(); b.position.set(5.1, 1.3, -1.7 + i * 0.5); b.visible = false;
    b.userData.kinds = DRINKS.map(d => { const k = makeBottle(d.id); k.scale.setScalar(0.85); k.rotation.y = i * 1.3; k.visible = false; b.add(k); return k; });
    deckRoot.add(b); bottles.push(b);
  }
  // bot bay
  for (const [x, z] of [[-1.6, -7.4], [-4.0, -5.4], [0.8, -8.0]]) { const arch = polyline([[x - 0.7, 0, z], [x - 0.7, 2.6, z], [x + 0.7, 2.6, z], [x + 0.7, 0, z]], 0x9fb4ff, { o: 0.6 }); deckRoot.add(arch); }
  // pads + labels
  for (const st of stations) {
    const ring = polyline(circlePts(1.25, 32, 0.02), st.color, { loop: true }); ring.position.set(st.x, 0, st.z); deckRoot.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(st.x, 0.01, st.z); deckRoot.add(disc);
    const lb = label(st.name, st.color); lb.position.set(st.x, 2.9, st.z); deckRoot.add(lb);
    padRings[st.id] = { ring, disc };
  }
  // the player's spirit
  const a = makeSpiritMesh(0x9ff5e6, 0.62, { style: 'pip' }); avatar = a.g; avatar.userData.m = a;
  avatar.add(polyline([[-0.15, 0, 0], [-0.2, -0.4, 0]], 0x9ff5e6), polyline([[0.15, 0, 0], [0.2, -0.4, 0]], 0x9ff5e6));
  avatar.position.set(0, 0.4, -2); deckRoot.add(avatar);
  bots.nav = makeBot(0x7fe0d0); bots.nav.position.set(-1.6, 0, -7.4); deckRoot.add(bots.nav);
  bots.serv = makeBot(0xffc070); bots.serv.position.set(-4.0, 0, -5.4); deckRoot.add(bots.serv);
  bots.brew = makeBot(0xc49bff); bots.brew.position.set(0.8, 0, -8.0); deckRoot.add(bots.brew);
  return { root: deckRoot, padRings, bots, bottles, avatar, cauldronGlow, setBottle };
}
export function setBottle(slot, i) { slot.visible = i >= 0; slot.userData.kinds.forEach((k, j) => { k.visible = j === i; }); }
