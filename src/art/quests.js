// Trinket quests (sim/quests.js): the trinkets the travellers lose and swap, and the little camp each traveller keeps
// beside the path. Paper look: clay models (one draw each) and tissue halos.
//
//   makeTrinket(id, color)   a trinket lying on the ground, about 0.3 across (a Waiter is about 0.7 tall):
//                            { root, set({ reveal }, time, dt), take(), dispose() }. reveal 0..1 fades it in with its
//                            glint; take() lifts it, spins it and shrinks it away.
//   trinketMesh(id, color)   just the model (for the wish over a traveller's head, the viewer, the guide)
//   makeCamp(color)          a traveller's camp: a crooked stick with a lantern hanging off it and a little woven mat
//                            to sit on: { root, set({ lit, hush }, time, dt), dispose() }. hush dims the lantern while
//                            a Beast is close.
//   makeWish(id, color)      the trinket a traveller is after, small, turning over their head in a tissue bubble:
//                            { root, set({ show, done }, time, dt), dispose() }
//   TRINKET_IDS              every trinket with a model
// Everything here is visual.
import * as THREE from 'three';
import { halo } from './assets.js';
import { clay, M, PAL } from './claymesh.js';

export const QUEST_LOOK = { glint: 0xfff1cc, lantern: 0xffd98a, mat: 0x8a5a7a, matTop: 0xc48aa8, stick: PAL.bark, stickTop: PAL.barkTop, bubble: 0xe9f3f1 };
const TAU = Math.PI * 2;
const dim = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

