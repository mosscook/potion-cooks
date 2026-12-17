// Swarm nests (sim/waves.js; Moss 2026-12-17: show where waves will start, so a family can scout them): a low dark
// mound ringed with thorny stalks that curl in over a hollow, and the pods the next wave's nest shows in its hollow,
// one per spirit that will come out, in the colour of the drink it will want. Clay models (art/claymesh.js), each with
// its own material so the game can light one up (material.glow) or fade it.
//
//   nestModel(r, seed, { spent })   the nest, centred on its spot, ground at y 0 (spent: hatched, stalks splayed grey)
//   podModel(r, pods, drinks, cost) pods = [{ kind, want }], drinks = content.drinks, cost = balance.waves.cost (size)
import * as THREE from 'three';
import { clay, M } from './claymesh.js';

// the nest itself: a dome of dark earth with a ring of curled stalks, centred on its spot, ground at y 0
export function nestModel(r, seed = 1, o = {}) {
  return clay(c => {
    const R = (i, k) => (Math.sin(seed * 12.9898 + i * 78.233 + k * 3.1) * 43758.5453) % 1;
    c.ball({ m: M(0, 0.05, 0, 0, seed, 0, r * 0.95, r * 0.32, r * 0.95), color: 0x241c30, top: 0x4a3a5e, dome: 0.1, lod: 0.8 });
    c.ball({ m: M(0, 0.38 * r * 0.33, 0, 0, seed * 2, 0, r * 0.55, r * 0.14, r * 0.55), color: 0x120e18, top: 0x2c2238, dome: 0.1, lod: 0.6 });   // the hollow the pods sit in
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.3 * Math.abs(R(i, 1))) / n * Math.PI * 2, h = r * (0.95 + 0.4 * Math.abs(R(i, 2))), out = r * 0.92;
      const lean = o.spent ? 1.6 : 0.45;   // a spent nest's stalks splay out; a live one's curl in over the hollow
      const pts = [[Math.sin(a) * out, 0, Math.cos(a) * out], [Math.sin(a) * out * 1.05, h * 0.45, Math.cos(a) * out * 1.05],
        [Math.sin(a) * out * (1 - lean * 0.3), h * 0.85, Math.cos(a) * out * (1 - lean * 0.3)], [Math.sin(a) * out * (1 - lean * 0.75), h, Math.cos(a) * out * (1 - lean * 0.75)]];
      c.tube(pts, [0.16, 0.03], { curve: true, sides: 4, color: o.spent ? 0x3a3540 : 0x2a2236, top: o.spent ? 0x6a6470 : 0x7a62a0, glow: o.spent ? 0 : [0, 0.25] });
      if (!o.spent) c.ball({ m: M(pts[1][0] * 1.04, pts[1][1], pts[1][2] * 1.04, 0, a, 0.6, 0.09, 0.22, 0.09), color: 0x2a2236, top: 0x8f76c4, lod: 0.3 });   // a thorn
    }
  }, { own: true });
}

// the pods of the next wave: [{ kind, want }] -> one mesh, in the hollow; cost picks the size
export function podModel(r, pods, drinks, cost) {
  return clay(c => {
    pods.forEach(({ kind, want }, i) => {
      const a = i * 2.39996, d = r * 0.6 * Math.sqrt((i + 0.5) / Math.max(pods.length, 1)), s = 0.26 + 0.09 * (cost[kind] ?? 1);
      const col = drinks[want]?.color ?? 0xffffff;
      c.ball({ m: M(Math.sin(a) * d, 0.16 * r + s * 1.1, Math.cos(a) * d, 0.12 * Math.sin(a), a, 0.12 * Math.cos(a), s, s * 1.5, s), color: new THREE.Color(col).multiplyScalar(0.5).getHex(), top: col, glow: [0.35, 0.85], lod: 0.6 });   // an egg
    });
  }, { own: true });
}

