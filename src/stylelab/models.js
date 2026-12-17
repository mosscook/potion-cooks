// The style lab's sample set: the adult beetle cafe, the player spirit, the Beast, a Servor golem, the four
// potions, four patrons, five forage plants and the patch of forest floor they stand on. Each builder writes
// into a Clay (clay.js), so the same code comes out round, faceted or sleek depending on the style's form.
// Kept from the game's rules: no eyes anywhere (a spirit's white orb is its mind eye), flame heads are one mass,
// legs are thin sticks with no feet, the cafe is a dung beetle, golems are stone slabs with a glowing job rune.
import * as THREE from 'three';
import { Clay, M, rng } from './clay.js';

export const DRINK = { ember: 0xff8a3d, dew: 0x5cc8ff, moss: 0x8be36b, white: 0xf2efe6 };
export const PAL = {
  shell: 0x5a4688, shellTop: 0x8f76c4, shellDeep: 0x3d3166, belly: 0x30284e, head: 0x473a72, trim: 0xffe6b0, leg: 0x2c2545,
  window: 0xffd98a, awningA: 0xff8f7a, awningB: 0xfff0d2, wood: 0xa86c44, woodTop: 0xdba46c, chimney: 0xc9a36b, steam: 0xf4f0ff,
  launcher: 0xff6f91, launcherDark: 0x8a2f4f, lantern: 0xbff5ea, sac: 0xc8f06a, sacGlass: 0xeaf8cf,
  stone: 0x86809e, stoneTop: 0xc0bad4, stoneDark: 0x55506e, rune: 0xffc070,
  cream: 0xfff1cc, creamLow: 0xe2bf94, player: 0xff5a4a, playerTop: 0xffb86b, hollow: 0x1d1426, orb: 0xffffff,
  grass: 0x2c8a62, grassTip: 0x9fe09a, grassDark: 0x1c5c4c, moss: 0x3d9670, mossLight: 0x74c489, mossDark: 0x246c5a,
  soil: 0x6b5560, soilLow: 0x33283f, path: 0xa9987a, rock: 0x77738c, rockTop: 0xb3aec6, bark: 0x6e4c3e, barkTop: 0xa77a58,
  cork: 0xe0c9a0, steel: 0x7f93b8, steelTop: 0xc3d2ee, petal: 0xf3f0ff, cap: 0x9b7be0, capTop: 0xd2bcff, stem: 0xe8e0d2,
};
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

// ------------------------------------------------------------------ the ground the scene stands on
export const ISLAND_R = 12, CAFE = { x: -2.4, z: -1.6, yaw: -0.9 }, STUMP = { x: -0.2, z: 8.4 };
export function groundY(x, z) {
  const r = Math.hypot(x, z), dc = Math.hypot(x - CAFE.x, z - CAFE.z);
  const lumpy = THREE.MathUtils.smoothstep(dc, 3.5, 7.5);   // flat under the cafe so its legs meet the floor
  let y = (0.2 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.42) + 0.13 * Math.sin(x * 0.23 - z * 0.31 + 2)) * lumpy;
  const edge = Math.max(0, r - (ISLAND_R - 2)) / 2;
  return y - edge * edge * 0.9;
}

// ------------------------------------------------------------------ spirits
// The flame: one mass, round at the bottom, the tip curling to one side, two side licks hooking up out of it.
function flame(c, o) {
  const { color, top, curl = 0.7, licks = 1, wide = 1 } = o;
  const H = 1.15, bend = (v) => { const t = Math.max(0, v.y / H); v.x += curl * 0.34 * t * t * t; v.z *= 0.92; v.x *= wide; };
  c.lathe([[0, 0], [0.27, 0.03], [0.43, 0.2], [0.47, 0.42], [0.38, 0.66], [0.22, 0.87], [0.09, 1.03], [0, H]], { color, top, glow: [0.12, 0.4], warp: bend });
  if (licks) for (const s of [-1, 1]) {
    const k = (s > 0 ? 0.72 : 1.05) * licks;   // one lick bigger than the other: a flame, not a pair of ears
    c.lathe([[0, 0], [0.15, 0.08], [0.14, 0.26], [0.06, 0.46], [0, 0.6]], { m: M(s * 0.3 * wide, s > 0 ? 0.34 : 0.46, 0, 0, 0, -s * (s > 0 ? 0.75 : 0.5), k), color: mix(color, top, 0.35), top, glow: [0.15, 0.4], lod: 0.7,
      warp: (v) => { const t = v.y / 0.6; v.x += s * -0.12 * t * t; } });
  }
}
// The mind eye: a dark hollow in the front of the flame with the white orb floating in it.
function mindEye(c, y = 0.38, z = 0.44) {
  c.ball({ m: M(0, y + 0.02, z - 0.035, 0, 0, 0, 0.2, 0.25, 0.09), color: PAL.hollow, lod: 0.8, warp: (v) => { if (v.y > 0) v.x *= 1 - 0.55 * v.y; } });
  c.ball({ m: M(0, y, z + 0.035, 0, 0, 0, 0.085), color: PAL.orb, glow: 1, lod: 0.7 });
}
export function spirit(c, o = {}) {
  const { color = PAL.player, top = PAL.playerTop, legLen = 0.45, legs = true, phase = 0.3 } = o;
  if (legs) for (const s of [-1, 1]) c.tube([[s * 0.1, legLen + 0.1, 0], [s * 0.14, legLen * 0.5, 0.04], [s * 0.12, 0, 0]], 0.03, { color: mix(color, 0x000000, 0.15), sides: c.form.flat ? 3 : 5 });
  c.at(M(0, legLen, 0), () => { c.sway(0.9, 1.15, 2, phase); flame(c, { color, top, ...o }); mindEye(c); c.calm(); });
}

