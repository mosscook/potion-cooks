// Spirit cafe: flame-head spirits.
// One continuous flame mass is the spirit's head and body: a round-bottomed teardrop whose tip curls to one side,
// with side licks grown out of the same surface (not stuck on), an inner core flame, and stick-figure wire legs
// with little bent feet. Everything is plain numbers in one settings object (FLAMEHEAD_DEFAULTS), so a spirit can be
// saved, shared, tuned in the asset viewer and later dressed with accessories (see sockets).
// Coordinates match assets.js: +y up, +z is the front, +x is the spirit's left (screen right when it faces you).
import * as THREE from 'three';
import { halo } from './assets.js';

export const FLAMEHEAD_DEFAULTS = {
  // silhouette (units: about one ladybug-scale spirit; the viewer scales it up)
  height: 1.5, width: 0.62, belly: 0.34, depth: 0.85, point: 1.4, lean: 0.35, hook: 0.3,
  // licks: side flames that grow out of the mass. L = the spirit's left (+x), R = its right, back = behind
  licksL: 1, licksR: 1, licksBack: 0, lickSize: 0.5, lickAt: 0.42, lickRise: 0.55, lickCurl: 0.5, lickWidth: 1, lickSeed: 3,
  // inner core: 'orb' (the mind eye), 'flame' (a hot flame nested inside), 'none'; coreColor is white or black (any colour works)
  core: 'orb', coreSize: 0.55, corePush: 0.35,
  // wire geometry: how the mass is cut into polygons and which edges are drawn
  sides: 10, rings: 9, facet: 0, twist: 0, lines: 'grid',
  // stick legs
  legs: 2, legLen: 0.42, stance: 0.35, knee: 0.35, foot: 0.16,
  // look and motion
  color: 0xff7a3a, coreColor: 0xffffff, glow: 0.2, flicker: 1, speed: 1,
};
// [min, max, step, label, group] for UI sliders
export const FLAMEHEAD_RANGES = {
  height: [0.8, 2.4, 0.05, 'Height', 'Shape'], width: [0.35, 0.95, 0.01, 'Width', 'Shape'], belly: [0.15, 0.6, 0.01, 'Belly height', 'Shape'],
  depth: [0.3, 1.2, 0.05, 'Depth', 'Shape'], point: [0.6, 2.6, 0.05, 'Tip pinch', 'Shape'], lean: [-1, 1, 0.05, 'Tip lean', 'Shape'], hook: [-1, 1, 0.05, 'Tip hook', 'Shape'],
  licksL: [0, 3, 1, 'Left licks', 'Licks'], licksR: [0, 3, 1, 'Right licks', 'Licks'], licksBack: [0, 3, 1, 'Back licks', 'Licks'],
  lickSize: [0.2, 1.1, 0.05, 'Size', 'Licks'], lickAt: [0.2, 0.7, 0.01, 'Height on body', 'Licks'], lickRise: [0, 1, 0.05, 'Rise', 'Licks'],
  lickCurl: [-0.6, 1.2, 0.05, 'Curl', 'Licks'], lickWidth: [0.5, 1.6, 0.05, 'Thickness', 'Licks'], lickSeed: [1, 99, 1, 'Unevenness seed', 'Licks'],
  coreSize: [0.3, 0.85, 0.01, 'Size', 'Core'], corePush: [0, 1, 0.05, 'Push to front', 'Core'],
  sides: [5, 18, 1, 'Sides', 'Wire'], rings: [5, 22, 1, 'Rings', 'Wire'], twist: [-1.5, 1.5, 0.05, 'Twist', 'Wire'],
  legLen: [0.15, 0.8, 0.01, 'Length', 'Legs'], stance: [0.1, 0.8, 0.01, 'Stance', 'Legs'], knee: [0, 1, 0.05, 'Knee bend', 'Legs'], foot: [0.04, 0.3, 0.01, 'Foot', 'Legs'],
  glow: [0, 0.6, 0.01, 'Glow', 'Look'], flicker: [0, 3, 0.05, 'Flicker', 'Look'], speed: [0, 3, 0.05, 'Speed', 'Look'],
};
// pick lists (name + desc) for chips
export const FLAMEHEAD_CHOICES = {
  core: { orb: { name: 'Mind eye', desc: 'A simple orb inside the flame.' }, flame: { name: 'Inner flame', desc: 'A smaller flame nested inside, like the 3D flame icons.' }, none: { name: 'None', desc: 'Just the outer flame.' } },
  lines: { grid: { name: 'Grid', desc: 'Rings and up-strokes: the classic low-poly wire.' }, rings: { name: 'Rings', desc: 'Only horizontal slices, like contour lines stacked up.' },
    streaks: { name: 'Streaks', desc: 'Only the up-strokes, like flame streaks.' }, tris: { name: 'Triangles', desc: 'Every triangle edge: the full low-poly mesh.' } },
  legs: { 2: { name: '2 legs', desc: 'Stick-figure legs with little bent feet.' }, 4: { name: '4 legs', desc: 'Four stick legs that trot in diagonal pairs.' } },
};
export const FLAMEHEAD_PRESETS = {
  teardrop: { name: 'Teardrop', desc: 'The simplest flame: a round drop whose tip curls over, with the mind-eye orb inside.', licksL: 0, licksR: 0, lean: 0.45, hook: 0.35, width: 0.6, coreSize: 0.6 },
  twin: { name: 'Twin lick', desc: 'A lick curling up on each side, tip leaning over: the classic flame emoji.', licksL: 1, licksR: 1, lean: 0.3, hook: 0.3, lickSize: 0.5, lickAt: 0.42 },
  hook: { name: 'Hook', desc: 'One big lick hooking up on one side while the tip curls the other way.', licksL: 0, licksR: 1, lean: 0.55, hook: 0.5, lickSize: 0.7, lickAt: 0.38, lickCurl: 0.8, lickRise: 0.45 },
  bonfire: { name: 'Bonfire', desc: 'Short and wide with licks low on both sides, two stacked on one, and a big orb.', height: 1.3, width: 0.78, belly: 0.3, licksL: 1, licksR: 2, licksBack: 0, lickSize: 0.6, lickAt: 0.3, lickCurl: 0.6, lean: 0.2, hook: 0.2, coreSize: 0.62, corePush: 0.5, legLen: 0.36, stance: 0.4, color: 0xff5a32 },
  candle: { name: 'Candle', desc: 'Tall and slim with a long pinched tip and one small lick low down.', height: 2.1, width: 0.5, belly: 0.24, point: 2.1, lean: 0.15, hook: 0.45, licksL: 1, licksR: 0, lickSize: 0.4, lickAt: 0.3, lickCurl: 0.9, coreSize: 0.45, legLen: 0.5, stance: 0.3, color: 0xff8a3d },
  gem: { name: 'Gem', desc: 'Ultra low poly: few sides, offset rings and every triangle drawn, like a cut crystal flame.', sides: 8, rings: 7, facet: 1, lines: 'tris', licksL: 1, licksR: 1, lickSize: 0.5, lickWidth: 0.8, point: 1.1, lean: 0.25, hook: 0.2, flicker: 0.6, color: 0xc49bff },
  swirl: { name: 'Swirl', desc: 'The whole mass twists as it rises, with licks all the way round, drawn as up-strokes.', twist: 0.9, licksL: 1, licksR: 1, licksBack: 1, lickSize: 0.45, lickAt: 0.45, lines: 'streaks', sides: 14, rings: 14, lean: 0.2, hook: 0.4, color: 0x5cc8ff },
  badge: { name: 'Badge', desc: 'Flattened like a puffy flame icon and drawn as stacked contour rings.', depth: 0.38, licksL: 1, licksR: 1, lickSize: 0.55, lines: 'rings', rings: 18, corePush: 0.8, lean: 0.35, hook: 0.35, color: 0xff4a3a },
  mindeye: { name: 'Dark eye', desc: 'A green teardrop with one lick and a black mind-eye orb, like a pupil.', licksL: 1, licksR: 0, lickSize: 0.42, lean: 0.4, hook: 0.3, color: 0x8be36b, coreColor: 0x000000 },
};
export const FLAMEHEAD_PRESET_IDS = Object.keys(FLAMEHEAD_PRESETS);
export function flameHeadPreset(id) { const { name, desc, ...o } = FLAMEHEAD_PRESETS[id] || {}; return { ...FLAMEHEAD_DEFAULTS, ...o }; }

