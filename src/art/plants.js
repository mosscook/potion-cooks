// Ingredient plants (content/ingredients.js) in the moonlit wireframe style. Each plant is two parts:
//
//   addPlantBody(B, id, t)   the stems, blades, mounds and stubs that never change, added to a makeBatch() so every
//                            plant on the route shares a few draw calls (t = { p, r } placement, see batch.js)
//   makeFruit(id, color)     the part that ripens, gets picked and grows back: one line object plus a halo, with
//                            set({ grown, ripe, growth, beam }, time) to show its state
//
// Sizes are in world units at the game's scale: the half-size Beast's shoulder is 0.3 high, so these stand a bit
// over its head (ladybug scale: the forest looms).
import * as THREE from 'three';
import { makeBatch } from './batch.js';
import { halo } from './assets.js';
import { PAPER } from './paper.js';
import { clay, M, PAL, mix } from './claymesh.js';

const UNRIPE = new THREE.Color(0.3, 0.42, 0.34);
const STEM = 0x5f7c6a, LEAF = 0x7ea58c, BARK = 0x8a7258, CAPSTEM = 0xb7c4d6;
export const PLANT_IDS = ['emberberry', 'dewdrop', 'mossbulb', 'moonpetal', 'puffcap', 'ambersap', 'thornrose', 'firecress', 'fiddlehead', 'dozypoppy', 'bramblenut'];

// a gently bent stem from the ground to tip, as a few straight bones
const stem = (tip, bend = 0.25, n = 3) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([tip[0] * t + Math.sin(t * Math.PI) * bend * tip[0], tip[1] * t, tip[2] * t + Math.sin(t * Math.PI) * bend * tip[2]]); } return out; };
const leaf = (B, at, ang, len, color, t) => { const c = Math.cos(ang), s = Math.sin(ang), w = len * 0.35;
  B.line([at, [at[0] + c * len * 0.5 - s * w, at[1] + len * 0.25, at[2] + s * len * 0.5 + c * w], [at[0] + c * len, at[1] + len * 0.1, at[2] + s * len], [at[0] + c * len * 0.5 + s * w, at[1] - len * 0.05, at[2] + s * len * 0.5 - c * w], at], color, { t }); };
const EMBER_TIPS = [[-0.16, 0.5, 0.06], [0.14, 0.58, -0.05], [0.02, 0.44, 0.17]];
const DEW_BLADES = [[0.12, 0.9, 0.02], [-0.1, 0.7, 0.08], [0.04, 0.6, -0.12], [-0.16, 0.5, -0.06], [0.18, 0.45, 0.12]];
const MOSS_BULBS = [[-0.1, 0.32, 0.04], [0.09, 0.38, -0.05], [0.02, 0.28, 0.12]];
const THORN_CANES = [[0.05, 0.62, 0.02], [-0.3, 0.34, 0.12], [0.26, 0.3, -0.18], [-0.05, 0.28, -0.3]];   // the first holds the rose
// Moss 2026-12-19, more forage: firecress (a low clump of stems, round peppery leaves at the tips), fiddlehead (tall
// fern stalks, each tip curled in a spiral), dozy poppy (a stem that bends over so its cupped flower nods), bramblenut
// (short thorny canes with nuts in husks at their feet)
const CRESS_TIPS = [[-0.14, 0.26, 0.05], [0.12, 0.3, -0.06], [0.02, 0.22, 0.15], [0.06, 0.2, -0.16]];
const FIDDLE_TIPS = [[0.02, 0.72, 0.01], [-0.17, 0.58, 0.1], [0.16, 0.52, -0.12]];
const POPPY = { stem: [[0, 0, 0], [0.03, 0.4, 0], [0.1, 0.7, 0], [0.22, 0.8, 0], [0.3, 0.74, 0]], head: [0.31, 0.68, 0] };   // the stem's last bone points the flower down
const NUT_CANES = [[0.2, 0.42, 0.06], [-0.18, 0.38, -0.1], [0.02, 0.36, 0.22]];
const NUTS = [[0.07, 0.07, 0.02], [-0.06, 0.06, -0.05], [0.0, 0.06, 0.1]];
// a fern tip's curl: a flat spiral standing up in the xy plane, from the stalk's top (0, 0, 0) inwards
const curl = (r = 0.09, turns = 1.4, n = 9) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2, rr = r * (1 - t * 0.85); out.push([Math.sin(a) * rr, (1 - Math.cos(a)) * rr * 0.95, 0]); } return out; };
const at3 = (o, pts) => pts.map(p => [p[0] + o[0], p[1] + o[1], p[2] + o[2]]);

