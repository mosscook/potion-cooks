// Pets (content/pets.js, sim/pets.js): the little critters that tag along after a spirit. Paper look: each pet is a
// couple of clay meshes (one draw each) moved and squashed as a whole, with flapping wings as meshes of their own and
// a tissue halo for the ones that glow. Built in "spirit units": a player's spirit is about 1 tall, a pet about 0.3 to
// 0.45, drawn PET_K times that; each view scales the root to its spirits (game/pets.js).
//
//   makePet(id)        { root, id, move, set({ speed, hurry, sit, air }, time, dt), dispose() }. The caller moves and
//                      turns root (x, z, heading: the model looks along +z); set() animates the rest: the hop, the bob
//                      of a flyer at its height, the wings, the blink, the pillpup rolling up into a ball when it
//                      hurries. speed: how fast it goes (spirit units a second), hurry: it is catching up, sit: it has
//                      stopped by you, air: how high a flyer flies (0..1 of its usual height, 0 = landed)
//   petMesh(id)        the pet standing still, as one group (shop portraits, the guide, the viewer)
//   MOVES              how each kind of mover gets about: alt (its usual height, in the model's own units: x PET_K
//                      beside a spirit), pace (its walking speed, spirit units a second), fly (it flies, so it may cut
//                      over things)
//   PET_LOOK           its colours
// Everything here is visual.
import * as THREE from 'three';
import { halo } from './assets.js';
import { clay, M, PAL, sharedClay } from './claymesh.js';
import { EYE_DARK } from './clay-spirit.js';
import { PETS } from '../content/pets.js';

const TAU = Math.PI * 2;
// how big a pet is drawn beside a spirit: its spirit units times this (every view: game/pets.js makePetPack's scale)
export const PET_K = 1.3;
export const MOVES = {
  hover: { alt: 0.5, pace: 2.6, fly: true },
  drift: { alt: 0.38, pace: 1.7, fly: true },
  glide: { alt: 0, pace: 1.5 },
  hop: { alt: 0, pace: 2.3 },
  scurry: { alt: 0, pace: 2.4 },
  flutter: { alt: 0.46, pace: 2.4, fly: true },
  orbit: { alt: 0.72, pace: 3.2, fly: true },
};
export const PET_LOOK = {
  eye: EYE_DARK, wing: 0xe9f3f1,
  firefly: { body: 0x3d3166, bodyTop: 0x5a4688, lamp: 0xffb84a, lampTop: 0xfff0a0, halo: 0xffd86b },
  puffball: { fluff: 0xd8ccf4, fluffTop: 0xffffff, seed: 0x8a6a4a, seedTop: 0xc49a6c, halo: 0xf3f0ff },
  mossling: { moss: PAL.mossDark, mossTop: PAL.mossLight, cap: 0xd2464a, capTop: 0xff7a6a, spot: 0xfff1cc },
  snailing: { body: 0x7fb8a8, bodyTop: 0xd8f5e8, shell: 0xc4643c, shellTop: 0xffc07a },
  pillpup: { shell: 0x6874a8, shellTop: 0xbac8f2, belly: 0x3d3166 },
  mothkit: { fur: 0xe2bf94, furTop: 0xfff1cc, wing: 0x8c6ad0, wingTop: 0xe8dcff, spot: 0x3d3166, halo: 0xc49bff },
  emberkin: { low: 0xff6a2a, top: 0xffe08a, halo: 0xffa040 },
};
const L = PET_LOOK;
const moveOf = id => PETS.list.find(p => p.id === id)?.move || 'hop';

// two little dark eye spots on the front of a round face (centre cx, cy, cz; radius r of the face; spread apart)
function eyes(c, cx, cy, cz, r, spread = 0.38, size = 0.16) {
  for (const s of [-1, 1]) {
    const a = s * spread, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    c.ball({ m: M(x, cy, z, 0, a, 0, r * size, r * size * 1.25, r * size * 0.6), color: L.eye, lod: 0.3 });
  }
}

