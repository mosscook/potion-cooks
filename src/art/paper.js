// The Papercut look (Moss 2026-12-17, picked in the style lab): everything is a cut of coloured paper. Flat inks,
// one hard shadow tone, no wire lines, a night-blue haze where the old look faded to black.
// The shared drawing helpers (wire() in assets.js, makeBatch() in batch.js, the floor, the grass, ink spirits) ask
// PAPER.on and draw paper instead of wireframe, so every model changes look without its builder changing.
// The old wireframe look stays one URL switch away while the overhaul is under way:  ?look=ink
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

// shared clock and haze distances for every shader (the game sets them each frame; see assets.js)
export const U = { time: { value: 0 }, fogNear: { value: 38 }, fogFar: { value: 125 }, viewH: { value: 480 }, day: { value: 0 } };   // day: 0 night .. 1 full daylight (setDaylight)   // viewH: pixel height of the picture being drawn (set for every scene, see halos.js)

// A page can also opt out as a whole with <html data-look="ink"> (the landing diorama keeps its own looks for now);
// ?look=paper or ?look=ink in the URL wins over that.
const search = typeof location === 'undefined' ? '' : location.search, pageLook = typeof document === 'undefined' ? '' : document.documentElement.dataset.look;
export const PAPER = {
  on: /[?&]look=paper\b/.test(search) || (!/[?&]look=ink\b/.test(search) && pageLook !== 'ink'),
  fog: 0x1b2a55,            // the night sky and the haze things fade into
  sun: new THREE.Vector3(0.5, 0.75, 0.42).normalize(),
  shade: new THREE.Color(0x6c76bc),   // the one shadow tone: surface colour times this
  dark: 0x2c315e,           // what a "dark skin" (a fill that only hid what was behind it) becomes
};
export const HAZE = new THREE.Color(PAPER.on ? PAPER.fog : 0x000000);
const PU = { uSun: { value: PAPER.sun }, uShade: { value: new THREE.Vector3(PAPER.shade.r, PAPER.shade.g, PAPER.shade.b) }, uHaze: { value: new THREE.Vector3(HAZE.r, HAZE.g, HAZE.b) } };

// GLSL shared by every paper shader: flat shading from the surface's own slope (no normals needed, so any geometry
// works and every facet is one flat tone), then the haze in three flat steps.
export const GL_PAPER = /* glsl */`
uniform vec3 uSun, uShade, uHaze; uniform float fogNear, fogFar;
vec3 paperLit(vec3 base, vec3 w, float glow) {
  vec3 n = normalize(cross(dFdx(w), dFdy(w)));
  vec3 c = base * mix(uShade, vec3(1.0), step(0.08, dot(n, uSun)));
  return mix(c, base * 1.06 + 0.06, glow);
}
vec3 paperHaze(vec3 c, float d) { return mix(c, uHaze, floor(smoothstep(fogNear, fogFar, d) * 4.0 + 0.5) / 4.0); }
`;
export const paperUniforms = () => ({ ...PU, time: U.time, fogNear: U.fogNear, fogFar: U.fogFar, uBend: BEND, uViewH: U.viewH });

// A road's own colours (Moss 2026-12-20, the Mistfen: "new palettes"; route.palette, content/route-fen.js): the night
// haze and shadow tone here, and the colours the floor, the water and the grass are drawn in (game/world-view.js and
// makeGrass in assets.js read PALETTE when they build their shaders, so a page sets it once, before building the
// world view: game/main.js). Unset fields keep the first road's colours.
export const PALETTE = {
  moss: [[0.13, 0.42, 0.36], [0.17, 0.50, 0.38]], sand: [0.62, 0.55, 0.40], wet: [0.20, 0.40, 0.56], water: 0x2f6f9e,
  grass: [[0.11, 0.36, 0.30], [0.17, 0.54, 0.38], [0.62, 0.88, 0.56]],
};
// a colour as GLSL: vec3(r,g,b) from [r, g, b]
export const glv = c => `vec3(${c.map(v => (+v).toFixed(3)).join(',')})`;

// Full daylight (Moss 2026-12-17: the practice lobby is lit as by day): the haze and the sky turn a pale morning blue,
// the one shadow tone lifts, and the post pass brightens a little (U.day). k: 0 night .. 1 day. HAZE changes in place:
// whoever copied it (the renderer's clear colour, a scene's fog) copies it again when daylight() says it changed.
export const DAY = { fog: 0xc7dcea, shade: 0xb4bcdf };
const NIGHT_FOG = new THREE.Color(PAPER.fog), DAY_FOG = new THREE.Color(DAY.fog), NIGHT_SHADE = PAPER.shade.clone(), DAY_SHADE = new THREE.Color(DAY.shade);
export function setPalette(p) {
  if (!p) return;
  for (const k of Object.keys(PALETTE)) if (p[k] != null) PALETTE[k] = p[k];
  if (!PAPER.on) return;
  if (p.fog != null) NIGHT_FOG.setHex(p.fog);
  if (p.shade != null) NIGHT_SHADE.setHex(p.shade);
  const k = U.day.value; HAZE.copy(NIGHT_FOG).lerp(DAY_FOG, k); PU.uHaze.value.set(HAZE.r, HAZE.g, HAZE.b);
  const sh = NIGHT_SHADE.clone().lerp(DAY_SHADE, k); PU.uShade.value.set(sh.r, sh.g, sh.b);
}
export function setDaylight(k) {
  k = Math.max(0, Math.min(1, k)); if (!PAPER.on || Math.abs(k - U.day.value) < 1e-4) return false;
  U.day.value = k;
  HAZE.copy(NIGHT_FOG).lerp(DAY_FOG, k); PU.uHaze.value.set(HAZE.r, HAZE.g, HAZE.b);
  const sh = NIGHT_SHADE.clone().lerp(DAY_SHADE, k); PU.uShade.value.set(sh.r, sh.g, sh.b);
  return true;
}