// ---------------------------------------------------------------- paper look: the same plants as clay
// (shapes after the style lab's forage models; the anchor points above are shared, so fruit sits where it did)
const cleaf = (c, at, ang, len, o = {}) => c.leaf({ m: M(at[0], at[1], at[2], 0, -ang, 0.3, len * 1.25, len, len * 0.85), color: PAL.moss, top: PAL.mossLight, ...o });
function clayBody(c, id, ph) {
  switch (id) {
    case 'emberberry':
      c.sway(0.3, 0.6, 1.5, ph);
      for (const [k, tip] of EMBER_TIPS.entries()) { c.tube(stem(tip, 0.3), [0.022, 0.009], { color: PAL.bark, top: PAL.mossDark, sides: 3 }); cleaf(c, [tip[0] * 0.5, tip[1] * 0.5, tip[2] * 0.5], k * 2.1, 0.2); cleaf(c, [tip[0] * 0.8, tip[1] * 0.78, tip[2] * 0.8], k * 2.1 + 2.4, 0.15); }
      c.calm(); break;
    case 'dewdrop':
      c.sway(0.45, 0.9, 1.6, ph);
      for (const [k, b] of DEW_BLADES.entries()) c.tube(stem(b, 0.35, 4), [k ? 0.03 : 0.024, 0.005], { color: PAL.mossDark, top: PAL.mossLight, sides: 3 });
      c.calm(); break;
    case 'mossbulb':
      c.ball({ m: M(0, 0.04, 0, 0, 0.4, 0, 0.31, 0.13, 0.29), color: PAL.mossDark, top: PAL.moss, dome: 0.3 });
      c.sway(0.2, 0.4, 1.5, ph);
      for (const b of MOSS_BULBS) c.tube([[b[0] * 0.6, 0.08, b[2] * 0.6], [b[0], b[1] - 0.06, b[2]]], [0.02, 0.012], { color: PAL.moss, top: PAL.mossLight, sides: 4 });
      c.calm(); break;
    case 'moonpetal':
      c.sway(0.4, 0.8, 1.6, ph);
      c.tube(stem([0.04, 0.72, 0], 0.15, 4), [0.02, 0.011], { color: PAL.mossDark, top: PAL.mossLight, sides: 3 });
      cleaf(c, [0.02, 0.2, 0], 0.4, 0.22); cleaf(c, [0.03, 0.34, 0], 3.4, 0.18);
      c.calm(); break;
    case 'puffcap':
      c.lathe([[0.1, 0], [0.07, 0.14], [0.06, 0.3], [0.075, 0.38]], { color: mix(PAL.stem, PAL.cap, 0.3), top: PAL.stem, glow: 0.1, sides: 6 });
      break;
    case 'thornrose':
      c.sway(0.25, 0.65, 1.5, ph);
      for (const [k, tip] of THORN_CANES.entries()) {
        const p = stem(tip, k ? 0.6 : 0.2, 4); c.tube(p, [0.022, 0.01], { color: 0x5a4038, top: 0x7a6a50, sides: 3 });
        for (let i = 1; i < p.length - 1; i++) { const q = p[i], sd = i % 2 ? 1 : -1; c.tube([q, [q[0] + 0.06 * sd, q[1] + 0.05, q[2] - 0.035 * sd]], [0.012, 0.001], { color: 0xb07a7a, sides: 3 }); }
      }
      cleaf(c, [0.03, 0.4, 0.01], 0.9, 0.17); cleaf(c, [0.04, 0.48, 0.01], 3.8, 0.14);
      c.calm(); break;
    case 'firecress':
      c.sway(0.25, 0.3, 1.5, ph);
      for (const [k, tip] of CRESS_TIPS.entries()) { c.tube(stem(tip, 0.25), [0.016, 0.008], { color: PAL.mossDark, top: PAL.moss, sides: 3 }); cleaf(c, [tip[0] * 0.5, tip[1] * 0.45, tip[2] * 0.5], k * 1.7, 0.12); }
      c.calm(); break;
    case 'fiddlehead':
      c.sway(0.3, 0.75, 1.6, ph);
      for (const tip of FIDDLE_TIPS) c.tube(stem(tip, 0.12, 4), [0.026, 0.016], { color: PAL.mossDark, top: PAL.mossLight, sides: 4 });
      for (let k = 0; k < 4; k++) cleaf(c, [0, 0.04, 0], k * 1.6 + 0.3, 0.26, { bend: 0.3 });   // last year's fronds, flat round the foot
      c.calm(); break;
    case 'dozypoppy':
      c.sway(0.4, 0.8, 1.6, ph);
      c.tube(POPPY.stem, [0.018, 0.011], { color: PAL.mossDark, top: PAL.mossLight, sides: 3, curve: true });
      cleaf(c, [0.01, 0.12, 0], 2.6, 0.2); cleaf(c, [0.02, 0.24, 0], 0.4, 0.16);
      c.calm(); break;
    case 'bramblenut':
      c.sway(0.15, 0.45, 1.5, ph);
      for (const [k, tip] of NUT_CANES.entries()) {
        const p = stem(tip, 0.55, 4); c.tube(p, [0.02, 0.008], { color: 0x4a3530, top: 0x6a5040, sides: 3 });
        for (let i = 1; i < p.length - 1; i++) { const q = p[i], sd = (i + k) % 2 ? 1 : -1; c.tube([q, [q[0] + 0.05 * sd, q[1] + 0.04, q[2] - 0.03 * sd]], [0.011, 0.001], { color: 0xa08070, sides: 3 }); }
      }
      cleaf(c, [0.02, 0.2, 0.01], 1.2, 0.13); cleaf(c, [-0.02, 0.26, 0], 4.2, 0.12);
      c.calm(); break;
    case 'ambersap':
      c.at(M(0.02, 0.06, 0, 0, 0, -1.0), () => c.cyl(0.12, 0.075, { m: M(0, 0, 0, 0, 0, 0, 1, 0.58, 1), color: PAL.bark, top: PAL.barkTop, sides: 6 }));
      c.tube([[0, 0.05, 0], [-0.13, 0.03, 0.08], [-0.24, 0, 0.15]], [0.04, 0.012], { color: PAL.bark, sides: 4 });
      c.tube([[0.05, 0.05, 0], [-0.04, 0.03, -0.13], [-0.11, 0, -0.26]], [0.04, 0.012], { color: PAL.bark, sides: 4 });
      break;
  }
}
// the fruit, built in white-ish tones of its own colour so the material's tint can dull it while it is unripe
function clayFruit(c, id, color, bud) {
  const hi = mix(color, 0xffffff, 0.45);
  switch (id) {
    case 'emberberry':
      for (const tip of EMBER_TIPS) for (let k = 0; k < 3; k++) c.ball({ m: M(tip[0] + (k - 1) * 0.055, tip[1] - (k % 2) * 0.055, tip[2] + (k === 1 ? 0.045 : -0.02), 0, k, 0, 0.058), color, top: hi, glow: 0.6, lod: 0.3 });
      return 0.5;
    case 'dewdrop': { const tip = DEW_BLADES[0];
      c.lathe([[0, -0.1], [0.075, -0.05], [0.06, 0.03], [0, 0.13]], { m: M(tip[0] * 1.35, tip[1] - 0.04, tip[2], 0, 0, -0.3), color, top: 0xe6fbff, glow: [0.7, 0.35], sides: 6 });
      return 0.85; }
    case 'mossbulb':
      for (const [k, b] of MOSS_BULBS.entries()) c.ball({ m: M(b[0], b[1], b[2], 0, k, 0, 0.078, 0.105, 0.078), color: mix(color, 0x1c5c48, 0.35), top: hi, glow: [0.1, 0.55], lod: 0.8 });
      return 0.32;
    case 'moonpetal': { const o = [0.07, 0.74, 0];
      if (bud) { c.lathe([[0.02, 0], [0.055, 0.05], [0.04, 0.12], [0, 0.19]], { m: M(o[0], o[1] - 0.02, o[2]), color: mix(color, 0x8a86c8, 0.5), top: color, sides: 5 }); return 0.78; }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(o[0], o[1] + 0.03, o[2], 0, a, 0), M(0.12, 0.045, 0, 0, 0, 0.5, 0.12, 0.016, 0.06)), color: mix(color, 0x8a86c8, 0.45), top: hi, glow: [0.15, 0.55], lod: 0.5 }); }
      c.ball({ m: M(o[0], o[1] + 0.045, o[2], 0, 0, 0, 0.045, 0.035, 0.045), color: 0xfff2a8, glow: 1, lod: 0.5 });
      return 0.78; }
    case 'puffcap':
      c.ball({ m: M(0, 0.36, 0, 0, 0.3, 0, 0.29, 0.2, 0.29), dome: 0.12, color, top: hi, glow: [0.25, 0.5] });
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, r = 0.17; c.ball({ m: M(Math.cos(a) * r, 0.36 + 0.2 * Math.sqrt(1 - (r / 0.29) ** 2), Math.sin(a) * r, 0, 0, 0, 0.04, 0.02, 0.04), color: 0xfff6e0, glow: 0.9, lod: 0.3 }); }
      return 0.45;
    case 'thornrose': { const o = [THORN_CANES[0][0], THORN_CANES[0][1] + 0.02, THORN_CANES[0][2]];
      for (const [n, r, up, rot, tl] of [[5, 0.1, 0.03, 0, 0.75], [4, 0.055, 0.07, 0.6, 1.05]]) for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2;
        c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(o[0], o[1] + up, o[2], 0, a, 0), M(r, 0.02, 0, 0, 0, tl, 0.075, 0.016, 0.062)), color: mix(color, 0x5a1030, 0.4), top: hi, glow: [0.1, 0.4], lod: 0.5 }); }
      c.ball({ m: M(o[0], o[1] + 0.09, o[2], 0, 0, 0, 0.04, 0.055, 0.04), color, top: hi, glow: 0.5, lod: 0.5 });
      return 0.68; }
    case 'ambersap':
      c.lathe([[0, -0.12], [0.07, -0.06], [0.05, 0.03], [0, 0.1]], { m: M(0.33, 0.36, 0), color, top: hi, glow: [0.7, 0.4], sides: 6 });
      return 0.38;
    case 'firecress':   // round peppery leaves, two to a tip, and a speck of white flower in the middle
      for (const [k, tip] of CRESS_TIPS.entries()) for (let j = 0; j < 2; j++) c.ball({ m: M(tip[0] + (j ? 0.04 : -0.035), tip[1] + j * 0.02, tip[2] + (j ? -0.02 : 0.025), 0.3 * (j ? 1 : -1), k, 0, 0.06, 0.018, 0.055), color, top: hi, glow: [0.25, 0.6], lod: 0.3 });
      c.ball({ m: M(0, 0.3, 0, 0, 0, 0, 0.03), color: 0xfff6e8, glow: 0.8, lod: 0.3 });
      return 0.3;
    case 'fiddlehead':  // each stalk's tip curled up tight
      for (const [k, tip] of FIDDLE_TIPS.entries()) c.at(M(tip[0], tip[1], tip[2], 0, k * 2.1, 0), () => c.tube(curl(k ? 0.07 : 0.09), [0.032, 0.014], { color, top: hi, glow: [0.3, 0.55], sides: 4 }));
      return 0.74;
    case 'dozypoppy': { const h = POPPY.head;   // a cupped flower hanging its head, dark in the middle
      for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4;
        c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(h[0], h[1], h[2], 0, 0, -2.4), new THREE.Matrix4().multiplyMatrices(M(0, 0, 0, 0, a, 0), M(0.06, 0.05, 0, 0, 0, 0.7, 0.07, 0.016, 0.065))), color: mix(color, 0x2a2a70, 0.3), top: hi, glow: [0.15, 0.5], lod: 0.5 }); }
      c.ball({ m: M(h[0] + 0.02, h[1] - 0.03, h[2], 0, 0, 0, 0.032), color: 0x1a1830, lod: 0.3 });
      return 0.62; }
    case 'bramblenut':  // glossy nuts, each in a ragged husk cap
      for (const [k, n] of NUTS.entries()) {
        c.ball({ m: M(n[0], n[1], n[2], 0.2, k, 0.1, 0.055, 0.07, 0.055), color, top: hi, glow: [0.15, 0.45], lod: 0.6 });
        c.lathe([[0.065, 0], [0.06, 0.03], [0.01, 0.05]], { m: M(n[0], n[1] + 0.04, n[2], 0.2, k, 0.1), color: 0x6a5040, top: 0x8a7050, sides: 5 });
      }
      return 0.16;
  }
  return 0.5;
}
function makePaperFruit(id, color) {
  const root = new THREE.Group(); let haloY = 0.5;
  const open = clay(c => { haloY = clayFruit(c, id, color, false); }, { own: true }), bud = id === 'moonpetal' ? clay(c => clayFruit(c, id, color, true), { own: true }) : null;
  root.add(open); if (bud) root.add(bud);
  const h = halo(color, 1.1, 0.35); h.position.y = haloY; root.add(h);
  let beam = null;
  if (id === 'moonpetal') {   // its moonbeam: a faint shaft of light from above, as a tall glowing cut of tissue
    beam = clay(c => c.cyl(0.8, 0.35, { m: M(0, 0, 0, 0, 0, 0, 1, 7, 1), color: 0xcfd8ff, glow: 1, sides: 6 }), { own: true, opacity: 0.07 });
    beam.material.depthWrite = false; beam.renderOrder = 3; root.add(beam);
  }
  const mats = [open, bud].filter(Boolean).map(o => o.material);
  return {
    root, id,
    set({ grown, ripe, growth = 1, beam: lit = false }, time) {
      const s = grown ? 1 : 0.25 + 0.5 * growth;
      open.visible = (ripe || !bud) && (grown || growth > 0.05); if (bud) bud.visible = !ripe && (grown || growth > 0.05);
      for (const o of [open, bud]) if (o) o.scale.setScalar(s);
      // ripe: its own colour, glowing, gently pulsing; not ripe yet: dulled toward green-grey; growing back: dimmer still
      for (const m of mats) { if (ripe) { m.color.setScalar(1); m.flashK = 0; m.glow = 0.08 * Math.sin(time * 3 + root.position.x); } else { m.flash.copy(UNRIPE).multiplyScalar(grown ? 1.5 : 1.1); m.flashK = 0.72; m.glow = -1; } }
      h.visible = ripe; if (ripe) h.material.opacity = 0.28 + 0.1 * Math.sin(time * 2.4 + root.position.z);
      if (beam) beam.visible = lit;
    },
  };
}