// The Beast: the spirit is its head. A cream frame of chest, haunch, Z-shaped legs (front and hind differ,
// no feet) and one long tail held up and happy. k = how chunky the frame is (1 toy, 0.5 nearly a line drawing).
export function beast(c, o = {}) { c.at(M(0, 0, 0, 0, 0, 0, 1.22), () => beastBody(c, o)); }
function beastBody(c, o = {}) {
  const { color = PAL.player, top = PAL.playerTop, k = 1 } = o, body = PAL.cream, low = PAL.creamLow;
  const leg = 0.035 + 0.075 * k;
  c.ball({ m: M(0, 1.02, 0.42, -0.15, 0, 0, 0.16 + 0.26 * k, 0.16 + 0.26 * k, 0.56), color: low, top: body });                // chest
  c.ball({ m: M(0, 0.98, -0.42, 0.2, 0, 0, 0.13 + 0.2 * k, 0.13 + 0.21 * k, 0.5), color: low, top: body });                 // haunch
  c.tube([[0, 1.12, 0.6], [0, 1.4, 0.95], [0, 1.62, 1.1]], [leg * 1.5, leg * 1.2], { color: low, top: body, curve: true });  // neck
  for (const s of [-1, 1]) {
    const x = s * (0.16 + 0.14 * k);
    c.tube([[x, 1.0, 0.62], [x * 1.08, 0.55, 0.42], [x * 1.08, 0, 0.66]], [leg * 1.15, leg * 0.5], { color: body, top: body });                    // front: ends at the forearm
    c.tube([[x, 1.0, -0.6], [x * 1.1, 0.62, -0.3], [x * 1.1, 0.3, -0.82], [x * 1.1, 0, -0.66]], [leg * 1.3, leg * 0.5], { color: body, top: body }); // hind: tucked Z
  }
  c.sway(0.5, 2.4, 2, 0.6);
  c.tube([[0, 1.1, -0.85], [0, 1.2, -1.3], [0, 1.62, -1.62], [0, 2.1, -1.5], [0, 2.32, -1.15]], [leg * 1.25, leg * 0.3], { color: low, top: body, curve: true, glow: [0, 0.25] });
  c.calm();
  // the spirit, leaning into the run, its flame streaming back like a mane
  c.at(M(0, 1.4, 1.0, -0.5, 0, 0, 0.9), () => { c.sway(0.9, 1.2, 2, 0.1); flame(c, { color, top, curl: 0.3 }); mindEye(c, 0.36, 0.44); c.calm(); });
}

// ------------------------------------------------------------------ potions (about 1 tall: scale them where they stand)
const BOTTLE = {
  ember: { p: [[0, 0], [0.34, 0], [0.5, 0.16], [0.5, 0.33], [0.3, 0.5], [0.15, 0.58], [0.15, 0.76]], level: 0.34, neck: 0.15 },
  dew: { p: [[0, 0], [0.2, 0], [0.19, 0.05], [0.42, 0.2], [0.44, 0.31], [0.24, 0.54], [0.12, 0.62], [0.12, 0.7]], level: 0.32, neck: 0.12 },
  moss: { p: [[0, 0], [0.4, 0], [0.5, 0.14], [0.43, 0.33], [0.3, 0.4], [0.37, 0.5], [0.3, 0.62], [0.17, 0.66], [0.17, 0.76]], level: 0.34, neck: 0.17 },
  white: { p: [[0, 0], [0.4, 0], [0.43, 0.1], [0.43, 0.46], [0.3, 0.62], [0.23, 0.66], [0.23, 0.74]], level: 0.47, neck: 0.23 },
};
export const POTIONS = Object.keys(BOTTLE);
export function potion(c, kind = 'ember', lod = 1) {
  const b = BOTTLE[kind], col = DRINK[kind], top = b.p[b.p.length - 1][1];
  c.vessel(b.p, b.level, { color: mix(col, 0x000000, 0.12), top: col, glow: [0.55, 0.9] }, { color: mix(col, 0xffffff, 0.5), top: mix(col, 0xffffff, 0.72), glow: 0.08, gloss: 1 }, { lod });
  if (kind === 'white') { c.cyl(0.3, 0.3, { m: M(0, top, 0, 0, 0, 0, 1, 0.07, 1), color: PAL.cork, lod: 0.8 * lod }); return; }
  c.cyl(b.neck * 1.05, b.neck * 1.2, { m: M(0, top - 0.02, 0, 0, 0, 0, 1, 0.13, 1), color: PAL.cork, top: mix(PAL.cork, 0xffffff, 0.3), lod: 0.7 * lod });
  if (kind === 'ember') c.lathe([[0, 0], [0.11, 0.06], [0.1, 0.18], [0, 0.36]], { m: M(0, top + 0.1, 0), color: 0xffd36b, top: 0xfff6c2, glow: 0.9, lod: 0.6 * lod, warp: (v) => { v.x += 0.12 * (v.y / 0.36) ** 2; } });
  if (kind === 'dew') c.lathe([[0, 0], [0.13, 0.12], [0, 0.3]], { m: M(0, top + 0.1, 0), color: 0xbdf0ff, top: 0xffffff, glow: 0.7, gloss: 1, sides: 5, smooth: false });
  if (kind === 'moss') {
    c.tube([[0.3, 0.6, 0], [0.56, 0.58, 0], [0.62, 0.38, 0], [0.47, 0.22, 0]], 0.035, { color: mix(col, 0xffffff, 0.5), curve: true, sides: 4 });
    c.tube([[0, top + 0.1, 0], [0.04, top + 0.24, 0]], 0.015, { color: PAL.mossDark, sides: 3 });
    c.ball({ m: M(0.13, top + 0.28, 0, 0, 0, -0.5, 0.15, 0.03, 0.08), color: PAL.mossLight, lod: 0.5 });
  }
}