// The rolling world: far things sink away as if the forest floor curved, a little planet under the beetle. One
// number, set by the game before each view is drawn (0 = flat: the cabin, maps, and any view you tap the ground in,
// so a tap still lands where it points). Built-in line, mesh, point and sprite materials get it through three's
// shared shader chunks; the custom shaders here and in the world view add the same line themselves.
export const BEND = { value: 0, view: 0 };   // value: what the next draw uses; view: what the main view was drawn with
if (PAPER.on) {
  const proj = 'gl_Position = projectionMatrix * mvPosition;', bent = 'mvPosition.y -= uBend * mvPosition.z * mvPosition.z; ' + proj;
  THREE.ShaderChunk.common = 'uniform float uBend;\n' + THREE.ShaderChunk.common;
  THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(proj, bent);
  THREE.ShaderLib.sprite.vertexShader = THREE.ShaderLib.sprite.vertexShader.replace(proj, bent);
  THREE.Material.prototype.onBeforeCompile = function (shader) { shader.uniforms.uBend = BEND; };
  // world -> screen for markers, lock-on rings and name tags has to bend the same way, or they float off their targets
  const _m = new THREE.Matrix4();
  THREE.Vector3.prototype.project = function (camera) {
    this.applyMatrix4(camera.matrixWorldInverse); this.y -= BEND.view * this.z * this.z;
    return this.applyMatrix4(camera.projectionMatrix);
  };
}

// "Painted from below": a part is a shade darker and cooler at its foot than at its top (the style lab's clay models
// bake this into their vertex colours; parts made from plain geometries get it from their height here).
export const GRAD_LOW = [0.64, 0.66, 0.84], GRAD_TOP = [1.08, 1.06, 1.0];
const VERT = /* glsl */`
uniform float uBend; uniform vec2 uGrad;
varying vec3 vW; varying float vD, vL;
#ifdef USE_COLOR
varying vec3 vC;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z;
  vL = uGrad.y > uGrad.x ? clamp((position.y - uGrad.x) / (uGrad.y - uGrad.x), 0.0, 1.0) : -1.0;
#ifdef USE_COLOR
  vC = color;
#endif
  mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
uniform vec3 uCol; uniform float uGlow, uOp;
varying vec3 vW; varying float vD, vL;
#ifdef USE_COLOR
varying vec3 vC;
#endif
${GL_PAPER}
void main() {
  vec3 base = uCol;
#ifdef USE_COLOR
  base *= vC;
#endif
  if (vL >= 0.0) base *= mix(vec3(${GRAD_LOW.join(', ')}), vec3(${GRAD_TOP.join(', ')}), floor(vL * 5.0 + 0.5) / 5.0);
  gl_FragColor = vec4(paperHaze(paperLit(base, vW, uGlow), vD), uOp);
}`;

const lum = (c) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b, _a = new THREE.Color(), _b = new THREE.Color();
// which of a wireframe part's two colours is its paper colour: the fill when it is a real colour, else the line
// colour (the old look kept fills near black and put the hue in the lines). A part with neither gets the dark paper.
export function paperHex(line, fill) {
  if (fill != null && lum(_a.setHex(fill)) > 0.2) return fill;
  if (line != null && lum(_b.setHex(line)) > 0.06) return line;
  return PAPER.dark;
}
// A paper surface. color: a hex, or a THREE.Color to share (change it and the paper changes: wire() shares the line
// material's colour so code that recolours a part's lines still recolours the part). glow: 0..1, lit from inside.
// grad: [y0, y1] in the part's own space paints it darker at y0 than at y1 (see GRAD_LOW).
export function paperMat({ color = 0xffffff, vertexColors = false, glow = 0, opacity = 1, side = THREE.DoubleSide, grad = null } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors, side, transparent: opacity < 1, depthWrite: opacity >= 1,
    uniforms: { ...paperUniforms(), uCol: { value: color.isColor ? color : new THREE.Color(color) }, uGlow: { value: glow }, uOp: { value: opacity }, uGrad: { value: new THREE.Vector2(grad ? grad[0] : 0, grad ? grad[1] : 0) } } });
  // code written for the wire look recolours and fades a part through material.color and material.opacity
  m.color = m.uniforms.uCol.value;
  Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: v => { m.uniforms.uOp.value = v; } });
  return m;
}