const TAU = Math.PI * 2, HP = Math.PI / 2;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function seeded(seed) { let s = Math.floor(Math.abs(seed) * 7919 + 13) % 233280 || 1; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

// where each lick grows: azimuth a (0 = left side, PI = right side, -PI/2 = back), height on the body at, size, curl, wobble phase
export function lickLayout(p) {
  const r = seeded(p.lickSeed), out = [];
  const side = (n, a0, toward) => {
    for (let i = 0; i < n; i++) {
      const at = p.lickAt + i * 0.16 + (r() - 0.5) * 0.04, k = 1 - i * 0.22;
      out.push({ a: a0 + toward * (i * 0.35 + (r() - 0.5) * 0.25), at: Math.min(0.8, at), size: p.lickSize * k * (0.9 + r() * 0.2), curl: p.lickCurl * (0.85 + r() * 0.3), rise: p.lickRise, ph: r() * TAU });
    }
  };
  side(Math.round(p.licksL), 0, -1);
  side(Math.round(p.licksR), Math.PI, 1);
  const nb = Math.round(p.licksBack);
  for (let i = 0; i < nb; i++) {
    const a = -HP + (nb === 1 ? 0 : (i / (nb - 1) - 0.5) * 1.6) + (r() - 0.5) * 0.2;
    out.push({ a, at: p.lickAt + 0.06 + (r() - 0.5) * 0.08, size: p.lickSize * 0.8 * (0.9 + r() * 0.2), curl: p.lickCurl * 0.8, rise: Math.min(1, p.lickRise + 0.15), ph: r() * TAU });
  }
  return out;
}

// ---------------------------------------------------------------- the flame mass
// A ring-and-meridian grid wrapped round a bending spine. Licks are domes pushed out of a patch of that same grid,
// so the whole flame stays one closed surface. Topology is fixed per settings; vertices move every frame.
function massLayout(p, licks) {
  const rings = Math.max(4, Math.round(p.rings)), sides = Math.max(3, Math.round(p.sides));
  // ring heights (v along the spine, 0 = bottom pole, 1 = tip): even rings, plus extra rings through each lick so it gets a real shape
  let vs = [];
  for (let k = 0; k <= rings; k++) vs.push(k / rings);
  const bands = licks.map(L => { const hb = 0.07 + 0.09 * L.size; return [L.at - hb, L.at + hb, hb]; });
  for (const [v0, v1] of bands) { vs = vs.filter(v => v <= v0 + 1e-3 || v >= v1 - 1e-3); for (let i = 0; i <= 4; i++) vs.push(v0 + (v1 - v0) * i / 4); }
  vs = vs.filter(v => v >= 0 && v <= 1).sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 0.012);
  if (vs[0] > 0) vs.unshift(0); if (vs[vs.length - 1] < 1) vs.push(1);
  const K = vs.length, N = K * sides, phi = new Float32Array(N);
  // faceted: every other ring turns half a step (rings inside a lick stay put so the lick keeps its shape)
  const shift = new Float32Array(K); let par = 0;
  for (let k = 0; k < K; k++) { const inLick = bands.some(([v0, v1]) => vs[k] > v0 + 1e-3 && vs[k] < v1 - 1e-3); shift[k] = p.facet && !inLick ? (par++ % 2) * 0.5 : 0; }
  for (let k = 0; k < K; k++) for (let j = 0; j < sides; j++) phi[k * sides + j] = (j + shift[k]) / sides * TAU + p.twist * vs[k] * Math.PI;
  // faces and edges
  const tri = [], seg = [], mode = p.lines;
  for (let k = 0; k < K - 1; k++) for (let j = 0; j < sides; j++) {
    const j2 = (j + 1) % sides, a = k * sides + j, b = k * sides + j2, c = a + sides, d = b + sides;
    // with offset rings, pick the short diagonal so triangles stay even
    if (shift[k + 1] > shift[k]) { tri.push(a, c, b, b, c, d); if (mode === 'tris' || mode === 'grid') seg.push(b, c); }
    else { tri.push(a, c, d, a, d, b); if (mode === 'tris' || (mode === 'grid' && shift[k] > shift[k + 1])) seg.push(a, d); }
    if (mode !== 'rings') seg.push(a, c);
    if (mode !== 'streaks' && k > 0) seg.push(a, b);
  }
  // in rings mode, keep the side silhouette readable with the two side meridians
  if (mode === 'rings') for (const j of [0, Math.round(sides / 2) % sides]) for (let k = 0; k < K - 1; k++) seg.push(k * sides + j, (k + 1) * sides + j);
  // snap each lick onto the nearest up-stroke at its centre ring, so its tip lands on a real vertex
  const snap = licks.map(L => { let kc = 0; vs.forEach((v, k) => { if (Math.abs(v - L.at) < Math.abs(vs[kc] - L.at)) kc = k; });
    let best = L.a, bd = 9; for (let j = 0; j < sides; j++) { const d = Math.abs(angDiff(phi[kc * sides + j], L.a)); if (d < bd) { bd = d; best = phi[kc * sides + j]; } } return best; });
  return { vs, sides, K, N, phi, tri, seg, bands, snap };
}