// ------------------------------------------------------------------ the adult beetle cafe (Cozy), parked and serving
export function cafeBeetle(c) {
  const C = { x: 0, y: 1.55, z: -0.5, rx: 2.35, ry: 1.8, rz: 2.7 }, P = PAL, flat = c.form.flat;
  const onShell = (th, ph, k = 1) => [C.x + C.rx * Math.sin(th) * Math.sin(ph) * k, C.y + C.ry * Math.sin(th) * Math.cos(ph) * k, C.z + C.rz * Math.cos(th) * k];
  // legs: six thin lines kept low and out of the counter's way, no feet
  for (const s of [-1, 1]) for (const [z, dz] of [[1.9, 1.0], [0.1, 0.1], [-1.9, -1.2]]) {
    if (s > 0 && dz === 0.1) { c.tube([[1.5, 1.15, -1.3], [3.0, 1.2, -1.9], [3.3, 0, -2.3]], [0.075, 0.035], { color: P.leg }); continue; }   // the middle leg steps back from the window
    c.tube([[s * 1.5, 1.15, z], [s * 3.0, 1.5, z + dz], [s * 3.5, 0, z + dz * 1.7]], [0.075, 0.035], { color: P.leg });
  }
  // body: glow sac, grooved elytra, pronotum, shovel head
  c.ball({ m: M(C.x, C.y, C.z, 0, 0, 0, C.rx, C.ry, C.rz), dome: 0.3, color: P.shell, top: P.shellTop, gloss: 0.6, lod: 1.5 });
  c.ball({ m: M(0, 1.2, -0.4, 0, 0, 0, 2.0, 0.42, 2.4), color: P.belly, lod: 0.8 });
  for (const ph of [-1.05, -0.52, 0, 0.52]) c.tube(Array.from({ length: 9 }, (_, i) => onShell(0.2 * Math.PI + (i / 8) * 0.62 * Math.PI, ph, 1.006)), 0.035, { color: P.shellDeep, sides: flat ? 3 : 4 });
  c.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [C.x + Math.sin(a) * C.rx * 0.985, C.y + 0.02, C.z + Math.cos(a) * C.rz * 0.985]; }), 0.07, { color: P.trim, sides: flat ? 3 : 5 });
  c.ball({ m: M(0, 1.45, 2.1, 0, 0, 0, 1.85, 1.15, 1.2), dome: 0.35, color: P.shell, top: mix(P.shellTop, P.trim, 0.12), gloss: 0.6 });
  c.ball({ m: M(0, 1.05, 3.3, 0.28, 0, 0, 1.2, 0.52, 0.95), color: P.head, top: mix(P.head, P.shellTop, 0.5), gloss: 0.4 });
  c.ball({ m: M(0, 0.78, 3.9, 0.2, 0, 0, 1.3, 0.13, 0.62), color: P.trim, lod: 0.8 });                                         // the shovel's rim
  for (const s of [-1, 1]) {   // short antennae with a fan club
    c.tube([[s * 0.75, 1.3, 3.7], [s * 1.25, 1.75, 4.05], [s * 1.55, 1.8, 4.3]], 0.035, { color: P.leg, curve: true, sides: 4 });
    for (let i = 0; i < 3; i++) c.ball({ m: M(s * (1.6 + i * 0.02), 1.86 + i * 0.07, 4.36, 0.2, 0, s * (0.5 - i * 0.5), 0.2, 0.04, 0.11), color: P.trim, lod: 0.5 });
  }
  // the Glow sac at the back: liquid light sloshing under glass, held in two bands
  c.at(M(0, 1.55, -3.55, -0.25, 0, 0), () => {
    const prof = Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.cos(a) * 1.05, Math.sin(a) * 1.05]; });
    c.vessel(prof, 0.18, { color: mix(P.sac, 0x2f8f5b, 0.25), top: P.sac, glow: [0.6, 1] }, { color: P.sacGlass, top: 0xffffff, glow: 0.14, gloss: 1 });
    for (const y of [-0.45, 0.5]) { const r = Math.sqrt(1.05 * 1.05 - y * y) + 0.03; c.tube(Array.from({ length: 17 }, (_, i) => [Math.sin(i / 16 * Math.PI * 2) * r, y, Math.cos(i / 16 * Math.PI * 2) * r]), 0.05, { color: P.trim, sides: 4 }); }
  });
  // serving window on the right side: warm light, awning, counter with drinks
  c.at(M(2.26, 1.95, -0.3, 0, 0, 0.29), () => {
    c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.12, 0.56, 0.78), color: P.window, top: 0xfff4cf, glow: 1 });
    c.tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [0.06, Math.cos(a) * 0.6, Math.sin(a) * 0.82]; }), 0.06, { color: P.trim, sides: 4 });
    c.slab(0.55, 0.09, 1.8, { m: M(0.32, -0.62, 0, 0, 0, -0.29), color: P.wood, top: P.woodTop });
    for (let i = 0; i < 3; i++) c.at(M(0.4, -0.57, -0.55 + i * 0.55, 0, i, -0.29, 0.3), () => potion(c, POTIONS[i], 0.6));
    for (let i = 0; i < 6; i++) c.slab(0.85, 0.07, 0.3, { m: M(0.42, 0.72, -0.75 + i * 0.3, 0, 0, -0.75), color: i % 2 ? P.awningB : P.awningA, round: 0.4 });
    for (let i = 0; i < 6; i++) c.ball({ m: M(0.75, 0.42, -0.75 + i * 0.3, 0, 0, 0, 0.1, 0.12, 0.15), color: i % 2 ? P.awningB : P.awningA, lod: 0.5 });   // scalloped edge
  });
  // hatch on the other side
  c.at(M(-2.24, 1.85, -0.9, 0, 0, -0.29), () => {
    c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.1, 0.62, 0.5), color: P.wood, top: P.woodTop });
    c.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [-0.05, Math.cos(a) * 0.66, Math.sin(a) * 0.54]; }), 0.05, { color: P.trim, sides: 4 });
    c.ball({ m: M(-0.12, 0, 0.3, 0, 0, 0, 0.06), color: P.trim, lod: 0.5 });
  });
  // launcher: swivel base apart from the nozzle
  c.at(M(0.15, 3.22, 0.2), () => {
    c.cyl(0.6, 0.52, { m: M(0, 0, 0, 0, 0, 0, 1, 0.24, 1), color: P.launcherDark, top: P.launcher });
    c.slab(0.55, 0.5, 0.6, { m: M(0, 0.45, 0), color: P.launcher, top: mix(P.launcher, 0xffffff, 0.25) });
    c.at(M(0, 0.55, 0.1, 0.95, 0, 0), () => {
      c.cyl(0.2, 0.32, { m: M(0, 0, 0, 0, 0, 0, 1, 1.35, 1), color: P.launcher, top: mix(P.launcher, 0xffffff, 0.3), gloss: 0.5 });
      c.cyl(0.36, 0.36, { m: M(0, 1.3, 0, 0, 0, 0, 1, 0.12, 1), color: P.trim });
      c.cyl(0.27, 0.27, { m: M(0, 1.39, 0, 0, 0, 0, 1, 0.04, 1), color: P.hollow, lod: 0.7 });
    });
  });
  // chimney and its steam
  c.at(M(-0.95, 2.85, -1.7, -0.12, 0, 0.1), () => {
    c.cyl(0.24, 0.19, { m: M(0, 0, 0, 0, 0, 0, 1, 1.15, 1), color: mix(P.chimney, 0x000000, 0.2), top: P.chimney });
    c.cyl(0.3, 0.3, { m: M(0, 1.1, 0, 0, 0, 0, 1, 0.13, 1), color: P.trim, lod: 0.8 });
    c.sway(1.6, 2.6, 1, 0.8);
    [[0, 1.6, 0.2], [0.12, 2.05, 0.27], [-0.05, 2.6, 0.34]].forEach(([x, y, r]) => c.ball({ m: M(x, y, 0, 0, 0, 0, r), color: P.steam, glow: 0.35, lod: 0.6 }));
    c.calm();
  });
  // lantern on a pole, and fairy lights strung back to the chimney
  const tip = [-1.15, 4.05, 1.75], lamp = [-1.15, 3.62, 2.05];
  c.tube([[-1.15, 2.4, 1.5], [-1.15, 3.6, 1.45], tip, [-1.15, 3.95, 2.05]], 0.04, { color: P.trim, curve: true, sides: 4 });
  c.ball({ m: M(lamp[0], lamp[1], lamp[2], 0, 0.4, 0, 0.17, 0.27, 0.17), color: P.lantern, glow: 1, flat: true, lod: 0.5 });
  const end = [-1.0, 4.0, -1.85], bulbs = [DRINK.ember, DRINK.dew, DRINK.moss, 0xffe38a, DRINK.ember, DRINK.dew, DRINK.moss];
  const sag = (t) => [tip[0] + (end[0] - tip[0]) * t, tip[1] + (end[1] - tip[1]) * t - Math.sin(t * Math.PI) * 0.5, tip[2] + (end[2] - tip[2]) * t];
  c.tube(Array.from({ length: 9 }, (_, i) => sag(i / 8)), 0.014, { color: P.leg, sides: 3 });
  bulbs.forEach((b, i) => { const p = sag((i + 1) / 8); c.ball({ m: M(p[0], p[1] - 0.07, p[2], 0, 0, 0, 0.075), color: b, glow: 1, lod: 0.5 }); });
  // a little garden riding on the shell
  const R = rng(11);
  for (const [th, ph] of [[1.0, 0.45], [1.9, -0.5], [2.1, 0.6], [1.35, -0.85]]) {
    const p = onShell(th, ph, 1);
    c.ball({ m: M(p[0], p[1] - 0.03, p[2], 0, R() * 3, 0, 0.42, 0.1, 0.34), color: P.moss, top: P.mossLight, lod: 0.6 });
    c.at(M(p[0], p[1], p[2]), () => { c.sway(0.5, 0.6, 1.5, R()); for (let i = 0; i < 4; i++) { const a = R() * 6.3, l = 0.3 + R() * 0.3; c.tube([[Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15], [Math.cos(a) * 0.22, l * 0.6, Math.sin(a) * 0.22], [Math.cos(a) * 0.36, l, Math.sin(a) * 0.36]], [0.03, 0.004], { color: P.grass, top: P.grassTip, sides: 3 }); } c.calm(); });
  }
  const mp = onShell(2.0, -0.15, 1);
  c.at(M(mp[0], mp[1] - 0.05, mp[2], 0.3, 0, 0, 0.32), () => puffcap(c, 0.4));
}