export function addPlantBody(B, id, t) {
  if (PAPER.on) { B.clay(c => clayBody(c, id, ((t?.p?.[0] ?? 0) * 0.37 + (t?.p?.[2] ?? 0) * 0.61) % 1), t); return; }
  switch (id) {
    case 'emberberry':   // a little bush: three stems with a leaf each
      for (const [k, tip] of EMBER_TIPS.entries()) { B.line(stem(tip, 0.3), STEM, { t }); leaf(B, [tip[0] * 0.5, tip[1] * 0.5, tip[2] * 0.5], k * 2.1, 0.16, LEAF, t); }
      break;
    case 'dewdrop':      // a tuft of tall blades, the tallest bent over to hold the drop
      for (const b of DEW_BLADES) { const p = stem(b, 0.35, 4); B.line(p, LEAF, { t }); }
      break;
    case 'mossbulb': {   // a low mossy mound with short stalks
      const g = new THREE.IcosahedronGeometry(0.3, 0); g.scale(1, 0.35, 1);
      B.edges(g, 0x4f7a48, { p: [t.p[0], t.p[1] + 0.05, t.p[2]], r: t.r });
      for (const b of MOSS_BULBS) B.line([[b[0] * 0.6, 0.08, b[2] * 0.6], [b[0], b[1] - 0.08, b[2]]], STEM, { t });
      break;
    }
    case 'moonpetal':    // one slim stem with two leaves
      B.line(stem([0.04, 0.72, 0], 0.15, 4), STEM, { t }); leaf(B, [0.02, 0.22, 0], 0.4, 0.18, LEAF, t); leaf(B, [0.03, 0.36, 0], 3.4, 0.15, LEAF, t);
      break;
    case 'puffcap':      // a pale stalk
      B.edges(new THREE.CylinderGeometry(0.06, 0.09, 0.36, 5), CAPSTEM, { p: [t.p[0], t.p[1] + 0.18, t.p[2]], r: t.r });
      break;
    case 'thornrose':    // a little bramble: arching canes with thorn ticks along them
      for (const [k, tip] of THORN_CANES.entries()) {
        const p = stem(tip, k ? 0.6 : 0.2, 4); B.line(p, 0x6a5a48, { t });
        for (let i = 1; i < p.length - 1; i++) { const q = p[i], sd = i % 2 ? 1 : -1; B.line([q, [q[0] + 0.05 * sd, q[1] + 0.04, q[2] - 0.03 * sd]], 0x9a6a6a, { t }); }
      }
      leaf(B, [0.03, 0.4, 0.01], 0.9, 0.14, LEAF, t); leaf(B, [0.04, 0.48, 0.01], 3.8, 0.12, LEAF, t);
      break;
    case 'firecress':    // a low clump of stems
      for (const [k, tip] of CRESS_TIPS.entries()) { B.line(stem(tip, 0.25), STEM, { t }); leaf(B, [tip[0] * 0.5, tip[1] * 0.45, tip[2] * 0.5], k * 1.7, 0.1, LEAF, t); }
      break;
    case 'fiddlehead':   // tall fern stalks with flat fronds round the foot
      for (const tip of FIDDLE_TIPS) B.line(stem(tip, 0.12, 4), LEAF, { t });
      for (let k = 0; k < 4; k++) leaf(B, [0, 0.03, 0], k * 1.6 + 0.3, 0.22, LEAF, t);
      break;
    case 'dozypoppy':    // a stem that bends over at the top
      B.line(POPPY.stem, STEM, { t }); leaf(B, [0.01, 0.12, 0], 2.6, 0.16, LEAF, t); leaf(B, [0.02, 0.24, 0], 0.4, 0.13, LEAF, t);
      break;
    case 'bramblenut':   // short thorny canes
      for (const tip of NUT_CANES) { const p = stem(tip, 0.55, 4); B.line(p, 0x5a4a40, { t }); for (let i = 1; i < p.length - 1; i++) { const q = p[i], sd = i % 2 ? 1 : -1; B.line([q, [q[0] + 0.05 * sd, q[1] + 0.04, q[2] - 0.03 * sd]], 0x9a7a6a, { t }); } }
      break;
    case 'ambersap': {   // a broken root stub sticking out of the ground, with a couple of roots
      const g = new THREE.CylinderGeometry(0.07, 0.12, 0.55, 5); g.rotateZ(1.0); g.translate(0.16, 0.32, 0);
      B.edges(g, BARK, t);
      B.line([[0, 0.02, 0], [-0.22, 0, 0.14]], BARK, { t }); B.line([[0.05, 0.02, 0], [-0.1, 0, -0.24]], BARK, { t });
      break;
    }
  }
}