// ---------------------------------------------------------------- the models (each faces +z, feet on y = 0)
// a model is { parts: { name: mesh | group }, glow?: { color, size, y, z } } built from clay shapes
const BUILD = {
  // a firefly: a dark little bug with a big glowing lamp of a tail, fast pale wings, feelers
  firefly() {
    const F = L.firefly;
    const body = clay(c => {
      c.ball({ m: M(0, 0, 0.06, 0, 0, 0, 0.05, 0.048, 0.05), color: F.body, top: F.bodyTop });         // head
      c.ball({ m: M(0, 0.005, 0, 0, 0, 0, 0.055, 0.05, 0.06), color: F.body, top: F.bodyTop });        // thorax
      for (const s of [-1, 1]) c.tube([[s * 0.02, 0.03, 0.09], [s * 0.05, 0.09, 0.14], [s * 0.07, 0.1, 0.17]], 0.006, { color: F.bodyTop, sides: 3 });
      eyes(c, 0, 0.008, 0.065, 0.05, 0.5, 0.3);
    });
    const lamp = clay(c => c.ball({ m: M(0, -0.01, -0.09, -0.25, 0, 0, 0.065, 0.06, 0.09), color: F.lamp, top: F.lampTop, glow: [0.6, 1] }), { own: true });
    return { parts: { body, lamp, ...wingPair(0.13, 0.05, L.wing, 0xffffff, 0.04, 0.01) }, glow: { color: F.halo, size: 0.42, y: -0.01, z: -0.09 } };
  },
  // a dandelion puff: a round fluff of seeds with two dark eyes, a little seed and stalk hanging under it
  puffball() {
    const P = L.puffball;
    const fluff = clay(c => {
      c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.12), color: P.fluff, top: P.fluffTop, glow: 0.25 });
      for (let i = 0; i < 16; i++) {   // seed spokes round the ball, a soft tip on each
        const u = (i + 0.5) / 16, y = 1 - u * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * r, y, Math.sin(a) * r];
        if (d[2] > 0.55 && Math.abs(d[1]) < 0.5) continue;   // keep the face clear
        c.tube([[d[0] * 0.1, d[1] * 0.1, d[2] * 0.1], [d[0] * 0.19, d[1] * 0.19, d[2] * 0.19]], 0.005, { color: P.fluffTop, sides: 3 });
        c.ball({ m: M(d[0] * 0.2, d[1] * 0.2, d[2] * 0.2, 0, 0, 0, 0.022), color: P.fluffTop, glow: 0.35, lod: 0.3 });
      }
      eyes(c, 0, 0.01, 0, 0.12, 0.32, 0.17);
      c.tube([[0, -0.11, 0], [0, -0.2, 0.01]], 0.007, { color: P.seedTop, sides: 3 });
      c.ball({ m: M(0, -0.23, 0.012, 0, 0, 0, 0.022, 0.04, 0.022), color: P.seed, top: P.seedTop, lod: 0.5 });
    });
    return { parts: { body: fluff }, glow: { color: P.halo, size: 0.34, y: 0, z: 0 } };
  },
  // a moss ball in a toadstool hat, two dark eyes, a sprout on top
  mossling() {
    const G = L.mossling;
    const body = clay(c => {
      c.ball({ m: M(0, 0.12, 0, 0, 0, 0, 0.13, 0.12, 0.13), color: G.moss, top: G.mossTop });
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4; if (Math.cos(a) > 0.6) continue; c.ball({ m: M(Math.sin(a) * 0.12, 0.06 + (i % 2) * 0.05, Math.cos(a) * 0.12, 0, a, 0, 0.04), color: G.mossTop, lod: 0.3 }); }   // tufts
      eyes(c, 0, 0.13, 0, 0.125, 0.34, 0.18);
      c.lathe([[0.15, 0], [0.145, 0.03], [0.11, 0.07], [0.05, 0.1], [0, 0.105]], { m: M(0.02, 0.2, -0.01, -0.12, 0, -0.18), color: G.cap, top: G.capTop, sides: 8 });   // the hat, at a tilt
      for (const [x, z] of [[0.06, 0.06], [-0.06, 0.04], [0.03, -0.08], [-0.08, -0.05]]) c.ball({ m: M(x + 0.01, 0.27 - Math.hypot(x, z) * 0.45, z - 0.012, 0, 0, 0, 0.022, 0.012, 0.022), color: G.spot, lod: 0.3 });
      c.tube([[0.03, 0.3, -0.02], [0.04, 0.37, -0.03]], 0.008, { color: G.mossTop, sides: 3 });
      c.leaf({ m: M(0.04, 0.37, -0.03, 0, 0.6, 0.4, 0.07, 1, 0.04), color: G.mossTop });
    });
    return { parts: { body } };
  },
  // a snailing: a soft little slug with eyes on stalks, carrying a coiled shell
  snailing() {
    const N = L.snailing;
    const body = clay(c => {
      c.tube([[0, 0.02, -0.2], [0, 0.035, -0.08], [0, 0.05, 0.05], [0, 0.11, 0.13], [0, 0.15, 0.16]], t => 0.025 + Math.sin(t * Math.PI * 0.8) * 0.035, { color: N.body, top: N.bodyTop, sides: 5, curve: true });
      for (const s of [-1, 1]) {
        c.tube([[s * 0.02, 0.17, 0.16], [s * 0.045, 0.25, 0.17], [s * 0.055, 0.3, 0.16]], 0.008, { color: N.bodyTop, sides: 3, curve: true });
        c.ball({ m: M(s * 0.056, 0.31, 0.165, 0, 0, 0, 0.018), color: L.eye, lod: 0.4 });
      }
    });
    const shell = clay(c => {
      for (let i = 0; i < 10; i++) { const u = i / 9, a = u * TAU * 1.25, r = 0.07 * (1 - u * 0.75);
        c.ball({ m: M(0, 0.12 + Math.sin(a) * r, -0.05 + Math.cos(a) * r, a, 0, 0, 0.05 * (1.15 - u * 0.7), 0.075 * (1.15 - u * 0.7)), color: N.shell, top: N.shellTop, lod: 0.6 }); }
    });
    return { parts: { body, shell } };
  },
  // a pillpup: an armoured little pillbug with feelers and tiny legs; it rolls up into a ball to hurry
  pillpup() {
    const B = L.pillpup;
    const body = clay(c => {
      for (let i = 0; i < 5; i++) { const z = -0.12 + i * 0.055, k = 1 - Math.abs(i - 2) * 0.12;
        c.ball({ m: M(0, 0.04, z, 0, 0, 0, 0.085 * k, 0.07 * k, 0.04), color: B.shell, top: B.shellTop, dome: 0.3 }); }
      c.ball({ m: M(0, 0.04, 0.12, 0, 0, 0, 0.055, 0.045, 0.04), color: B.belly, top: B.shell });   // the head
      eyes(c, 0, 0.05, 0.12, 0.05, 0.55, 0.28);
      for (const s of [-1, 1]) c.tube([[s * 0.025, 0.06, 0.15], [s * 0.07, 0.1, 0.2], [s * 0.1, 0.09, 0.24]], 0.006, { color: B.shellTop, sides: 3, curve: true });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) c.tube([[s * 0.05, 0.02, -0.07 + i * 0.05], [s * 0.085, 0, -0.07 + i * 0.05 + 0.01]], 0.006, { color: B.belly, sides: 3 });
    });
    const ball = clay(c => {
      c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.1), color: B.shell, top: B.shellTop });
      for (let i = -2; i <= 2; i++) { const a = i * 0.5, pts = []; for (let k = 0; k <= 10; k++) { const b = k / 10 * TAU; pts.push([Math.sin(a) * 0.102, Math.cos(b) * Math.cos(a) * 0.102, Math.sin(b) * Math.cos(a) * 0.102]); }
        c.tube(pts, 0.006, { color: B.shellTop, sides: 3 }); }   // the plates' edges, round the ball
    });
    ball.visible = false;
    return { parts: { body, ball } };
  },
  // a moth kit: a fuzzy cream moth with feathery feelers and soft violet wings with dark eye spots
  mothkit() {
    const T = L.mothkit;
    const body = clay(c => {
      c.ball({ m: M(0, 0, 0.03, 0, 0, 0, 0.07, 0.065, 0.07), color: T.fur, top: T.furTop });
      c.ball({ m: M(0, -0.01, -0.07, 0.3, 0, 0, 0.045, 0.045, 0.08), color: T.fur, top: T.furTop });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.ball({ m: M(Math.sin(a) * 0.06, 0.03, 0.03 + Math.cos(a) * 0.05, 0, a, 0, 0.03), color: T.furTop, lod: 0.3 }); }   // the fur collar
      eyes(c, 0, 0.005, 0.03, 0.07, 0.4, 0.22);
      for (const s of [-1, 1]) {   // feathery feelers: a stalk with little barbs
        const p0 = [s * 0.02, 0.05, 0.07], p1 = [s * 0.06, 0.13, 0.1], p2 = [s * 0.1, 0.17, 0.09];
        c.tube([p0, p1, p2], 0.006, { color: T.fur, sides: 3, curve: true });
        for (let k = 1; k <= 4; k++) { const u = k / 5, x = p0[0] + (p2[0] - p0[0]) * u, y = p0[1] + (p2[1] - p0[1]) * u + Math.sin(u * Math.PI) * 0.02, z = p0[2] + (p2[2] - p0[2]) * u;
          c.tube([[x, y, z], [x + s * 0.02, y + 0.012, z + 0.02]], 0.004, { color: T.furTop, sides: 3 }); }
      }
    });
    return { parts: { body, ...wingPair(0.17, 0.12, T.wing, T.wingTop, 0.03, 0.0, T.spot) }, glow: { color: T.halo, size: 0.3, y: 0, z: 0 } };
  },
  // an emberkin: a little flame with two dark eyes, flickering
  emberkin() {
    const E = L.emberkin;
    const body = clay(c => {
      c.sway(1.2, 0.28, 1.6);
      c.lathe([[0, 0], [0.07, 0.015], [0.1, 0.06], [0.095, 0.11], [0.06, 0.17], [0.025, 0.23], [0, 0.28]], { color: E.low, top: E.top, glow: [0.55, 1], sides: 7 });
      c.calm();
      eyes(c, 0, 0.085, 0, 0.098, 0.36, 0.2);
    }, { own: true });
    return { parts: { body }, glow: { color: E.halo, size: 0.5, y: 0.1, z: 0 } };
  },
};
// a pair of wings, left and right, each a group hinged on the body's back so it can flap: span, chord, colours,
// hinge height y and back z, and an eye spot on each (moths)
function wingPair(span, chord, color, top, y, z, spot = null) {
  const out = {};
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.02, y, z);
    const w = clay(c => {
      c.leaf({ m: M(0, 0, 0, 0, s < 0 ? Math.PI : 0, 0, span, 1, chord), color, top, bend: 0.1 });
      c.leaf({ m: M(0, 0, -chord * 0.35, 0, s < 0 ? Math.PI + 0.55 : -0.55, 0, span * 0.7, 1, chord * 0.8), color, top, bend: 0.1 });
      if (spot != null) c.ball({ m: M(s * span * 0.55, 0.012, 0, 0, 0, 0, chord * 0.18, 0.006, chord * 0.18), color: spot, lod: 0.3 });
    }, { own: true, opacity: 0.85, side: THREE.DoubleSide });
    w.material.transparent = true; g.add(w); out[s < 0 ? 'wingL' : 'wingR'] = g;
  }
  return out;
}

