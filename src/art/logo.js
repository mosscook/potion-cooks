// Potion Cooks logo: a 3D wireframe emblem (a spirit popping out of a potion flask, a wooden spoon crossed behind)
// and the title lettering, chunky ultra-low-poly block capitals with octagon curves (Moss, 2026-12-16).
// Used at the bottom centre of the landing diorama (potioncooks.com/) and in the asset viewer (Brand › Logo).
// Units: cap height 1. The logo is centred on its root's origin; +y up, +z faces the viewer.
import * as THREE from 'three';
import { wire, polyline, circlePts, haloTex, DRINKS } from './assets.js';

const TAU = Math.PI * 2;
export const LOGO_COLORS = { potion: 0xffcf6b, cooks: 0x9ff5e6, glass: 0xbff6ee, spirit: 0x9ff5e6, orb: 0xffffff, wood: 0xd9a86a };
export const LOGO_LAYOUTS = { row: 'Row', stack: 'Stacked', emblem: 'Emblem', title: 'Title' };
export const LOGO_DEFAULTS = { layout: 'row', depth: 0.3, sway: 1, bounce: 1, intro: true };

// ---------------------------------------------------------------- lettering
// Each glyph: width, outline (x, y from the bottom-left, cap height 1) and holes. Curves are octagons.
const GLYPHS = {
  P: { w: 0.74, o: [[0, 0], [0, 1], [0.54, 1], [0.74, 0.82], [0.74, 0.62], [0.54, 0.44], [0.26, 0.44], [0.26, 0]],
       h: [[[0.26, 0.64], [0.46, 0.64], [0.5, 0.68], [0.5, 0.76], [0.46, 0.8], [0.26, 0.8]]] },
  O: { w: 0.8, o: [[0.24, 0], [0.56, 0], [0.8, 0.24], [0.8, 0.76], [0.56, 1], [0.24, 1], [0, 0.76], [0, 0.24]],
       h: [[[0.34, 0.24], [0.46, 0.24], [0.54, 0.32], [0.54, 0.68], [0.46, 0.76], [0.34, 0.76], [0.26, 0.68], [0.26, 0.32]]] },
  T: { w: 0.8, o: [[0, 1], [0.8, 1], [0.8, 0.76], [0.53, 0.76], [0.53, 0], [0.27, 0], [0.27, 0.76], [0, 0.76]] },
  I: { w: 0.28, o: [[0, 0], [0.28, 0], [0.28, 1], [0, 1]] },
  N: { w: 0.8, o: [[0, 0], [0, 1], [0.26, 1], [0.54, 0.45], [0.54, 1], [0.8, 1], [0.8, 0], [0.54, 0], [0.26, 0.55], [0.26, 0]] },
  C: { w: 0.8, o: [[0.8, 0.74], [0.56, 1], [0.24, 1], [0, 0.76], [0, 0.24], [0.24, 0], [0.56, 0], [0.8, 0.26],
                   [0.5, 0.26], [0.34, 0.26], [0.26, 0.34], [0.26, 0.66], [0.34, 0.74], [0.5, 0.74]] },
  K: { w: 0.84, o: [[0, 0], [0, 1], [0.26, 1], [0.26, 0.6], [0.52, 1], [0.82, 1], [0.48, 0.52], [0.84, 0], [0.54, 0], [0.26, 0.42], [0.26, 0]] },
  S: { w: 0.8, o: [[0.8, 1], [0.22, 1], [0, 0.78], [0, 0.6], [0.22, 0.38], [0.54, 0.38], [0.54, 0.24], [0, 0.24], [0, 0],
                   [0.58, 0], [0.8, 0.22], [0.8, 0.4], [0.58, 0.62], [0.26, 0.62], [0.26, 0.76], [0.8, 0.76]] },
};
export const LOGO_GLYPHS = Object.keys(GLYPHS);
const LETTER_GAP = 0.1;
const glyphCache = new Map();
function glyphGeo(ch, depth) {
  const key = ch + depth; if (glyphCache.has(key)) return glyphCache.get(key);
  const G = GLYPHS[ch], v = p => new THREE.Vector2(p[0], p[1]);
  const shape = new THREE.Shape(G.o.map(v));
  for (const h of G.h || []) shape.holes.push(new THREE.Path(h.map(v)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  geo.translate(-G.w / 2, 0, -depth / 2);   // pivot at the bottom centre, so a letter bobs and tips about its foot
  glyphCache.set(key, geo); return geo;
}
// a word as a row of letters, each in its own pivot so it can bob; centred on x = 0, baseline y = 0
function makeWord(text, color, depth) {
  const g = new THREE.Group(), letters = [], fill = new THREE.Color(color).multiplyScalar(0.07).getHex();
  let x = 0;
  for (const ch of text) {
    const G = GLYPHS[ch]; if (!G) { x += 0.4; continue; }
    const pivot = new THREE.Group(), w = wire(glyphGeo(ch, depth), color, fill);
    pivot.add(w); pivot.position.x = x + G.w / 2; g.add(pivot); letters.push(pivot); x += G.w + LETTER_GAP;
  }
  const width = x - LETTER_GAP; for (const p of letters) p.position.x -= width / 2;
  return { g, letters, width };
}

// ---------------------------------------------------------------- emblem: a spirit popping out of a flask
// glow that adds light but leaves the render target's alpha alone, so it lays over the scene as pure light
function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
}
function glowHalo(color, size, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  s.scale.set(size, size, 1); return s;
}
const lathe = (prof, sides) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), sides);
const FLASK = [[0, 0], [0.3, 0.03], [0.52, 0.2], [0.6, 0.45], [0.52, 0.72], [0.26, 0.9], [0.17, 0.98], [0.17, 1.3], [0.23, 1.36]];
const FILL_Y = 0.56;
function profR(y) { for (let i = 1; i < FLASK.length; i++) { const [r0, y0] = FLASK[i - 1], [r1, y1] = FLASK[i]; if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return FLASK[FLASK.length - 1][0]; }

function makeEmblem() {
  const g = new THREE.Group(), C = LOGO_COLORS;
  // wooden spoon crossed behind the flask
  const spoon = new THREE.Group();
  spoon.add(wire(new THREE.BoxGeometry(0.09, 1.7, 0.06, 1, 1, 1).translate(0, -0.15, 0), C.wood, 0x120b05));
  const bowl = wire(new THREE.SphereGeometry(0.2, 6, 4).scale(1, 1.45, 0.3).translate(0, 0.94, 0.03), C.wood, 0x120b05);
  spoon.add(bowl); spoon.position.set(0.05, 0.75, -0.72); spoon.rotation.z = -0.62; g.add(spoon);
  // flask: drink-tinted glass light, pale edges, a lip ring at the neck
  const glassGeo = lathe(FLASK, 7);
  const glass = new THREE.Mesh(glassGeo, glowMat(C.glass, 0.07)); g.add(glass);
  // the inside of the far wall is solid dark, so the spoon and the scene behind don't show through the drink
  const back = new THREE.Mesh(glassGeo, new THREE.MeshBasicMaterial({ color: 0x030809, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); g.add(back);
  g.add(wire(glassGeo, C.glass, null));
  const lip = polyline(circlePts(0.24, 7, 1.36), C.glass, { loop: true }); g.add(lip);
  // the drink inside: an inset body up to the fill line, a bright surface ring; its colour drifts through the drinks
  const lp = []; for (const [r, y] of FLASK) { if (y >= FILL_Y) break; lp.push([r * 0.82, y + 0.02]); }
  const lr = profR(FILL_Y) * 0.82; lp.push([lr, FILL_Y], [0, FILL_Y]);
  const liqGeo = lathe(lp, 7), liqMat = glowMat(DRINKS[0].color, 0.38), liq = new THREE.Mesh(liqGeo, liqMat); g.add(liq);
  const liqLines = wire(liqGeo, DRINKS[0].color, null); liqLines.userData.lines.material.transparent = true; liqLines.userData.lines.material.opacity = 0.55; g.add(liqLines);
  const surf = polyline(circlePts(lr, 7, FILL_Y), 0xffffff, { loop: true }); g.add(surf);
  // bubbles rising through the drink
  const bubbles = [0, 1, 2].map(i => { const b = wire(new THREE.OctahedronGeometry(0.055, 0), 0xffffff, null); b.userData.ph = i / 3; b.userData.x = [-0.18, 0.12, -0.02][i]; g.add(b); return b; });
  // the spirit: a single-mass flame leaning out of the neck, black fill, its white orb (the mind eye) inside
  const spirit = new THREE.Group(); spirit.position.y = 1.2; g.add(spirit); const SK = 1.2;
  const fp = [[0, -0.05], [0.24, 0.04], [0.36, 0.22], [0.36, 0.42], [0.26, 0.6], [0.13, 0.76], [0, 0.94]];
  const flameGeo = lathe(fp, 5), pp = flameGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); pp.setX(i, pp.getX(i) + Math.max(0, y - 0.3) ** 2 * 0.9); }   // the tip curls to one side
  flameGeo.computeVertexNormals();
  const flame = wire(flameGeo, C.spirit, 0x020807); spirit.add(flame);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: C.orb })); orb.position.set(0.02, 0.32, 0.4); spirit.add(orb);
  const orbHalo = glowHalo(0xffffff, 0.7, 0.5); orbHalo.position.copy(orb.position); spirit.add(orbHalo);
  const halo = glowHalo(DRINKS[0].color, 2.6, 0.22); halo.position.set(0, 0.55, -0.2); g.add(halo);
  const col = new THREE.Color(), cA = new THREE.Color(), cB = new THREE.Color();
  const tick = t => {
    // drink colour: hold each drink, then blend to the next
    const n = DRINKS.length, k = ((t / 3.2) % n + n) % n || 0, i = Math.floor(k) % n, f = THREE.MathUtils.smoothstep(k - i, 0.7, 1);
    col.copy(cA.setHex(DRINKS[i].color)).lerp(cB.setHex(DRINKS[(i + 1) % DRINKS.length].color), f);
    liqMat.color.copy(col); liqLines.userData.lines.material.color.copy(col); halo.material.color.copy(col);
    for (const b of bubbles) { const p = (t * 0.45 + b.userData.ph) % 1; b.position.set(b.userData.x + Math.sin(t * 3 + b.userData.ph * 9) * 0.03, 0.08 + p * (FILL_Y - 0.1), 0.05); b.scale.setScalar(0.6 + p * 0.6); }
    surf.position.y = Math.sin(t * 2.3) * 0.012; surf.rotation.z = Math.sin(t * 1.7) * 0.05;
    // the spirit sways, breathes and flickers; the mind eye bobs inside it
    spirit.rotation.z = Math.sin(t * 1.6) * 0.12 - 0.05; spirit.rotation.y = Math.sin(t * 0.7) * 0.5;
    const fl = 1 + Math.sin(t * 9.1) * 0.03 + Math.sin(t * 13.7) * 0.02;
    spirit.scale.set(SK / Math.sqrt(fl), SK * fl * (1 + Math.sin(t * 2.2) * 0.05), SK / Math.sqrt(fl));
    orb.position.y = 0.32 + Math.sin(t * 2.2 + 1) * 0.03; orbHalo.position.y = orb.position.y;
  };
  return { g, tick, width: 1.3, height: 2.35 };
}

