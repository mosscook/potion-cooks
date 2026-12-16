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

const UNRIPE = new THREE.Color(0.3, 0.42, 0.34);
const STEM = 0x5f7c6a, LEAF = 0x7ea58c, BARK = 0x8a7258, CAPSTEM = 0xb7c4d6;
export const PLANT_IDS = ['emberberry', 'dewdrop', 'mossbulb', 'moonpetal', 'puffcap', 'ambersap', 'thornrose'];

// a gently bent stem from the ground to tip, as a few straight bones
const stem = (tip, bend = 0.25, n = 3) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([tip[0] * t + Math.sin(t * Math.PI) * bend * tip[0], tip[1] * t, tip[2] * t + Math.sin(t * Math.PI) * bend * tip[2]]); } return out; };
const leaf = (B, at, ang, len, color, t) => { const c = Math.cos(ang), s = Math.sin(ang), w = len * 0.35;
  B.line([at, [at[0] + c * len * 0.5 - s * w, at[1] + len * 0.25, at[2] + s * len * 0.5 + c * w], [at[0] + c * len, at[1] + len * 0.1, at[2] + s * len], [at[0] + c * len * 0.5 + s * w, at[1] - len * 0.05, at[2] + s * len * 0.5 - c * w], at], color, { t }); };
const EMBER_TIPS = [[-0.16, 0.5, 0.06], [0.14, 0.58, -0.05], [0.02, 0.44, 0.17]];
const DEW_BLADES = [[0.12, 0.9, 0.02], [-0.1, 0.7, 0.08], [0.04, 0.6, -0.12], [-0.16, 0.5, -0.06], [0.18, 0.45, 0.12]];
const MOSS_BULBS = [[-0.1, 0.32, 0.04], [0.09, 0.38, -0.05], [0.02, 0.28, 0.12]];
const THORN_CANES = [[0.05, 0.62, 0.02], [-0.3, 0.34, 0.12], [0.26, 0.3, -0.18], [-0.05, 0.28, -0.3]];   // the first holds the rose

export function addPlantBody(B, id, t) {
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
    case 'ambersap': {   // a broken root stub sticking out of the ground, with a couple of roots
      const g = new THREE.CylinderGeometry(0.07, 0.12, 0.55, 5); g.rotateZ(1.0); g.translate(0.16, 0.32, 0);
      B.edges(g, BARK, t);
      B.line([[0, 0.02, 0], [-0.22, 0, 0.14]], BARK, { t }); B.line([[0.05, 0.02, 0], [-0.1, 0, -0.24]], BARK, { t });
      break;
    }
  }
}

// the fruit: what ripens. Built from a batch too (lines only), so each is one draw plus its halo when ripe.
export function makeFruit(id, color) {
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