// ------------------------------------------------------------------ a helper bot: the Servor golem
export function golem(c) {
  const P = PAL, st = { color: P.stone, top: P.stoneTop };
  for (const s of [-1, 1]) c.tube([[s * 0.24, 0.55, 0], [s * 0.27, 0, 0.03]], 0.05, { color: P.stoneDark, sides: c.form.flat ? 3 : 5 });
  c.slab(1.2, 0.62, 0.72, { m: M(0, 0.84, 0), ...st, taper: 0.14, rough: 0.07, seed: 3 });
  c.slab(0.58, 0.44, 0.52, { m: M(0.02, 1.38, 0.03, 0, 0.12, 0.04), ...st, rough: 0.05, seed: 5 });
  c.slab(0.36, 0.13, 0.36, { m: M(-0.03, 1.66, 0, 0, 0.5, -0.05), color: P.stoneTop, top: mix(P.stoneTop, 0xffffff, 0.2), rough: 0.03, seed: 9 });   // a cap stone
  c.ball({ m: M(-0.4, 1.14, -0.05, 0, 0, 0.1, 0.3, 0.09, 0.3), color: P.moss, top: P.mossLight, lod: 0.6 });                                        // moss on a shoulder
  // the job rune (no eyes): a ring and a stroke on the head, three drink gems on the chest
  c.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [0.02 + Math.cos(a) * 0.12, 1.4 + Math.sin(a) * 0.12, 0.3]; }), 0.022, { color: P.rune, glow: 1, sides: 3 });
  c.tube([[0.02, 1.33, 0.31], [0.02, 1.47, 0.31]], 0.022, { color: P.rune, glow: 1, sides: 3 });
  [DRINK.ember, DRINK.dew, DRINK.moss].forEach((d, i) => c.ball({ m: M(-0.3 + i * 0.3, 0.86, 0.36, 0, 0, 0, 0.085, 0.085, 0.04), color: d, glow: 0.9, lod: 0.5, flat: true }));
  // arms as single lines, carrying a tray with a drink
  for (const s of [-1, 1]) c.tube([[s * 0.6, 1.0, 0], [s * 0.8, 0.74, 0.22], [s * 0.58, 0.78, 0.62]], 0.045, { color: P.stoneDark, sides: c.form.flat ? 3 : 5 });
  c.slab(1.35, 0.07, 0.5, { m: M(0, 0.82, 0.7), color: P.wood, top: P.woodTop });
  c.at(M(-0.3, 0.86, 0.7, 0, 0, 0, 0.34), () => potion(c, 'ember', 0.7));
  c.at(M(0.3, 0.86, 0.72, 0, 0, 0, 0.34), () => potion(c, 'dew', 0.7));
}