// ---------------------------------------------------------------- the whole logo
// opts: layout ('row' | 'stack' | 'emblem' | 'title'), depth (letter thickness), sway, bounce (0..1), intro (pop letters in)
export function makeLogo(opts = {}) {
  const O = { ...LOGO_DEFAULTS, ...opts }, root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const showEmblem = O.layout !== 'title', showTitle = O.layout !== 'emblem';
  const parts = [];   // everything that pops in, in order
  let em = null, w1 = null, w2 = null, width = 0, height = 0;
  const EK = 1.35;    // emblem scale against cap height 1
  if (showEmblem) { em = makeEmblem(); em.g.scale.setScalar(EK); body.add(em.g); }
  if (showTitle) { w1 = makeWord('POTION', LOGO_COLORS.potion, O.depth); w2 = makeWord('COOKS', LOGO_COLORS.cooks, O.depth); body.add(w1.g, w2.g); }
  if (O.layout === 'row') {
    const gap = 0.38, ew = em.width * EK; width = w1.width + gap + ew + gap + w2.width;
    w1.g.position.x = -width / 2 + w1.width / 2; em.g.position.set(-width / 2 + w1.width + gap + ew / 2, -0.45, 0); w2.g.position.x = width / 2 - w2.width / 2;
    height = em.height * EK; parts.push(...w1.letters, em.g, ...w2.letters);
    body.position.y = 0.45 - height / 2;   // centre: the emblem runs from -0.45 to its top
  } else if (O.layout === 'stack') {
    const gap = 0.28; width = w1.width + 0.5 + w2.width; w1.g.position.x = -width / 2 + w1.width / 2; w2.g.position.x = width / 2 - w2.width / 2;
    em.g.position.y = 1 + gap; height = 1 + gap + em.height * EK; parts.push(em.g, ...w1.letters, ...w2.letters);
    body.position.y = -height / 2;
  } else if (em) { width = em.width * EK; height = em.height * EK; parts.push(em.g); body.position.y = -height / 2; }
  else { width = w1.width + 0.5 + w2.width; height = 1; w1.g.position.x = -width / 2 + w1.width / 2; w2.g.position.x = width / 2 - w2.width / 2; parts.push(...w1.letters, ...w2.letters); body.position.y = -0.5; }
  const letters = [...(w1 ? w1.letters : []), ...(w2 ? w2.letters : [])];
  const baseScale = new Map(parts.map(p => [p, p.scale.x]));
  // pop in one part after another with a little overshoot
  const pop = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
  let t0 = null, lastT = 0;
  const tick = (t, dt = 0) => {
    if (t0 === null) t0 = t;
    lastT = t; const lt = t - t0;
    parts.forEach((p, i) => { const k = O.intro ? pop((lt - 0.15 - i * 0.07) / 0.45) : 1; p.scale.setScalar(baseScale.get(p) * Math.max(k, 1e-3)); p.visible = k > 0.001; });
    letters.forEach((p, i) => { p.position.y = Math.sin(t * 2.2 - i * 0.55) * 0.045 * O.bounce; p.rotation.z = Math.sin(t * 1.4 + i * 1.7) * 0.035 * O.bounce; });
    if (em) em.tick(t);
    root.rotation.y = Math.sin(t * 0.45) * 0.2 * O.sway; root.rotation.x = (Math.sin(t * 0.31) * 0.05 - 0.04) * O.sway;
  };
  const introEnd = 0.15 + parts.length * 0.07 + 0.45;
  return { root, tick, restart: () => { t0 = null; }, width, height, opts: O,
    get settled() { return t0 !== null && lastT - t0 >= introEnd; } };
}
