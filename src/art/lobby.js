// The practice lobby's two stations beside the cafe (sim/lobby.js, Moss 2026-12-17):
//
//   makeStartPad(r)     the start pad: a round stone dais ringed with twelve lamp stones, a pennant on a pole pointing the
//                       way north. set(k, n, total, time) lights the stones for who stands on it (n of total) and then
//                       for the countdown (k: 0..1 of it done).
//   makeWardrobe(r)     the customise station: a smaller dais with a tall oval mirror on a stand, and a peg stand hung with
//                       flame tufts (hair cuts to try on). tick(time, near) makes the mirror shimmer, brighter when near.
//
// Units: world units, the dais centred on the origin, +z north. Paper look through wire() (art/paper.js); a part made
// of lines in the old look is still lines there.
import * as THREE from 'three';
import { wire, polyline, halo } from './assets.js';

export const LOBBY_COLORS = { stone: 0xb9b2a4, rim: 0xe8dcc0, lampOff: 0x55607a, wait: 0x7fe0d0, go: 0xffcf6b, pole: 0xc8a878,
  flag: 0xffcf6b, glass: 0xbfe8ff, frame: 0xc49bff, peg: 0xd9c9a8, tufts: [0xff9a5a, 0x9ff5e6, 0xffd36b, 0xff8ad8] };
const C = LOBBY_COLORS, TAU = Math.PI * 2;

// a low many-sided dais of radius r, a lighter rim on top
function dais(r, h, color, sides = 10) {
  const g = new THREE.Group();
  const base = wire(new THREE.CylinderGeometry(r, r * 1.06, h, sides, 1), C.rim, color); base.position.y = h / 2; g.add(base);
  const top = wire(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.03, sides, 1), C.rim, C.rim); top.position.y = h + 0.015; g.add(top);
  return g;
}

export function makeStartPad(r = 1.8) {
  const g = new THREE.Group(); g.name = 'startPad';
  g.add(dais(r, 0.16, C.stone));
  // twelve lamp stones round the rim: they light up one by one
  const N = 12, lamps = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, m = wire(new THREE.OctahedronGeometry(0.16, 0), C.lampOff, C.lampOff);
    m.position.set(Math.sin(a) * (r + 0.28), 0.18, Math.cos(a) * (r + 0.28)); m.scale.y = 1.4; g.add(m); lamps.push(m);
  }
  // the pennant: a pole at the back, its flag pointing north (the way the run goes)
  const pole = polyline([[0, 0.16, -r * 0.55], [0, 2.5, -r * 0.55]], C.pole); g.add(pole);
  const flagGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.45, -r * 0.55), new THREE.Vector3(0, 1.85, -r * 0.55), new THREE.Vector3(0, 2.15, -r * 0.55 + 0.95)]);
  flagGeo.setIndex([0, 1, 2]);
  const flag = wire(flagGeo, C.flag, C.flag); g.add(flag);
  // a glow in the middle while someone stands on it
  const glow = halo(C.wait, r * 2.6, 0); glow.position.y = 0.35; g.add(glow);
  const tint = (m, hex) => { const f = m.userData.fill?.material, l = m.userData.lines?.material; if (f?.color) f.color.setHex(hex); if (l?.color) l.color.setHex(hex); };
  let lastKey = '';
  // k: 0..1 of the countdown done (0 while it isn't counting); n of total players on the pad
  function set(k, n, total, time = 0) {
    const counting = k > 0, lit = counting ? Math.ceil(k * N - 1e-6) : total ? Math.round(N * n / total) : 0;
    const key = `${lit}/${counting}`;
    if (key !== lastKey) { lastKey = key; lamps.forEach((m, i) => tint(m, i < lit ? (counting ? C.go : C.wait) : C.lampOff)); }
    lamps.forEach((m, i) => { m.position.y = 0.18 + (i < lit ? 0.12 + Math.sin(time * 6 + i) * (counting ? 0.06 : 0.02) : 0); });
    glow.material.opacity = counting ? 0.35 + 0.15 * Math.sin(time * 10) : n ? 0.22 : 0;
    if (glow.material.color) glow.material.color.setHex(counting ? C.go : C.wait);
    flag.rotation.y = Math.sin(time * 1.7) * 0.12;
  }
  set(0, 0, 0);
  return { g, set, r };
}

export function makeWardrobe(r = 1.3) {
  const g = new THREE.Group(); g.name = 'wardrobe';
  g.add(dais(r, 0.14, 0x9d8fb8, 8));
  // the mirror: an oval of glass in a violet frame on a stand, at the back of the dais, facing south (to whoever comes up)
  const mirror = new THREE.Group(); mirror.position.set(0, 0.14, -r * 0.45); g.add(mirror);
  for (const x of [-0.42, 0.42]) mirror.add(polyline([[x, 0, 0], [x * 0.9, 0.5, 0]], C.frame));   // its feet
  const oval = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; oval.push([Math.sin(a) * 0.5, 1.45 + Math.cos(a) * 0.82, 0]); }
  mirror.add(polyline(oval, C.frame, { loop: true }));
  const frame = wire(new THREE.TorusGeometry(1, 0.07, 3, 14), C.frame, C.frame); frame.scale.set(0.5, 0.82, 1); frame.position.y = 1.45; mirror.add(frame);
  const glassGeo = new THREE.CircleGeometry(1, 14); const glass = wire(glassGeo, C.glass, C.glass, { add: true });
  glass.scale.set(0.47, 0.79, 1); glass.position.set(0, 1.45, 0.01); mirror.add(glass);
  const shine = halo(C.glass, 1.6, 0.0); shine.position.set(0, 1.45, 0.2); mirror.add(shine);
  // the peg stand: a post with three pegs, a flame tuft on each (hair cuts to try on)
  const stand = new THREE.Group(); stand.position.set(r * 0.62, 0.14, r * 0.2); g.add(stand);
  stand.add(polyline([[0, 0, 0], [0, 1.6, 0]], C.peg));
  const tufts = [];
  [[0.9, 0.3], [1.2, -0.28], [1.5, 0.24]].forEach(([y, x], i) => {
    stand.add(polyline([[0, y, 0], [x, y + 0.1, 0]], C.peg));
    const t = wire(new THREE.ConeGeometry(0.13, 0.34, 5, 1), C.tufts[i], C.tufts[i]); t.position.set(x, y - 0.12, 0); t.rotation.z = Math.PI; stand.add(t); tufts.push(t);
  });
  const crown = wire(new THREE.ConeGeometry(0.16, 0.4, 5, 1), C.tufts[3], C.tufts[3]); crown.position.y = 1.78; stand.add(crown); tufts.push(crown);
  let near = 0;
  function tick(time, close = false, dt = 1 / 60) {
    near += ((close ? 1 : 0) - near) * Math.min(1, dt * 4);
    shine.material.opacity = 0.12 + 0.1 * Math.sin(time * 2.3) + near * 0.35;
    glass.position.y = 1.45 + Math.sin(time * 1.3) * 0.01;
    tufts.forEach((t, i) => { t.rotation.x = Math.sin(time * 2 + i * 1.7) * 0.18; });
  }
  tick(0);
  return { g, tick, r };
}