// ------------------------------------------------------------------ patrons (their colour is their favourite drink)
export function drifter(c) {   // floats; smoke curls where legs would be
  const col = DRINK.dew, top = 0xd6f4ff;
  c.at(M(0, 0.55, 0), () => {
    c.sway(1.2, 1.3, 1, 0.45);
    for (const [x, z, l, s] of [[-0.14, 0, 0.5, 1], [0.12, 0.06, 0.62, -1], [0.0, -0.12, 0.42, 1]])
      c.tube([[x, 0.12, z], [x + s * 0.06, -l * 0.4, z], [x - s * 0.1, -l * 0.8, z], [x + s * 0.02, -l, z + 0.05]], [0.07, 0.008], { color: col, top, curve: true, sides: 4, glow: 0.2 });
    c.calm(); c.sway(0.9, 1.15, 2, 0.45); flame(c, { color: col, top, curl: -0.6, licks: 0.8 }); mindEye(c); c.calm();
  });
}
export function hopper(c) {    // crouched on cricket legs, knees high
  const col = DRINK.ember, top = 0xffe0a8, dark = mix(col, 0x000000, 0.2);
  for (const s of [-1, 1]) {
    c.tube([[s * 0.22, 0.42, -0.05], [s * 0.5, 1.0, -0.32], [s * 0.56, 0, 0.12]], [0.05, 0.022], { color: dark });
    c.tube([[s * 0.12, 0.3, 0.2], [s * 0.2, 0, 0.36]], 0.022, { color: dark, sides: 3 });
    c.tube([[s * 0.1, 1.02, 0.2], [s * 0.2, 1.3, 0.42], [s * 0.34, 1.36, 0.66]], [0.02, 0.008], { color: dark, curve: true, sides: 3 });   // feelers
  }
  c.at(M(0, 0.2, 0, 0.12, 0, 0, 0.92), () => { c.sway(0.9, 1.15, 2, 0.7); flame(c, { color: col, top, curl: 0.2, wide: 1.08 }); mindEye(c); c.calm(); });
}
export function strider(c) {   // high up on six stilts
  const col = DRINK.moss, top = 0xe4ffc0, dark = mix(col, 0x000000, 0.25);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.52, cx = Math.cos(a), sz = Math.sin(a);
    c.tube([[cx * 0.2, 1.95, sz * 0.2], [cx * 0.95, 2.45, sz * 0.95], [cx * 1.35, 0, sz * 1.35]], [0.04, 0.02], { color: dark, sides: c.form.flat ? 3 : 4 });
  }
  c.at(M(0, 1.75, 0), () => { c.sway(0.9, 1.15, 2, 0.2); flame(c, { color: col, top, curl: 0.7, licks: 1.1 }); mindEye(c); c.calm(); });
}
export function pillbug(c) {   // a knight: the spirit wears a banded shell suit
  const col = DRINK.ember, top = 0xffd9a0;
  for (const s of [-1, 1]) for (const z of [0.2, -0.1, -0.4]) c.tube([[s * 0.3, 0.4, z], [s * 0.5, 0.25, z], [s * 0.52, 0, z + 0.03]], 0.022, { color: PAL.stoneDark, sides: 3 });
  c.at(M(0, 0.22, 0.12, 0.1, 0, 0, 0.8), () => { c.sway(0.5, 1.15, 2, 0.9); flame(c, { color: col, top, curl: 0.3, licks: 0 }); mindEye(c); c.calm(); });
  for (let i = 0; i < 5; i++) {   // overlapping plates from the brow back to the tail
    const a = -0.5 + i * 0.52, y = 0.62 + Math.cos(a) * 0.42, z = -0.12 - Math.sin(a) * 0.52, k = 1 - Math.abs(i - 1.6) * 0.09;
    c.ball({ m: M(0, y, z, a, 0, 0, 0.62 * k, 0.2, 0.36), dome: 0.5, color: PAL.steel, top: PAL.steelTop, gloss: 0.8, lod: 0.8 });
  }
  c.tube([[0, 1.1, 0.2], [0, 1.42, 0.1], [0.05, 1.5, -0.1]], [0.03, 0.01], { color: PAL.trim, curve: true, sides: 3 });   // a plume
  c.ball({ m: M(0.06, 1.5, -0.14, 0, 0, 0, 0.07), color: PAL.launcher, glow: 0.6, lod: 0.5 });
}