// per-frame shape state
function shapeState(p, T, fl, s = {}) {
  s.H = p.height * (1 + fl * 0.035 * Math.sin(T * 5.3) + fl * 0.02 * Math.sin(T * 8.1 + 1));
  s.W = p.width; s.b = p.belly; s.yb = p.belly * s.H * 0.95; s.point = p.point; s.depth = p.depth;
  s.lean = p.lean + fl * (0.12 * Math.sin(T * 2.1) + 0.05 * Math.sin(T * 3.7 + 1));
  s.hook = p.hook + fl * 0.14 * Math.sin(T * 2.9 + 0.6);
  s.T = T; s.fl = fl; return s;
}
// spine point and ring radius at v: returns [x, y, R, tilt]
function spine(s, v, out) {
  let y, R, t = 0;
  if (v <= s.b) { const th = v / s.b * HP; y = s.yb * (1 - Math.cos(th)); R = s.W * Math.sin(th); }
  else { t = (v - s.b) / (1 - s.b); y = s.yb + (s.H - s.yb) * t; R = s.W * Math.pow(Math.max(0, Math.cos(t * HP)), s.point); }
  const x = s.W * (s.lean * 1.1 * t * t + s.hook * 0.9 * t ** 4);
  y -= s.H * 0.1 * (Math.abs(s.lean) * 0.5 + Math.abs(s.hook)) * t ** 3;
  const dx = s.W * (2.2 * s.lean * t + 3.6 * s.hook * t ** 3);
  out[0] = x; out[1] = y; out[2] = R; out[3] = Math.atan2(dx, s.H - s.yb); return out;
}
const _sp = [0, 0, 0, 0];
// point on the plain mass (no licks) at (v, phi), with the flowing ripple
function massPoint(s, v, ph, o, ripple = true) {
  spine(s, v, _sp); let R = _sp[2];
  if (ripple && s.fl) R *= 1 + s.fl * 0.04 * Math.sin(s.T * 6.5 - v * 10 + ph * 2) * Math.sin(Math.PI * v);
  const u = R * Math.cos(ph), w = R * Math.sin(ph) * s.depth, c = Math.cos(_sp[3]), sn = Math.sin(_sp[3]);
  o.set(_sp[0] + u * c, _sp[1] - u * sn, w); return o;
}
const _B = new THREE.Vector3(), _P = new THREE.Vector3(), _Q = new THREE.Vector3();
function writeMass(pos, lay, s, licks, p) {
  const A = pos.array, { vs, sides, K, phi, bands, snap } = lay, fl = s.fl, T = s.T;
  // per-lick frame for this instant
  const LF = licks.map((L, i) => {
    const size = L.size * (1 + fl * 0.14 * Math.sin(T * 4.1 + L.ph)), curl = L.curl + fl * 0.22 * Math.sin(T * 2.9 + L.ph);
    const la = snap[i]; massPoint(s, L.at, la, _B, false); const B = _B.clone();
    const rx = Math.cos(la), rz = Math.sin(la) * s.depth, rl = Math.hypot(rx, rz) || 1;
    const al = L.rise * 1.1 + 0.25, len = size * s.W * 1.4;
    // the lick grows out of a patch of the mass: its base is as big as the patch, so the surface stretches instead of folding
    const wd = Math.min(1.5, TAU / sides * (1.25 + 0.6 * L.size) * p.lickWidth), Rb = spine(s, L.at, _sp)[2];
    return { B, rx: rx / rl, rz: rz / rl, al, len, curl, hv0: bands[i][2] * s.H * 0.85, hl0: Rb * Math.sin(wd) * s.depth * 0.8, wd, at: L.at, hb: bands[i][2], a: la };
  });
  let o = 0;
  for (let k = 0; k < K; k++) {
    const v = vs[k];
    for (let j = 0; j < sides; j++) {
      const ph = phi[k * sides + j];
      massPoint(s, v, ph, _P);
      for (const F of LF) {
        const qn = (v - F.at) / F.hb; if (qn <= -1 || qn >= 1) continue;
        const gn = angDiff(ph, F.a) / F.wd; if (gn <= -1 || gn >= 1) continue;
        const rho = Math.min(1, Math.hypot(qn, gn)); if (rho >= 1) continue;
        // horn centreline C(sh) leaves the base going out and up, then curls up (and back in when curl is high)
        const sh = 1 - rho ** 0.85, ca = Math.cos(F.al), sa = Math.sin(F.al);
        const cr = F.len * (sh * ca - F.curl * 0.45 * sh ** 3), cy = F.len * (sh * sa + F.curl * 0.8 * sh * sh);
        let tr = ca - 1.35 * F.curl * sh * sh, ty = sa + 1.6 * F.curl * sh; const tl = Math.hypot(tr, ty) || 1; tr /= tl; ty /= tl;
        // around the horn: below/above along its normal, sideways across it
        const taper = (1 - sh) ** 0.7, nr = ty, ny = -tr, d = rho > 1e-4 ? 1 / rho : 0;
        const off = -qn * d * F.hv0 * taper, lat = gn * d * F.hl0 * taper;
        _Q.set(F.B.x + F.rx * (cr + nr * off) - F.rz * lat, F.B.y + cy + ny * off, F.B.z + F.rz * (cr + nr * off) + F.rx * lat);
        _P.lerp(_Q, smooth(1, 0.45, rho));
      }
      A[o++] = _P.x; A[o++] = _P.y; A[o++] = _P.z;
    }
  }
  pos.needsUpdate = true;
}

