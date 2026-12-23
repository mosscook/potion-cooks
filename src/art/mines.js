// Floating mines (sim/mines.js) and the Bird's sleepy brew (sim/sleepy.js), in the paper look.
//
//   makeMine()      a thistle mine: a dark spiky seed head with an ember-red core, held up by a crown of thistle down,
//                   a dull red halo under it so it reads from the Bird's height against the black.
//                   Returns { root, set(time, dt, { alert }), burst(), done }: alert 0..1 (creeping toward an
//                   Overseer: the core throbs faster and brighter); burst() plays it popping (then done)
//   makeSleepyBottle()   a small white brew bottle with a pale blue stopper (it tumbles as it falls)
//   makeSplashRing(r)    a ring of white brew spreading over the ground: { root, update(dt) -> false when gone, restart() }
//   zTexture()      a little "z" for sprites over a dozing patron
//   MINE_LOOK       colours (the map mark and the toasts use them too)
import * as THREE from 'three';
import { clay, M, mix } from './claymesh.js';
import { halo, circlePts, polyline, makeBottle } from './assets.js';

export const MINE_LOOK = { core: 0xff5a4a, husk: 0x3a2236, huskTop: 0x7a3a5a, spike: 0xc77a9a, down: 0xf1e4f4, sleepy: 0xeaf6ff, stopper: 0x9fd8ff };
const TAU = Math.PI * 2;

export function makeMine() {
  const L = MINE_LOOK, root = new THREE.Group(); root.name = 'mine';
  const size = new THREE.Group(); size.scale.setScalar(1.5); root.add(size);   // big enough to read from the Bird's height
  const spin = new THREE.Group(); size.add(spin);
  // the seed head: a squat ball with spikes all round, and a glowing core peeking out of a split in its side
  const body = clay(c => {
    c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.36, 0.32, 0.36), color: L.husk, top: L.huskTop });
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, y = 0.85 - 1.7 * ((i * 0.37 + 0.1) % 1), q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q];
      c.tube([[d[0] * 0.3, d[1] * 0.27, d[2] * 0.3], [d[0] * 0.62, d[1] * 0.56, d[2] * 0.62]], [0.05, 0.004], { color: L.husk, top: L.spike, sides: 3 });
    }
  });
  const core = clay(c => {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4; c.ball({ m: M(Math.cos(a) * 0.3, -0.04, Math.sin(a) * 0.3, 0, 0, 0, 0.13, 0.11, 0.13), color: L.core, top: 0xffc0a0, glow: 0.8, lod: 0.5 }); }
  }, { own: true });
  spin.add(body, core);
  // the thistle down on top that keeps it aloft: fine hairs fanning up out of a little tuft
  const down = new THREE.Group(); down.position.y = 0.3; size.add(down);
  const hairs = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, r = 0.42 + (i % 2) * 0.12, up = 0.55 + (i % 3) * 0.1;
    hairs.push(polyline([[0, 0, 0], [Math.cos(a) * r * 0.45, up * 0.75, Math.sin(a) * r * 0.45], [Math.cos(a) * r, up, Math.sin(a) * r]], L.down, { o: 0.75 }));
  }
  down.add(...hairs, clay(c => c.tube([[0, -0.05, 0], [0, 0.12, 0]], [0.06, 0.02], { color: L.huskTop, top: L.down, sides: 4 })));
  const glow = halo(L.core, 3.2, 0.35); root.add(glow);
  const ph = Math.random() * TAU;
  let boomT = -1;
  const api = { root, done: false };
  api.set = (t, dt, { alert = 0 } = {}) => {
    if (boomT >= 0) {   // popping: the head shatters outward, the down flies up, a flash
      boomT += dt; const u = Math.min(1, boomT / 0.45);
      spin.scale.setScalar(1 + u * 1.4); spin.visible = u < 0.6; down.position.y = 0.3 + u * 1.6; down.scale.setScalar(1 + u);
      glow.scale.setScalar(3.2 * (1 + u * 2)); glow.material.opacity = 0.9 * (1 - u);
      if (u >= 1) { api.done = true; root.visible = false; }
      return;
    }
    spin.rotation.y = t * 0.4 + ph; spin.rotation.z = Math.sin(t * 0.7 + ph) * 0.15;
    down.rotation.y = -t * 0.25; down.rotation.z = Math.sin(t * 0.9 + ph) * 0.08;
    const beat = 0.5 + 0.5 * Math.sin(t * (2 + alert * 7) + ph);
    core.material.glow = 0.35 + beat * (0.35 + alert * 0.5);
    glow.material.opacity = 0.22 + beat * (0.12 + alert * 0.3);
  };
  api.burst = () => { if (boomT < 0) boomT = 0; };
  return api;
}

// a sleepy brew bottle: the white brew's milk bottle, small, with a pale blue stopper
export function makeSleepyBottle() {
  const g = new THREE.Group(), b = makeBottle('white', MINE_LOOK.sleepy); b.scale.setScalar(0.7); g.add(b);
  const stop = clay(c => c.tube([[0, 0, 0], [0, 0.12, 0]], [0.07, 0.06], { color: MINE_LOOK.stopper, top: 0xffffff, sides: 5, glow: 0.4 }));
  stop.position.y = (b.userData.height || 0.6) * 0.7; g.add(stop);
  const h = halo(MINE_LOOK.sleepy, 1.2, 0.4); h.position.y = 0.25; g.add(h);
  return g;
}

// white brew spreading over the ground where a bottle burst, out to r, fading
export function makeSplashRing(r) {
  const root = new THREE.Group();
  const ring = polyline(circlePts(1, 40, 0.06), MINE_LOOK.sleepy, { loop: true }); root.add(ring);
  const inner = polyline(circlePts(0.7, 30, 0.05), mix(MINE_LOOK.sleepy, MINE_LOOK.stopper, 0.5), { loop: true }); root.add(inner);
  const glow = halo(MINE_LOOK.sleepy, 1, 0.45); glow.position.y = 0.2; root.add(glow);
  for (const o of [ring, inner]) { o.material.transparent = true; }
  let t = 0;
  return {
    root,
    update(dt) {
      t += dt; const u = Math.min(1, t / 0.9), s = r * (0.25 + 0.75 * (1 - (1 - u) ** 3));
      ring.scale.set(s, 1, s); inner.scale.set(s * 0.8, 1, s * 0.8);
      glow.scale.setScalar(r * 2.2); ring.material.opacity = inner.material.opacity = 1 - u; glow.material.opacity = 0.45 * (1 - u);
      return u < 1;
    },
    restart(size = r) { t = 0; r = size; },
  };
}

// a hand-drawn "z" in the sleepy white, for sprites (one shared texture)
let Z_TEX = null;
export function zTexture() {
  if (Z_TEX) return Z_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#eaf6ff'; g.lineWidth = 8; g.lineJoin = 'miter'; g.lineCap = 'square';
  g.beginPath(); g.moveTo(16, 18); g.lineTo(48, 18); g.lineTo(16, 46); g.lineTo(48, 46); g.stroke();
  Z_TEX = new THREE.CanvasTexture(c); Z_TEX.colorSpace = THREE.SRGBColorSpace;
  return Z_TEX;
}