// ------------------------------------------------------------------ forage plants
function leaf(c, x, y, z, ry, rz, l, w, o = {}) { c.ball({ m: M(x, y, z, 0, ry, rz, l, 0.035 * (o.thick || 1) + l * 0.03, w), color: PAL.moss, top: PAL.mossLight, lod: 0.6, ...o }); }
export function puffcap(c, phase = 0.2) {      // glowing mushrooms
  c.sway(0.25, 1.8, 1.5, phase);
  for (const [x, z, s] of [[0, 0, 1], [0.62, 0.3, 0.6], [-0.45, 0.5, 0.42]]) c.at(M(x, 0, z, 0, x * 3, x * 0.2, s), () => {
    c.lathe([[0.2, 0], [0.15, 0.4], [0.13, 0.9], [0.16, 1.2]], { color: mix(PAL.stem, PAL.cap, 0.3), top: PAL.stem, lod: 0.7, glow: 0.1 });
    c.ball({ m: M(0, 1.15, 0, 0, 0, 0, 0.72, 0.52, 0.72), dome: 0.12, color: PAL.cap, top: PAL.capTop, glow: [0.25, 0.5], gloss: 0.4 });
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, r = 0.42; c.ball({ m: M(Math.cos(a) * r, 1.15 + 0.52 * Math.sqrt(1 - (r / 0.72) ** 2) - 0.01, Math.sin(a) * r, 0, 0, 0, 0.1, 0.05, 0.1), color: 0xfff6e0, glow: 0.9, lod: 0.5 }); }
  });
  c.calm();
}
export function emberberry(c, phase = 0.5) {   // a low bush of glowing orange berries
  const R = rng(21); c.sway(0.35, 1.6, 1.5, phase);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + 0.3, l = 1.0 + R() * 0.5, cx = Math.cos(a), sz = Math.sin(a);
    const tipP = [cx * l * 0.8, l * 0.95, sz * l * 0.8];
    c.tube([[0, 0, 0], [cx * l * 0.3, l * 0.7, sz * l * 0.3], tipP], [0.05, 0.02], { color: PAL.bark, top: PAL.mossDark, curve: true, sides: 4 });
    leaf(c, cx * l * 0.45, l * 0.78, sz * l * 0.45, -a, 0.5, 0.3, 0.17); leaf(c, cx * l * 0.7, l * 1.02, sz * l * 0.7, -a + 0.8, 0.2, 0.26, 0.15);
    for (let j = 0; j < 3; j++) c.ball({ m: M(tipP[0] + (R() - 0.5) * 0.24, tipP[1] - 0.08 - j * 0.11, tipP[2] + (R() - 0.5) * 0.24, 0, 0, 0, 0.11 + R() * 0.03), color: DRINK.ember, top: 0xffd08a, glow: 0.8, gloss: 0.6, lod: 0.6 });
  }
  c.calm();
}
export function dewdrop(c, phase = 0.8) {      // a bowed stalk hung with drops
  c.sway(0.5, 2.8, 1.6, phase);
  const pts = [[0, 0, 0], [0.1, 1.3, 0], [0.45, 2.4, 0], [1.1, 2.75, 0], [1.6, 2.35, 0]];
  c.tube(pts, [0.07, 0.025], { color: PAL.mossDark, top: PAL.mossLight, curve: true, sides: 4 });
  leaf(c, -0.4, 0.5, 0.1, 0, 2.3, 0.6, 0.26); leaf(c, 0.3, 0.42, -0.25, 0.9, 0.75, 0.55, 0.24);
  for (const [x, y, s] of [[0.72, 2.6, 0.2], [1.15, 2.72, 0.26], [1.6, 2.32, 0.3]]) {
    c.tube([[x, y, 0], [x, y - 0.3, 0]], 0.012, { color: PAL.mossLight, sides: 3 });
    c.lathe([[0, 0], [0.75, 0.35], [0.85, 0.75], [0.5, 1.3], [0, 1.9]], { m: M(x, y - 0.3 - 1.9 * s * 0.55, 0, 0, 0, 0, s * 0.55), color: DRINK.dew, top: 0xe6fbff, glow: [0.9, 0.45], gloss: 1, lod: 0.7 });
  }
  c.calm();
}
export function moonpetal(c, phase = 0.1) {    // a pale flower that opens to the moon
  c.sway(0.4, 2.0, 1.6, phase);
  c.tube([[0, 0, 0], [0.12, 0.9, 0.05], [0, 1.75, 0]], [0.06, 0.035], { color: PAL.mossDark, top: PAL.mossLight, curve: true, sides: 4 });
  leaf(c, 0.36, 0.55, 0, 0, 0.6, 0.45, 0.2); leaf(c, -0.3, 0.85, 0.1, 3.1, 0.5, 0.4, 0.18);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(0, 1.78, 0, 0, a, 0), M(0.42, 0.16, 0, 0, 0, 0.5, 0.42, 0.05, 0.2)), color: 0xc9c4ff, top: PAL.petal, glow: [0.2, 0.6], lod: 0.6 }); }
  c.ball({ m: M(0, 1.84, 0, 0, 0, 0, 0.16, 0.12, 0.16), color: 0xfff2a8, glow: 1, lod: 0.6 });
  c.calm();
}
export function mossbulb(c, phase = 0.3) {     // a fat green bulb with a sprout
  c.lathe([[0, 0], [0.5, 0.05], [0.68, 0.4], [0.55, 0.8], [0.2, 1.05], [0.1, 1.2]], { m: M(0, -0.12, 0), color: mix(DRINK.moss, 0x1c5c48, 0.45), top: DRINK.moss, glow: [0.05, 0.5], gloss: 0.5 });
  c.sway(0.4, 1.9, 1.5, phase);
  for (const [a, l] of [[0.3, 0.75], [2.4, 0.6], [4.4, 0.68]]) c.tube([[0, 1.05, 0], [Math.cos(a) * 0.15, 1.05 + l * 0.6, Math.sin(a) * 0.15], [Math.cos(a) * 0.45, 1.05 + l, Math.sin(a) * 0.45]], [0.05, 0.01], { color: DRINK.moss, top: 0xe4ffc0, curve: true, sides: 3, glow: [0.2, 0.6] });
  c.calm();
}