// A pantry portion (Moss 2026-12-20: "make pantry items isolated/simplified portions of the foraging models, not in jars"):
// what the forager brought home, on its own: the plant's ripe part with a scrap of its stem or leaf so it reads as a
// thing picked, sitting on a shelf. Clay in the paper look (its own mesh), the wire fruit otherwise. Not centred or
// sized: game/bar-ui.js fits each one into its slot on the shelf.
export function makePantryPortion(id, color) {
  if (!PAPER.on) { const f = makeFruit(id, color); f.set?.({ grown: true, ripe: true }, 0); return f.root; }
  const hi = mix(color, 0xffffff, 0.45), leafy = (c, x, y, z, a, k = 1) => c.ball({ m: M(x, y, z, 0.2, a, 0.6, 0.12 * k, 0.022 * k, 0.06 * k), color: LEAF, top: 0xb8d8a8, lod: 0.5 });
  return clay(c => {
    switch (id) {
      case 'emberberry':   // a sprig: five berries on two short stems, a leaf
        c.tube([[0, 0.3, 0], [0.04, 0.44, 0], [0.12, 0.52, 0.02]], [0.014, 0.01], { color: STEM, sides: 4 }); leafy(c, -0.08, 0.44, 0.02, 2.6);
        for (const [x, y, z] of [[0.1, 0.5, 0.05], [0.16, 0.44, -0.02], [0.04, 0.42, 0.08], [0.12, 0.38, 0.1], [0.2, 0.52, 0.06]]) c.ball({ m: M(x, y, z, 0, x * 9, 0, 0.065), color, top: hi, glow: 0.6, lod: 0.4 });
        break;
      case 'dewdrop':      // a fat drop cupped in a curled blade
        c.ball({ m: M(0, 0.33, 0, 0, 0.4, 0.15, 0.2, 0.03, 0.09), color: LEAF, top: 0xb8d8a8, lod: 0.5 });
        c.lathe([[0, -0.1], [0.09, -0.04], [0.07, 0.05], [0, 0.17]], { m: M(0.02, 0.46, 0, 0, 0, -0.15), color, top: 0xe6fbff, glow: [0.7, 0.35], sides: 7 });
        break;
      case 'firecress':    // a sprig of round peppery leaves, a speck of flower
        c.tube([[0, 0.28, 0], [0.02, 0.42, 0]], [0.012, 0.009], { color: STEM, sides: 4 });
        for (const [k, [x, y, z]] of [[-0.08, 0.4, 0.02], [0.09, 0.44, -0.01], [-0.02, 0.5, 0.05], [0.06, 0.36, 0.06]].entries()) c.ball({ m: M(x, y, z, 0.4, k * 1.7, 0.3, 0.075, 0.02, 0.065), color, top: hi, glow: [0.25, 0.6], lod: 0.4 });
        c.ball({ m: M(0.02, 0.53, 0.02, 0, 0, 0, 0.032), color: 0xfff6e8, glow: 0.8, lod: 0.3 });
        break;
      case 'fiddlehead':   // one curled tip on a stub of stalk
        c.tube([[0, 0.2, 0], [0.01, 0.36, 0], [0, 0.46, 0]], [0.026, 0.022], { color: mix(color, STEM, 0.5), sides: 5 });
        c.at(M(0, 0.46, 0, 0, 0.2, 0, 1.6, 1.6, 1.6), () => c.tube(curl(0.09), [0.032, 0.014], { color, top: hi, glow: [0.3, 0.55], sides: 5 }));
        break;
      case 'dozypoppy': {  // the nodding flower on its bent stub of stem
        c.tube([[0.02, 0.22, 0], [0.04, 0.42, 0], [0.12, 0.52, 0], [0.2, 0.48, 0]], [0.016, 0.012], { color: STEM, sides: 4 });
        const h = [0.21, 0.44, 0];
        for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4;
          c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(h[0], h[1], h[2], 0, 0, -2.4), new THREE.Matrix4().multiplyMatrices(M(0, 0, 0, 0, a, 0), M(0.08, 0.06, 0, 0, 0, 0.7, 0.09, 0.02, 0.085))), color: mix(color, 0x2a2a70, 0.3), top: hi, glow: [0.15, 0.5], lod: 0.5 }); }
        c.ball({ m: M(h[0] + 0.02, h[1] - 0.04, h[2], 0, 0, 0, 0.04), color: 0x1a1830, lod: 0.3 });
        break; }
      case 'starmoth':     // a pinch of moth dust: a little heap of glowing motes, a wing scale on top
        for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.03 + (k % 3) * 0.045; c.ball({ m: M(Math.cos(a) * r, 0.3 + (2 - (k % 3)) * 0.035, Math.sin(a) * r, 0, 0, 0, 0.035), color, top: 0xffffff, glow: 1, lod: 0.3 }); }
        for (const sd of [-1, 1]) c.ball({ m: M(sd * 0.07, 0.43, 0, 0, 0, sd * 0.5, 0.08, 0.012, 0.05), color: mix(color, 0xffffff, 0.3), top: 0xffffff, glow: 0.7, lod: 0.4 });
        break;
      case 'puffcap':      // the cap on a short stalk
        c.cyl(0.07, 0.05, { m: M(0, 0.1, 0, 0, 0, 0, 1, 0.26, 1), color: CAPSTEM, sides: 6 });
        clayFruit(c, id, color, false); break;
      case 'mossbulb':     // the bulbs on a pad of moss
        c.ball({ m: M(0, 0.26, 0, 0, 0, 0, 0.2, 0.06, 0.16), color: 0x4f7a48, top: 0x6f9a60, lod: 0.5 });
        clayFruit(c, id, color, false); break;
      case 'thornrose':    // the bloom on a thorny stub
        c.tube([[THORN_CANES[0][0], 0.42, THORN_CANES[0][2]], [THORN_CANES[0][0], 0.63, THORN_CANES[0][2]]], [0.014, 0.012], { color: 0x6a5a48, sides: 4 });
        leafy(c, THORN_CANES[0][0] - 0.07, 0.52, THORN_CANES[0][2], 2.8, 0.8);
        clayFruit(c, id, color, false); break;
      default: clayFruit(c, id, color, false);
    }
  }, { own: true });
}