// ---------------------------------------------------------------- the trinkets (each centred, sitting on y = 0)
const BUILD = {
  marble: (c, col) => { c.ball({ m: M(0, 0.08, 0, 0, 0, 0, 0.08), color: dim(col, 0.7), top: col, glow: 0.35 }); c.ball({ m: M(0.03, 0.11, 0.03, 0, 0, 0, 0.022), color: 0xffffff, glow: 0.9, lod: 0.3 }); },
  button: (c, col) => {
    c.lathe([[0, 0], [0.1, 0], [0.11, 0.02], [0.09, 0.035], [0, 0.03]], { color: dim(col, 0.6), top: col, sides: 8 });
    for (const [x, z] of [[-0.03, -0.03], [0.03, -0.03], [-0.03, 0.03], [0.03, 0.03]]) c.ball({ m: M(x, 0.035, z, 0, 0, 0, 0.014, 0.006, 0.014), color: 0x1a1210, lod: 0.3 });
  },
  specs: (c, col) => {
    for (const s of [-1, 1]) {
      const ring = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU; ring.push([s * 0.07 + Math.cos(a) * 0.05, 0.06 + Math.sin(a) * 0.05, 0]); }
      c.tube(ring, 0.009, { color: PAL.steel, top: PAL.steelTop, sides: 3 });
      c.ball({ m: M(s * 0.07, 0.06, 0, 0, 0, 0, 0.045, 0.045, 0.008), color: dim(col, 0.8), top: col, glow: 0.4, lod: 0.5 });
      c.tube([[s * 0.12, 0.07, 0], [s * 0.13, 0.07, -0.1], [s * 0.12, 0.03, -0.14]], 0.007, { color: PAL.steel, sides: 3 });
    }
    c.tube([[-0.02, 0.08, 0], [0, 0.09, 0], [0.02, 0.08, 0]], 0.008, { color: PAL.steel, sides: 3 });
  },
  bobber: (c, col) => {
    c.ball({ m: M(0, 0.1, 0, 0, 0, 0, 0.07), color: dim(col, 0.7), top: col });
    c.ball({ m: M(0, 0.045, 0, 0, 0, 0, 0.065, 0.04, 0.065), color: PAL.cream, top: 0xffffff, lod: 0.6 });
    c.tube([[0, 0.16, 0], [0, 0.24, 0]], 0.008, { color: PAL.cork, sides: 3 });
  },
  bell: (c, col) => {
    c.lathe([[0.1, 0], [0.095, 0.02], [0.07, 0.07], [0.055, 0.13], [0.03, 0.16], [0, 0.165]], { color: dim(col, 0.55), top: col, sides: 8, glow: [0, 0.25] });
    c.ball({ m: M(0, 0.01, 0, 0, 0, 0, 0.025), color: PAL.rune, glow: 0.6, lod: 0.3 });
    c.tube([[-0.025, 0.16, 0], [0, 0.2, 0], [0.025, 0.16, 0]], 0.008, { color: PAL.steelTop, sides: 3 });
  },
  horn: (c, col) => {   // a snail shell blown like a horn: a coil of shrinking beads and a flared mouth
    for (let i = 0; i < 9; i++) { const u = i / 8, a = u * TAU * 1.3, r = 0.075 * (1 - u * 0.7); c.ball({ m: M(Math.cos(a) * r, 0.07 + u * 0.05, Math.sin(a) * r, 0, a, 0, 0.055 * (1 - u * 0.6)), color: dim(col, 0.6), top: col, lod: 0.5 }); }
    c.lathe([[0.02, 0], [0.04, 0.04], [0.07, 0.07]], { m: M(0.08, 0.07, 0, 0, 0, -Math.PI / 2), color: dim(col, 0.7), top: PAL.cream, sides: 6 });
  },
  key: (c, col) => {
    c.ball({ m: M(-0.09, 0.03, 0, 0, 0, 0, 0.055, 0.03, 0.055), color: dim(col, 0.6), top: col, lod: 0.6 });   // the acorn-cap bow
    c.ball({ m: M(-0.09, 0.05, 0, 0, 0, 0, 0.022), color: 0x1a1210, lod: 0.3 });
    c.tube([[-0.04, 0.03, 0], [0.12, 0.03, 0]], 0.014, { color: dim(col, 0.8), sides: 4 });
    c.tube([[0.08, 0.03, 0], [0.08, 0.03, 0.04]], 0.012, { color: dim(col, 0.8), sides: 3 });
    c.tube([[0.115, 0.03, 0], [0.115, 0.03, 0.05]], 0.012, { color: dim(col, 0.8), sides: 3 });
  },
  scarf: (c, col) => {   // a soft ribbon of moth silk, curled on the ground
    const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10, a = u * TAU * 0.9; pts.push([Math.cos(a) * (0.11 - u * 0.04), 0.025 + Math.sin(u * 9) * 0.012, Math.sin(a) * (0.11 - u * 0.04)]); }
    c.tube(pts, 0.03, { color: dim(col, 0.65), top: col, sides: 4, curve: true, glow: 0.15 });
  },
  seed: (c, col) => {   // a star seed: five points round a bright heart
    c.ball({ m: M(0, 0.07, 0, 0, 0, 0, 0.045), color: col, glow: 0.9, lod: 0.6 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.ball({ m: M(Math.cos(a) * 0.06, 0.07, Math.sin(a) * 0.06, 0, -a, 0, 0.05, 0.02, 0.02), color: col, glow: 0.7, lod: 0.4 }); }
  },
};
export const TRINKET_IDS = Object.keys(BUILD);
export function trinketMesh(id, color = 0xffffff, o = {}) { return clay(c => (BUILD[id] || BUILD.marble)(c, color), { own: true, ...o }); }

export function makeTrinket(id, color) {
  const outer = new THREE.Group(), root = new THREE.Group(); outer.add(root); outer.name = 'trinket:' + id; root.scale.setScalar(1.6);   // big enough to spot in the low-res picture
  const mesh = trinketMesh(id, color); mesh.material.transparent = true; mesh.rotation.y = (id.length * 1.7) % TAU; root.add(mesh);
  const glint = halo(QUEST_LOOK.glint, 0.5, 0); glint.position.y = 0.12; root.add(glint);
  let rev = 0, takeT = -1;
  const api = { root: outer, mesh };
  api.set = ({ reveal = 0 }, time, dt) => {
    rev += (reveal - rev) * Math.min(1, dt * 5);
    if (takeT >= 0) {   // picked up: up it hops, turning, and shrinks away
      takeT += dt; const u = Math.min(1, takeT / 0.55);
      root.position.y = u * 0.7; root.rotation.y = u * TAU; root.scale.setScalar(1.6 * Math.max(0.01, 1 - u * u));
      glint.material.opacity = 0.9 * (1 - u); outer.visible = u < 1; return;
    }
    outer.visible = rev > 0.02;
    mesh.material.opacity = rev;
    // a twinkle that catches the eye: brighter now and then
    const tw = Math.max(0, Math.sin(time * 2.3 + id.length)) ** 6;
    glint.material.opacity = rev * (0.3 + 0.55 * tw); glint.scale.setScalar(0.5 + tw * 0.45);
    root.position.y = 0.01 + Math.sin(time * 1.6) * 0.008;
  };
  api.take = () => { takeT = 0; };
  api.dispose = () => { mesh.geometry.dispose(); mesh.material.dispose(); };
  return api;
}