export const PET_IDS = Object.keys(BUILD);

// the pet standing still, as one group (shop portraits, the guide, the viewer)
export function petMesh(id) { return makePet(id).root; }

export function makePet(id) {
  const def = (BUILD[id] || BUILD.mossling)(), move = moveOf(id), MV = MOVES[move];
  const root = new THREE.Group(); root.name = 'pet:' + id;
  const body = new THREE.Group(); root.add(body);   // the part that bobs, hops and squashes
  for (const m of Object.values(def.parts)) body.add(m);
  const P = def.parts, lift = MV.fly ? MV.alt : 0;
  let glow = null;
  if (def.glow) { glow = halo(def.glow.color, def.glow.size, 0.5); glow.position.set(0, def.glow.y, def.glow.z); body.add(glow); }
  body.position.y = lift;
  const seed = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  let ph = seed % 7, hopT = 0, roll = 0, air = MV.fly ? 1 : 0, flap = 0;
  const api = { root, id, move };
  api.set = ({ speed = 0, hurry = false, sit = false, air: wantAir = 1 } = {}, t = 0, dt = 0) => {
    ph += dt;
    const go = Math.min(1, speed / MV.pace);
    body.scale.set(1, 1, 1); body.rotation.set(0, 0, 0);
    if (MV.fly) {   // flyers keep their height, bob, and lean into the way they go
      air += ((sit ? wantAir : 1) - air) * Math.min(1, dt * 3);
      body.position.y = lift * air + Math.sin(ph * (move === 'drift' ? 1.6 : 3.1)) * 0.035 * air;
      body.rotation.x = go * 0.35;
    }
    switch (move) {
      case 'hover': case 'flutter': {   // wings: a buzz for the firefly, slow soft beats for the moth
        const rate = move === 'hover' ? 38 : 9 + go * 5, amp = move === 'hover' ? 0.55 : 0.75 * Math.max(0.35, air);
        flap = Math.sin(ph * rate) * amp;
        if (P.wingL) { P.wingL.rotation.z = 0.25 + flap; P.wingR.rotation.z = -0.25 - flap; }
        if (move === 'flutter') body.position.y += Math.abs(Math.sin(ph * (9 + go * 5))) * 0.03 * air;
        break;
      }
      case 'drift': body.rotation.y = ph * 0.6; body.rotation.z = Math.sin(ph * 1.3) * 0.18; break;   // turns slowly as it floats, rocking
      case 'orbit': { const f = 1 + Math.sin(ph * 11) * 0.05 + Math.sin(ph * 23) * 0.03; body.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f)); break; }   // flickers
      case 'glide': body.scale.z = 1 + Math.sin(ph * 5) * 0.07 * go; P.shell.position.y = Math.sin(ph * 5 + 1) * 0.008 * go; break;   // stretches as it slides
      case 'hop': {   // bounces along (and now and then where it sits); squashes as it lands
        const rate = hurry ? 3.6 : 2.6;
        if (go > 0.05 || hopT > 0) hopT += dt * rate; else if (Math.sin(ph * 0.7 + seed) > 0.995) hopT = 0.001;
        if (hopT >= 1) hopT = go > 0.05 ? hopT % 1 : 0;
        const h = Math.sin(hopT * Math.PI), sq = hopT > 0 && hopT < 0.12 ? 1 - (0.12 - hopT) * 2 : 1;
        body.position.y = h * (hurry ? 0.28 : 0.2) * Math.max(go, hopT > 0 ? 0.6 : 0);
        body.scale.set(1 + (1 - sq) * 0.6, sq * (1 + h * 0.12), 1 + (1 - sq) * 0.6);
        break;
      }
      case 'scurry': {   // little steps, or rolled up tumbling along when it hurries
        const rolled = hurry && speed > MV.pace * 0.8; P.body.visible = !rolled; P.ball.visible = rolled;
        if (rolled) { roll += speed * dt / 0.1; P.ball.rotation.x = roll; P.ball.position.y = 0.1; }
        else body.position.y = Math.abs(Math.sin(ph * 22)) * 0.012 * go;
        break;
      }
    }
    if (move === 'hover' && P.lamp) {   // the firefly's lamp blinks: slow, soft pulses, now and then a double blink
      const b = 0.55 + 0.45 * Math.max(0, Math.sin(ph * 2.2)) ** 2;
      P.lamp.material.glow = b - 0.6; if (glow) glow.material.opacity = 0.2 + b * 0.45;
    } else if (glow) glow.material.opacity = move === 'orbit' ? 0.45 + Math.sin(ph * 9) * 0.08 : 0.3;
    return api;
  };
  api.dispose = () => { root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== sharedClay()) o.material.dispose?.(); } }); root.removeFromParent(); };
  api.set({}, 0, 0);
  return api;
}