function massMesh(p, licks, color, opacity) {
  const lay = massLayout(p, licks);
  const pos = new THREE.BufferAttribute(new Float32Array(lay.N * 3), 3); pos.setUsage(THREE.DynamicDrawUsage);
  const fg = new THREE.BufferGeometry(), lg = new THREE.BufferGeometry();
  fg.setAttribute('position', pos); fg.setIndex(lay.tri); lg.setAttribute('position', pos); lg.setIndex(lay.seg);
  const bs = new THREE.Sphere(new THREE.Vector3(0, p.height * 0.5, 0), p.height * 1.2); fg.boundingSphere = bs; lg.boundingSphere = bs;
  const fm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const lm = new THREE.LineBasicMaterial({ color, transparent: true });
  const g = new THREE.Group(); g.add(new THREE.Mesh(fg, fm), new THREE.LineSegments(lg, lm));
  return { g, pos, lay, fm, lm, licks, s: {} };
}

// ---------------------------------------------------------------- legs
// a two-bone stick leg solved each frame: hip, knee (bends forward), ankle, toe
function solveKnee(h, a, l, out) {
  const dy = a[1] - h[1], dz = a[2] - h[2], d = Math.hypot(dy, dz) || 1e-4, m = Math.min(d, 2 * l * 0.999), k = Math.sqrt(Math.max(0, l * l - (m / 2) ** 2));
  // perpendicular in the y-z plane, pointing forward (+z)
  let py = -dz / d, pz = dy / d; if (pz < 0) { py = -py; pz = -pz; }
  out[0] = (h[0] + a[0]) / 2; out[1] = (h[1] + a[1]) / 2 + py * k; out[2] = (h[2] + a[2]) / 2 + pz * k; return out;
}