// ---------------------------------------------------------------- a traveller's camp
export function makeCamp(color = 0xffd98a) {
  const L = QUEST_LOOK, root = new THREE.Group(); root.name = 'questCamp';
  const body = clay(c => {
    // a woven mat to sit on
    c.ball({ m: M(0, 0.01, 0, 0, 0.4, 0, 0.42, 0.012, 0.32), color: dim(color, 0.45), top: dim(color, 0.7), lod: 0.6 });
    for (let i = 0; i < 4; i++) c.ball({ m: M(-0.3 + i * 0.2, 0.022, 0, 0, 0.4, 0, 0.03, 0.006, 0.3), color: dim(color, 0.85), lod: 0.3 });
    // a bundle on a stick, leaning on the lantern pole
    c.ball({ m: M(-0.55, 0.12, 0.25, 0.3, 0.6, 0.2, 0.13, 0.11, 0.12), color: L.mat, top: L.matTop, lod: 0.6 });
    // the crooked lantern pole, bending over at the top
    c.tube([[0.5, 0, -0.1], [0.52, 0.4, -0.12], [0.47, 0.8, -0.1], [0.38, 1.0, -0.08], [0.26, 1.06, -0.06]], [0.03, 0.018], { color: L.stick, top: L.stickTop, sides: 4 });
    c.tube([[0.27, 1.05, -0.06], [0.27, 0.92, -0.06]], 0.006, { color: PAL.cream, sides: 3 });
    // the lantern: a little paper cage round a warm light
    c.lathe([[0.0, 0], [0.06, 0.02], [0.07, 0.08], [0.05, 0.14], [0.0, 0.15]], { m: M(0.27, 0.76, -0.06), color: dim(L.lantern, 0.7), top: L.lantern, glow: [0.6, 0.9], sides: 6 });
  }, { own: true });
  root.add(body);
  const light = halo(L.lantern, 0.75, 0.35); light.position.set(0.27, 0.84, -0.06); root.add(light);
  let k = 1;
  return {
    root,
    set({ lit = true, hush = 0 }, time, dt) {
      const want = lit ? 1 - hush * 0.7 : 0.15; k += (want - k) * Math.min(1, dt * 4);
      light.material.opacity = k * (0.32 + 0.05 * Math.sin(time * 3.1) + 0.03 * Math.sin(time * 7.3));
      body.material.glow = k * 0.1;
    },
    dispose() { body.geometry.dispose(); body.material.dispose(); },
  };
}

// ---------------------------------------------------------------- the wish over a traveller's head
export function makeWish(id, color) {
  const root = new THREE.Group(), bob = new THREE.Group(); root.name = 'questWish:' + id; root.add(bob);   // the caller places root; bob bobs
  const bubble = halo(QUEST_LOOK.bubble, 0.55, 0.2); bob.add(bubble);
  const spin = new THREE.Group(); bob.add(spin);
  const mesh = trinketMesh(id, color); mesh.material.transparent = true; mesh.position.y = -0.08; mesh.scale.setScalar(1.1); spin.add(mesh);
  let k = 0, pop = -1;
  return {
    root,
    set({ show = true, done = false }, time, dt) {
      if (done && pop < 0 && k > 0.1) pop = 0;
      if (pop >= 0) { pop += dt; const u = Math.min(1, pop / 0.5); root.scale.setScalar(1 + u * 0.8); mesh.material.opacity = bubble.material.opacity = (1 - u) * 0.8; root.visible = u < 1; if (u >= 1) k = 0; return; }
      k += ((show && !done ? 1 : 0) - k) * Math.min(1, dt * 4);
      root.visible = k > 0.02; root.scale.setScalar(0.6 + 0.4 * k);
      bob.position.y = Math.sin(time * 2) * 0.04;
      spin.rotation.y = time * 1.4;
      mesh.material.opacity = k; bubble.material.opacity = k * 0.22;
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}