// the fruit: what ripens. Built from a batch too (lines only), so each is one draw plus its halo when ripe.
export function makeFruit(id, color) {
  if (PAPER.on) return makePaperFruit(id, color);
  const root = new THREE.Group(), B = makeBatch(), B2 = id === 'moonpetal' ? makeBatch() : null;
  let haloY = 0.5;
  switch (id) {
    case 'emberberry':
      for (const tip of EMBER_TIPS) for (let k = 0; k < 3; k++) B.edges(new THREE.OctahedronGeometry(0.055, 0), color, { p: [tip[0] + (k - 1) * 0.05, tip[1] - (k % 2) * 0.05, tip[2] + (k === 1 ? 0.04 : -0.02)] });
      haloY = 0.5; break;
    case 'dewdrop': {
      const pts = [new THREE.Vector2(0, -0.1), new THREE.Vector2(0.075, -0.05), new THREE.Vector2(0.06, 0.03), new THREE.Vector2(0, 0.12)];
      const tip = DEW_BLADES[0], g = new THREE.LatheGeometry(pts, 6); B.edges(g, color, { p: [tip[0] * 1.35, tip[1] - 0.04, tip[2]], r: [0, 0, -0.3] });
      haloY = 0.85; break;
    }
    case 'mossbulb':
      for (const b of MOSS_BULBS) { const g = new THREE.IcosahedronGeometry(0.075, 0); g.scale(1, 1.35, 1); B.edges(g, color, { p: b }); }
      haloY = 0.32; break;
    case 'moonpetal': {   // B = the open flower, B2 = the shut bud
      const c = [0.07, 0.74, 0];
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, r = 0.2;
        B.line([c, [c[0] + Math.cos(a - 0.35) * r * 0.55, c[1] + 0.06, c[2] + Math.sin(a - 0.35) * r * 0.55], [c[0] + Math.cos(a) * r, c[1] + 0.1, c[2] + Math.sin(a) * r], [c[0] + Math.cos(a + 0.35) * r * 0.55, c[1] + 0.06, c[2] + Math.sin(a + 0.35) * r * 0.55], c], color); }
      B.edges(new THREE.OctahedronGeometry(0.035, 0), 0xfff2a8, { p: [c[0], c[1] + 0.04, c[2]] });
      const bud = new THREE.ConeGeometry(0.05, 0.16, 5); B2.edges(bud, color, { p: [c[0], c[1] + 0.06, c[2]] });
      haloY = 0.78; break;
    }
    case 'puffcap': {
      const g = new THREE.SphereGeometry(0.28, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.7, 1);
      B.edges(g, color, { p: [0, 0.34, 0] });
      for (const [x, z] of [[0.1, 0.05], [-0.08, 0.1], [0.02, -0.12], [-0.12, -0.05]]) B.line([[x, 0.5 - Math.hypot(x, z) * 0.6, z], [x, 0.53 - Math.hypot(x, z) * 0.6, z]], 0xffffff);
      haloY = 0.45; break;
    }
    case 'thornrose': {   // a cupped bloom: two rings of petals round a bud
      const c = [THORN_CANES[0][0], THORN_CANES[0][1] + 0.02, THORN_CANES[0][2]];
      for (const [n, r, up, rot] of [[5, 0.13, 0.03, 0], [4, 0.075, 0.07, 0.6]]) for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2, a2 = a + Math.PI * 2 / n;
        B.line([[c[0] + Math.cos(a) * r * 0.3, c[1], c[2] + Math.sin(a) * r * 0.3], [c[0] + Math.cos(a) * r, c[1] + up, c[2] + Math.sin(a) * r], [c[0] + Math.cos((a + a2) / 2) * r * 1.1, c[1] + up + 0.03, c[2] + Math.sin((a + a2) / 2) * r * 1.1], [c[0] + Math.cos(a2) * r, c[1] + up, c[2] + Math.sin(a2) * r]], color); }
      B.edges(new THREE.ConeGeometry(0.04, 0.09, 5), color, { p: [c[0], c[1] + 0.08, c[2]] });
      haloY = 0.68; break;
    }
    case 'ambersap': {
      const pts = [new THREE.Vector2(0, -0.12), new THREE.Vector2(0.07, -0.06), new THREE.Vector2(0.05, 0.03), new THREE.Vector2(0, 0.1)];
      B.edges(new THREE.LatheGeometry(pts, 6), color, { p: [0.33, 0.36, 0] });
      haloY = 0.38; break;
    }
    case 'firecress':
      for (const tip of CRESS_TIPS) B.edges(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 6), color, { p: tip });
      haloY = 0.3; break;
    case 'fiddlehead':
      for (const [k, tip] of FIDDLE_TIPS.entries()) { const a = k * 2.1, c = Math.cos(a), s = Math.sin(a); B.line(curl(k ? 0.07 : 0.09).map(q => [tip[0] + q[0] * c, tip[1] + q[1], tip[2] - q[0] * s]), color); }
      haloY = 0.74; break;
    case 'dozypoppy': { const h = POPPY.head, g = new THREE.SphereGeometry(0.08, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI); B.edges(g, color, { p: [h[0], h[1] + 0.04, h[2]] });
      haloY = 0.62; break; }
    case 'bramblenut':
      for (const n of NUTS) B.edges(new THREE.OctahedronGeometry(0.06, 0), color, { p: n });
      haloY = 0.16; break;
  }
  const open = B.build(), bud = B2 ? B2.build() : null;
  root.add(open); if (bud) root.add(bud);
  const mats = [open, bud].filter(Boolean).map(o => o.userData.lines.material);
  for (const m of mats) m.transparent = true;
  const h = halo(color, 1.1, 0.35); h.position.y = haloY; root.add(h);
  // a moonlit plant's moonbeam: a faint shaft of light from above
  let beam = null;
  if (id === 'moonpetal') {
    const bg = new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.35, 0.8, 7, 6, 1, true));
    beam = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 3.5; root.add(beam);
  }
  const dim = new THREE.Color();
  return {
    root, id,
    // grown: fruit has grown back; ripe: pickable now; growth 0..1 while growing back; beam: its moonbeam is on
    set({ grown, ripe, growth = 1, beam: lit = false }, time) {
      const s = grown ? 1 : 0.25 + 0.5 * growth;
      open.visible = ripe || !bud; if (bud) bud.visible = !open.visible;
      for (const o of [open, bud]) if (o) o.scale.setScalar(s);
      // ripe: its own colour, gently pulsing; not ripe yet: a dull green-grey; growing back: dimmer still
      if (ripe) dim.setScalar(0.85 + 0.15 * Math.sin(time * 3 + root.position.x)); else dim.copy(UNRIPE).multiplyScalar(grown ? 1 : 0.6);
      for (const m of mats) { m.color.copy(dim); m.opacity = grown || growth > 0.05 ? 1 : 0; }
      h.visible = ripe; if (ripe) h.material.opacity = 0.28 + 0.1 * Math.sin(time * 2.4 + root.position.z);
      if (beam) beam.visible = lit;
    },
  };
}

// one-off: a whole plant (body + fruit) for the viewer or a test page
export function makePlant(id, color) {
  const B = makeBatch(); addPlantBody(B, id, { p: [0, 0, 0], r: [0, 0, 0] });
  const g = new THREE.Group(), f = makeFruit(id, color); g.add(B.build(), f.root);
  return { root: g, fruit: f };
}