// makeFlameHead(opts): opts override FLAMEHEAD_DEFAULTS (colours may be numbers or '#rrggbb', as Copy settings gives them). Add f.root to the scene; call f.tick(t, dt, moving 0..1) each frame.
// f.set({...}) changes anything live (shape and wire changes rebuild the geometry in place).
const hexIn = o => { for (const k of ['color', 'coreColor']) if (typeof o[k] === 'string') o[k] = parseInt(o[k].replace('#', ''), 16); return o; };
export function makeFlameHead(opts = {}) {
  const p = hexIn({ ...FLAMEHEAD_DEFAULTS, ...opts });
  const root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group(); root.add(rig); rig.add(body);
  const legMat = new THREE.LineBasicMaterial({ color: p.color, transparent: true });
  let outer, inner, orb, hl, legs, legPos, lift = 0, hips = [];
  const coreParams = () => ({ ...p, height: p.height * p.coreSize, width: p.width * p.coreSize * 1.05, belly: Math.min(0.6, p.belly + 0.05), point: p.point * 0.9,
    lean: p.lean * 0.7, hook: p.hook * 0.6, sides: Math.max(5, Math.round(p.sides * 0.7)), rings: Math.max(5, Math.round(p.rings * 0.7)), lickWidth: 1 });
  const coreLicks = () => (p.licksL + p.licksR + p.licksBack > 0 ? [{ a: p.lean >= 0 ? Math.PI : 0, at: 0.45, size: 0.5, curl: 0.7, rise: 0.6, ph: 1.3 }] : []);
  function build() {
    for (const mm of [outer, inner]) if (mm) mm.g.traverse(o => o.geometry && o.geometry.dispose());
    body.clear(); if (legs) { legs.geometry.dispose(); rig.remove(legs); }
    outer = massMesh(p, lickLayout(p), p.color, p.glow); body.add(outer.g);
    inner = orb = null;
    // a dark core is drawn solid (it can't glow additively) with flame-coloured edges so it still reads
    const dark = new THREE.Color(p.coreColor).getHSL({}).l < 0.25, edge = dark ? p.color : 0xffffff;
    if (p.core === 'flame') { inner = massMesh(coreParams(), coreLicks(), p.coreColor, dark ? 0.9 : Math.min(1, p.glow * 1.1 + 0.04)); inner.p = coreParams(); body.add(inner.g);
      if (dark) { inner.fm.blending = THREE.NormalBlending; inner.lm.color.setHex(edge); } }
    else if (p.core === 'orb') { orb = new THREE.Group(); const og = new THREE.IcosahedronGeometry(p.width * p.coreSize * 0.55, 1);
      orb.add(new THREE.Mesh(og, new THREE.MeshBasicMaterial({ color: p.coreColor, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })), new THREE.LineSegments(new THREE.EdgesGeometry(og), new THREE.LineBasicMaterial({ color: edge, transparent: true, opacity: dark ? 0.9 : 0.6 }))); body.add(orb); }
    hl = halo(p.color, p.height * 2.4, 0.38); hl.position.y = p.height * 0.45; body.add(hl);
    // legs: hips sit on the round underside where the mass is as wide as the stance
    lift = p.legLen; const n = Math.round(p.legs) === 4 ? 4 : 2, th = Math.asin(Math.min(0.95, p.stance)), hy = p.belly * p.height * 0.95 * (1 - Math.cos(th)) * 0.85;
    hips = n === 2 ? [[1, 0], [-1, 0]] : [[1, 1], [-1, 1], [1, -1], [-1, -1]];
    hips = hips.map(([sx, sz]) => ({ sx, sz, x: sx * p.width * Math.sin(th) * (n === 4 ? 0.85 : 1), y: hy, z: sz * p.width * p.depth * 0.45 }));
    legPos = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3); legPos.setUsage(THREE.DynamicDrawUsage);
    const idx = []; for (let i = 0; i < n; i++) { const b = i * 4; idx.push(b, b + 1, b + 1, b + 2, b + 2, b + 3); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', legPos); lg.setIndex(idx); lg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, lift / 2, 0), lift + 1);
    legs = new THREE.LineSegments(lg, legMat); rig.add(legs);
    body.position.y = lift; tick(lastT, 0, walk);
  }
  const s = {}, si = {}, K3 = [0, 0, 0];
  let lastT = 0, walk = 0, phase = 0;
  function tick(t, dt = 1 / 60, moving = 0) {
    lastT = t; walk += (moving - walk) * Math.min(1, dt * 6); phase += dt * (2 + 8 * walk);
    const T = t * p.speed, fl = p.flicker, m = walk;
    shapeState(p, T, fl, s); writeMass(outer.pos, outer.lay, s, outer.licks, p);
    if (inner) { const ip = inner.p; shapeState(ip, T * 1.15 + 2, fl * 1.2, si); writeMass(inner.pos, inner.lay, si, inner.licks, ip);
      inner.g.position.set(0, p.height * 0.03, p.width * p.depth * p.corePush * 0.55); }
    if (orb) { const k = 1 + 0.08 * Math.sin(T * 4.3) * fl; orb.scale.setScalar(k); orb.position.set(0, p.belly * p.height * 1.05, p.width * p.depth * p.corePush * 0.4); orb.rotation.y = T * 0.6; }
    hl.material.opacity = 0.38 * (1 + 0.15 * fl * Math.sin(T * 7.7) * Math.sin(T * 3.1));
    // walk: stick legs swing in turn, feet lift, body bobs and leans into it
    const n = hips.length, stride = 0.12 + p.legLen * 0.18, L = p.legLen, bob = m > 0.02 ? Math.abs(Math.sin(phase)) * 0.04 * m : Math.sin(T * 2) * 0.012;
    body.position.y = lift + bob; rig.rotation.x = 0.08 * m; body.rotation.z = Math.sin(phase) * 0.05 * m;
    const A = legPos.array, seg = L * (0.52 + p.knee * 0.18);
    hips.forEach((h, i) => {
      const lp = phase + (n === 4 ? (h.sx * h.sz > 0 ? 0 : Math.PI) : (h.sx > 0 ? 0 : Math.PI)), sw = Math.sin(lp) * stride * m, up = Math.max(0, Math.cos(lp)) * 0.09 * m;
      const hip = [h.x + Math.sin(phase) * 0.05 * m * L, lift + bob + h.y, h.z], ank = [h.x * 1.08, 0.03 + up, h.z + sw - p.knee * 0.04];
      solveKnee(hip, ank, seg, K3);
      const fz = p.foot * (1 - 0.3 * up / 0.09), o = i * 12;
      A.set([...hip, ...K3, ...ank, ank[0] + h.sx * p.foot * 0.25, 0.015 + up * 0.6, ank[2] + fz], o);
    });
    legPos.needsUpdate = true;
  }
  const f = { root, rig, body, opts: p,
    get lift() { return lift; },
    // attach points for accessories, in root space (they follow settings, not the per-frame flicker)
    get sockets() { const sp = spine(shapeState(p, 0, 0, {}), 1, [0, 0, 0, 0]);
      return { top: new THREE.Vector3(sp[0], lift + sp[1], 0), face: new THREE.Vector3(0, lift + p.belly * p.height, p.width * p.depth), back: new THREE.Vector3(0, lift + p.belly * p.height, -p.width * p.depth),
        left: new THREE.Vector3(p.width, lift + p.belly * p.height, 0), right: new THREE.Vector3(-p.width, lift + p.belly * p.height, 0), base: new THREE.Vector3(0, 0, 0) }; },
    set(patch = {}) {
      Object.assign(p, hexIn({ ...patch }));
      const look = ['color', 'glow', 'flicker', 'speed'];
      if (Object.keys(patch).every(k => look.includes(k))) {
        outer.fm.color.setHex(p.color); outer.lm.color.setHex(p.color); outer.fm.opacity = p.glow; legMat.color.setHex(p.color); hl.material.color.setHex(p.color);
        if (inner && inner.fm.blending !== THREE.NormalBlending) inner.fm.opacity = Math.min(1, p.glow * 1.1 + 0.04);
        else if (inner) inner.lm.color.setHex(p.color);
        if (orb && orb.children[1].material.color.getHex() !== 0xffffff) orb.children[1].material.color.setHex(p.color);
      } else build();
      return true;
    },
    tick,
    stats() { return { verts: outer.lay.N + (inner ? inner.lay.N : 0), rings: outer.lay.K, licks: outer.licks.length }; },
  };
  build();
  return f;
}