// ------------------------------------------------------------------ the patch of forest floor
function island(c) {
  const R = rng(5), rings = 15, segs = 44, P = PAL, col = new THREE.Color(), tmp = new THREE.Color();
  const pos = [], cols = [], idx = [];
  const rim = (a) => ISLAND_R * (1 + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(7 * a + 2));
  const push = (x, y, z, hex) => { col.setHex(c.hex(hex)); pos.push(x, y, z); cols.push(col.r, col.g, col.b); };
  const greens = [P.moss, P.mossDark, P.mossLight, P.grass];
  // worn trail from the front edge up to the serving window
  const trail = [[5.8, 10.8], [4.6, 7.6], [3.0, 4.6], [1.2, 2.4], [-0.3, 0.7]];
  const onTrail = (x, z) => { let d = 99; for (let i = 0; i < trail.length - 1; i++) { const [ax, az] = trail[i], [bx, bz] = trail[i + 1]; const t = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); } return d; };
  push(0, groundY(0, 0), 0, P.moss);
  const depth = [0, 0.7, 1.7, 2.9], shrink = [1, 0.96, 0.78, 0.4], strata = [P.mossDark, P.soil, mix(P.soil, P.soilLow, 0.5), P.soilLow];
  for (let i = 1; i <= rings + 3; i++) for (let s = 0; s < segs; s++) {
    const a = (s / segs) * Math.PI * 2 + (i % 2) * (Math.PI / segs), under = i - rings;
    if (under <= 0) {
      const r = rim(a) * Math.pow(i / rings, 0.9) * (i < rings ? 1 + (R() - 0.5) * 0.012 : 1), x = Math.sin(a) * r, z = Math.cos(a) * r;
      tmp.setHex(P.moss).lerp(new THREE.Color(greens[Math.floor(R() * 2.2 + (Math.sin(x * 0.7) * Math.cos(z * 0.6) > 0.2 ? 1.5 : 0)) % 4]), 0.55);
      const t = 1 - THREE.MathUtils.smoothstep(onTrail(x, z), 0.5, 1.6); tmp.lerp(new THREE.Color(P.path), t * 0.85);
      const dc = Math.hypot(x - CAFE.x, z - CAFE.z); tmp.lerp(new THREE.Color(P.mossDark), 0.5 * (1 - THREE.MathUtils.smoothstep(dc, 1.5, 4)));
      push(x, groundY(x, z), z, tmp.getHex());
    } else {
      const r = rim(a) * shrink[under] * (1 + (R() - 0.5) * 0.08), x = Math.sin(a) * r, z = Math.cos(a) * r;
      push(x, groundY(Math.sin(a) * rim(a), Math.cos(a) * rim(a)) - depth[under] - R() * 0.3, z, strata[under]);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + (s + 1) % segs);
  for (let i = 1; i < rings + 3; i++) for (let s = 0; s < segs; s++) {
    const a = 1 + (i - 1) * segs + s, b = 1 + (i - 1) * segs + (s + 1) % segs, d = a + segs, e = b + segs;
    if (i % 2) idx.push(a, d, b, b, d, e); else idx.push(a, e, b, a, d, e);
  }
  const bottom = pos.length / 3; push(0, -4.2, 0, P.soilLow);
  for (let s = 0; s < segs; s++) idx.push(bottom, 1 + (rings + 2) * segs + (s + 1) % segs, 1 + (rings + 2) * segs + s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
  c.add(g, {});
}

function grassBlade(c, x, z, h, lean, a, R) {
  const y = groundY(x, z), dx = Math.cos(a), dz = Math.sin(a), w = 0.12 + h * 0.03;
  c.at(M(x, y - 0.1, z), () => {
    c.sway(0.35 + h * 0.12, h, 1.8, R());
    c.at(M(0, 0, 0, 0, -a, 0, 1, 1, 0.3), () => c.tube([[0, 0, 0], [lean * 0.12 * h, h * 0.4, 0], [lean * 0.42 * h, h * 0.78, 0], [lean * 0.85 * h, h, 0]], [w, 0.012], { color: PAL.grassDark, top: R() > 0.6 ? PAL.grassTip : PAL.grass, curve: true, sides: c.form.flat ? 3 : 4 }));
    c.calm();
  });
}
function clover(c, x, z, h, R) {
  c.at(M(x, groundY(x, z), z, 0, R() * 6, 0), () => {
    c.sway(0.3, h, 1.5, R());
    c.tube([[0, 0, 0], [0.08, h * 0.6, 0], [0, h, 0]], 0.035, { color: PAL.mossDark, top: PAL.moss, curve: true, sides: 3 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; c.ball({ m: new THREE.Matrix4().multiplyMatrices(M(0, h, 0, 0, a, 0), M(0.36, 0.03, 0, 0, 0, 0.18, 0.4, 0.05, 0.34)), color: PAL.moss, top: PAL.mossLight, lod: 0.6 }); }
    c.calm();
  });
}
function rock(c, x, z, s, R, sy = 0.7) {
  const j = rng(Math.floor(R() * 1e6));
  c.ball({ m: M(x, groundY(x, z) + s * sy * 0.35, z, 0, R() * 6, 0, s, s * sy, s * (0.8 + R() * 0.3)), color: PAL.rock, top: PAL.rockTop, lod: s > 1 ? 1 : 0.6, warp: (v) => { const k = 1 + (Math.sin(v.x * 5 + j() * 0.2) * Math.cos(v.z * 4 + 1) * 0.12); v.multiplyScalar(k); } });
}

// ------------------------------------------------------------------ the whole scene
// Returns the pieces to draw (each one geometry = one draw call), plus where shadows, halos and light pools go.
export function buildScene(form) {
  const parts = [], shadows = [], halos = [], pools = [];
  const yawTo = (yaw, x, z) => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
  const piece = (name, x, z, yaw, build, o = {}) => {
    const c = new Clay(form); build(c);
    const p = { name, geometry: c.build(), x, y: (o.y ?? groundY(x, z)), z, yaw, bob: o.bob || 0, phase: o.phase || 0, float: o.float || 0, ground: !!o.ground };
    parts.push(p); return p;
  };
  const glowAt = (x, y, z, color, size, pool = 0) => { halos.push({ x, y, z, color, size }); if (pool) pools.push({ x, y, z, r: pool, color }); };

  // floor, and everything that never moves in one piece
  piece('floor', 0, 0, 0, island, { y: 0, ground: true });
  const R = rng(3);
  piece('forest', 0, 0, 0, (c) => {
    // tall grass around the back and sides, thinner at the front so the view stays open
    for (let i = 0; i < 74; i++) {
      const a = R() * Math.PI * 2, front = Math.cos(a) > 0.35;   // a = 0 faces the camera
      if (front && R() < 0.72) continue;
      const r = ISLAND_R * (0.72 + R() * 0.24), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.hypot(x - 5.6, z - 10.4) < 2.6 || Math.hypot(x + 0.2, z - 8.4) < 3 || (x > 4.5 && z > 2.5)) continue;   // keep the trail, the potions and the forage in view
      grassBlade(c, x, z, (front ? 1.6 : 3.2) + R() * (front ? 1.4 : 3.6), 0.25 + R() * 0.5, R() * 6.3, R);
    }
    for (const [x, z, h] of [[6.9, 5.0, 1.1], [-5.2, 7.8, 0.9], [8.6, 6.2, 1.4], [-9.4, 1.6, 1.5], [4.6, -3.8, 1.2], [-4.6, 3.4, 0.7], [7.0, 8.6, 0.8], [2.4, 10.0, 0.6]]) { clover(c, x, z, h, R); shadows.push({ x, z, r: 0.5 }); }
    for (const [x, z, s] of [[4.2, -7.4, 1.7], [5.9, -6.6, 0.8], [-9.6, 5.0, 0.7], [7.3, 7.0, 0.45], [-2.2, 9.6, 0.35], [9.6, -4.6, 0.6], [1.0, 4.8, 0.22], [3.6, 2.4, 0.2], [-5.4, 7.2, 0.28]]) { rock(c, x, z, s, R); shadows.push({ x, z, r: s * 1.15 }); }
    // a fallen twig with a mushroom on it
    c.at(M(-7.6, groundY(-7.6, -6.4) + 0.42, -6.4, 0, 0.7, 0.06), () => {
      c.tube([[-2.2, 0, 0], [0, 0.08, 0], [2.3, 0, 0]], [0.5, 0.42], { color: PAL.bark, top: PAL.barkTop, sides: form.flat ? 6 : 8 });
      for (const x of [-2.22, 2.32]) c.ball({ m: M(x, 0, 0, 0, 0, 0, 0.03, 0.4, 0.4), color: PAL.woodTop, lod: 0.6 });
      c.tube([[0.8, 0.3, 0.2], [1.0, 0.9, 0.5], [1.5, 1.2, 0.7]], [0.12, 0.05], { color: PAL.bark, top: PAL.barkTop, sides: 4 });
      c.at(M(-0.9, 0.42, 0, 0, 0, 0, 0.55), () => puffcap(c, 0.7));
    });
    shadows.push({ x: -7.6, z: -6.4, r: 2.6, rz: 1.0 }); glowAt(-8.2, 1.6, -6.0, PAL.capTop, 2.2, 3.5);
    // forage
    const plant = (fn, x, z, s, ph, yaw = 0) => { c.at(M(x, groundY(x, z), z, 0, yaw, 0, s), () => fn(c, ph)); shadows.push({ x, z, r: 0.8 * s }); };
    plant(emberberry, 7.3, 1.0, 1, 0.5); glowAt(7.3, 1.3, 1.0, DRINK.ember, 2.6, 3.2);
    plant(dewdrop, 8.3, -2.2, 1, 0.8, 2.6); glowAt(7.3, 2.0, -1.6, DRINK.dew, 2.6, 3.4);
    plant(moonpetal, 5.6, -1.6, 1, 0.1); glowAt(5.6, 2.0, -1.6, 0xdcd8ff, 2.2, 3.0);
    plant(mossbulb, 9.2, 2.8, 0.9, 0.3); glowAt(9.2, 1.4, 2.8, DRINK.moss, 2.0, 2.6);
    plant(puffcap, -8.6, -1.8, 1.25, 0.2, 1); glowAt(-8.5, 1.9, -1.7, PAL.capTop, 3.0, 4.2);
    plant(puffcap, 2.2, -8.2, 0.7, 0.9, 2);
    // the four potions on a slice of stump, a little larger than life so they can be judged
    const sx = STUMP.x, sz = STUMP.z, sy = groundY(sx, sz);
    c.cyl(1.75, 1.6, { m: M(sx, sy - 0.05, sz, 0, 0, 0, 1, 0.5, 1), color: PAL.bark, top: PAL.barkTop, sides: form.flat ? 9 : 14 });
    c.cyl(1.45, 1.45, { m: M(sx, sy + 0.44, sz, 0, 0, 0, 1, 0.025, 1), color: PAL.woodTop, lod: 1 });
    POTIONS.forEach((k, i) => { const px = sx - 1.02 + i * 0.68, pz = sz + (i % 2 ? -0.25 : 0.2); c.at(M(px, sy + 0.465, pz, 0, i * 0.7, 0, 0.72), () => potion(c, k)); glowAt(px, sy + 0.75, pz, DRINK[k], 0.9); });
    pools.push({ x: sx, y: sy + 0.8, z: sz, r: 2.6, color: 0xffe2b0 }); shadows.push({ x: sx, z: sz, r: 2.1 });
  }, { y: 0 });

  // the cafe
  const cafe = piece('cafe', CAFE.x, CAFE.z, CAFE.yaw, cafeBeetle, { bob: 0.03, phase: 0.2 });
  const cw = (x, y, z) => { const [wx, wz] = yawTo(CAFE.yaw, x, z); return [CAFE.x + wx, cafe.y + y, CAFE.z + wz]; };
  shadows.push({ x: CAFE.x, z: CAFE.z, r: 3.6, rz: 4.4, yaw: CAFE.yaw });
  let p = cw(2.9, 1.9, -0.3); glowAt(p[0], p[1], p[2], PAL.window, 3.4, 6.5);
  p = cw(0, 1.5, -3.6); glowAt(p[0], p[1], p[2], PAL.sac, 3.6, 5.0);
  p = cw(-1.15, 3.62, 2.05); glowAt(p[0], p[1], p[2], PAL.lantern, 2.2, 4.0);

  // window frame of reference: d = out from the window, s = along the counter
  const win = cw(2.3, 0, -0.3), d = yawTo(CAFE.yaw, 1, 0), s = yawTo(CAFE.yaw, 0, -1);
  const spot = (out, side) => [win[0] + d[0] * out + s[0] * side, win[2] + d[1] * out + s[1] * side];
  const faceWin = Math.atan2(-d[0], -d[1]);
  const who = (name, fn, xz, yaw, o = {}, glow = null) => {
    const q = piece(name, xz[0], xz[1], yaw, fn, o); shadows.push({ x: xz[0], z: xz[1], r: o.shadow || 0.5 });
    if (glow) glowAt(xz[0], q.y + glow.y, xz[1], glow.color, glow.size, glow.pool);
    return q;
  };
  who('golem', golem, spot(1.3, 1.9), faceWin + Math.PI - 0.5, { bob: 0.015, phase: 0.5, shadow: 0.75 }, { y: 1.4, color: PAL.rune, size: 1.3, pool: 2.0 });
  who('hopper', hopper, spot(2.4, -1.0), faceWin + 0.15, { bob: 0.05, phase: 0.1 }, { y: 0.7, color: DRINK.ember, size: 1.5, pool: 2.2 });
  who('drifter', drifter, spot(4.0, 0.8), faceWin - 0.1, { float: 0.16, phase: 0.6 }, { y: 1.0, color: DRINK.dew, size: 1.6, pool: 2.4 });
  who('pillbug', pillbug, spot(5.4, -1.6), faceWin + 0.25, { bob: 0.03, phase: 0.8, shadow: 0.7 }, { y: 0.7, color: DRINK.ember, size: 1.2 });
  who('strider', strider, spot(7.2, 1.6), faceWin - 0.2, { bob: 0.06, phase: 0.3, shadow: 1.3 }, { y: 2.2, color: DRINK.moss, size: 1.7, pool: 2.6 });
  who('spirit', spirit, [-3.4, 6.2], 0.3, { bob: 0.05, phase: 0.0 }, { y: 0.85, color: PAL.player, size: 1.7, pool: 2.6 });
  who('beast', (c) => beast(c, { k: form.chunk ?? 1 }), [-7.2, 4.4], 0.9, { bob: 0.03, phase: 0.4, shadow: 1.0 }, { y: 1.9, color: PAL.player, size: 1.8, pool: 2.6 });

  const at = (name) => parts.find(q => q.name === name);
  const focus = {
    all: { t: [0, 1.4, 1.2], dist: 31, yaw: 0.36, pitch: 0.5 },
    cafe: { t: [CAFE.x + 0.3, 2.0, CAFE.z + 0.3], dist: 17, yaw: 0.55, pitch: 0.4 },
    spirit: { t: [at('spirit').x, at('spirit').y + 0.75, at('spirit').z], dist: 5.2, yaw: 0.5, pitch: 0.28 },
    beast: { t: [at('beast').x, at('beast').y + 1.2, at('beast').z], dist: 8.5, yaw: 0.2, pitch: 0.3 },
    bot: { t: [at('golem').x, at('golem').y + 0.9, at('golem').z], dist: 6.5, yaw: 0.9, pitch: 0.3 },
    potions: { t: [STUMP.x, groundY(STUMP.x, STUMP.z) + 0.8, STUMP.z], dist: 6.5, yaw: 0.1, pitch: 0.42 },
    patrons: { t: [at('drifter').x + 0.9, 1.2, at('drifter').z + 0.2], dist: 13, yaw: 1.15, pitch: 0.4 },
    forage: { t: [7.5, 1.3, 0.2], dist: 11, yaw: 0.12, pitch: 0.36 },
  };
  return { parts, shadows, halos, pools, focus };
}
