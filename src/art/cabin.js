// The cabin inside the Cozy beetle: a roomy, lived-in deck where every station looks like what it does.
//
//   const c = makeCabin(DECK_STATIONS, 18);   scene.add(c.root);
//   each frame: c.tick(t, dt, { glow, max, brewing, hatchOpen })
//
// Layout (deck coordinates, +z is the bow, -x is the beetle's right side where the counter window is):
//   bow: Steer cockpit inside the head dome, chart desk and levers   centre: Launch column with ladder to the turret,
//   and the Map station's round plan table on the rug, where the crew fogs, scouts and pins the way ahead
//   right wall: the Bar's counter with the serving window, register, menu board, and just right of it (facing the
//   window) the brew corner with stove, cauldron and jars (Moss 2026-12-20: brew beside the counter)   left wall: the
//   drink rack, and behind it the Automate bot dock   back left: Exit hatch with the avatar suit on its stand
//   front right: the Kite reel, its string running up through a round skylight, a spare kite pinned to the wall
//   back alcove (the abdomen): the Glow tank, the same sac as the beetle's abdomen outside (art/glow-sac.js),
//   which fills, drains and sloshes with the real meter and the walk.
// Everything static is batched (art/batch.js); only pads, bottles, bots, labels and the live bits are separate.
import * as THREE from 'three';
import { makeGolem, GOLEM_IDS } from './golems.js';
import { wire, polyline, halo, label, circlePts, DECK_STATIONS, DRINKS, makeBottle } from './assets.js';
import { makeBatch, makeDots } from './batch.js';
import { PAPER, paperMat } from './paper.js';
import { makeGlowSac } from './glow-sac.js';
import { lumberAt } from './cafe-beetle.js';

const TAU = Math.PI * 2;
// paper look: the deck is a sheet of dusky plum board, its seams a shade darker (the wire look keeps a black hull)
const DECK = 0x4b3f5c, DECK_ALC = 0x3b4a66, WALL = 0x6a5a78;
const SHELL = 0xd9c9a6, DIM = 0x6f6656, DARK = 0x4a4438, FLOOR = PAPER.on ? 0x3a3049 : 0x1b2026, WOOD = 0x8a7a60, WOOD_D = 0x5a4c3a, HULL = 0x07080b;
const KITE = 0xf4e27a, WARM = 0xffc070, AMBER = 0xffa040, GLOW = 0x9ff5e6, TEAL = 0x7fe0d0, ROSE = 0xff6f91, LILAC = 0xc49bff, BLUE = 0x9fb4ff, MOSS = 0x8be36b, MOSS_D = 0x4f8a3e;
export const CABIN = { rx: 7, rz: 10, wall: 1.6, alcove: { z: -10.6, r: 2.3 } };

const at = (st, id) => st.find(s => s.id === id) || {};
const arc = (cx, cz, r, a0, a1, y, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]; });

export function makeCabin(stations = DECK_STATIONS, rackMax = 18) {
  const root = new THREE.Group(), B = makeBatch(), padRings = {}, bots = {}, bottles = [];
  const { rx, rz, wall } = CABIN, AL = CABIN.alcove;
  const S = id => at(stations, id);

  // ---------------------------------------------------------------- shell: floor, walls, ribs, alcove
  const ell = (k, y, n = 72) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU; return [Math.sin(t) * rx * k, y, Math.cos(t) * rz * k]; });
  const floorShape = new THREE.Shape(); floorShape.absellipse(0, 0, rx, rz, 0, TAU);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(floorShape, 48), PAPER.on ? paperMat({ color: DECK }) : new THREE.MeshBasicMaterial({ color: HULL })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; root.add(floor);
  const alc = new THREE.Mesh(new THREE.CircleGeometry(AL.r, 24), PAPER.on ? paperMat({ color: DECK_ALC }) : new THREE.MeshBasicMaterial({ color: HULL })); alc.rotation.x = -Math.PI / 2; alc.position.set(0, -0.021, AL.z); root.add(alc);
  // wall: base line, top line and posts, with a gap at the back into the abdomen alcove
  const gapA = Math.PI - 0.24;
  const wallPts = (y) => Array.from({ length: 65 }, (_, i) => { const t = -gapA + i / 64 * 2 * gapA; return [Math.sin(t) * rx, y, Math.cos(t) * rz]; });
  B.line(wallPts(0), SHELL).line(wallPts(wall), DIM).line(wallPts(wall * 0.55), DARK);
  for (let i = 0; i <= 64; i += 4) { const p = wallPts(0)[i], q = wallPts(wall)[i]; B.line([p, q], DARK); }
  if (PAPER.on) {   // paper: the wall is a low band of board round the deck, and the rug is cut felt
    const w0 = wallPts(0), w1 = wallPts(wall * 0.55), v = [];
    for (let i = 0; i < 64; i++) v.push(...w0[i], ...w0[i + 1], ...w1[i + 1], ...w0[i], ...w1[i + 1], ...w1[i]);
    B.fill(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), WALL);
    [[2.45, 0x5a3a58], [2.2, 0x8a4a5a], [1.85, 0xb06a4c], [1.3, 0x8a6a3c], [0.7, 0xc08a4c]].forEach(([r, c], i) =>
      B.fill(new THREE.CircleGeometry(r, 30), c, { p: [0.4, 0.002 + i * 0.002, -1.8], r: [-Math.PI / 2, 0, 0], s: [1, 0.75, 1] }));
  }
  // abdomen alcove: a round room behind the deck, its rim glowing faintly teal
  B.line(arc(0, AL.z, AL.r, Math.PI * 0.2, Math.PI * 1.8, 0, 28), SHELL).line(arc(0, AL.z, AL.r, Math.PI * 0.2, Math.PI * 1.8, wall + 0.6, 28), 0x3d6a64);
  for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.2 + Math.PI * 1.6 * i / 8; B.line([[Math.sin(a) * AL.r, 0, AL.z + Math.cos(a) * AL.r], [Math.sin(a) * AL.r, wall + 0.6, AL.z + Math.cos(a) * AL.r]], DARK); }
  // floor boards running bow to stern, and a round rug in the middle of the room
  for (let x = -6.3; x <= 6.3; x += 0.9) { const zz = rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) - 0.25; if (zz > 0.5) B.line([[x, 0, -zz], [x, 0, zz]], FLOOR); }
  for (let z = -8; z <= 8; z += 2.7) for (let x = -6.3; x < 6.3; x += 1.8) { const xx = x + ((z / 2.7) % 2 ? 0.9 : 0); if (Math.hypot(xx / rx, z / rz) < 0.9) B.line([[xx, 0, z], [xx + 0.9, 0, z]], FLOOR); }
  const rugC = [0.4, -1.8];
  [[2.2, 0x5a3a48], [1.85, 0x7a5040], [1.3, 0x5a4a30], [0.7, 0x7a5040]].forEach(([r, c]) => B.line(arc(rugC[0], rugC[1], r, 0, TAU, 0.01, 30).map(([x, y, z]) => [x, y, rugC[1] + (z - rugC[1]) * 0.75]), c));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; B.line([[rugC[0] + Math.sin(a) * 2.2, 0.01, rugC[1] + Math.cos(a) * 2.2 * 0.75], [rugC[0] + Math.sin(a) * 2.45, 0.01, rugC[1] + Math.cos(a) * 2.45 * 0.75]], 0x5a3a48); }
  // ribs: the beetle's shell rising from the wall, arching in overhead (cut short so the camera sees in)
  for (const s of [-1, 1]) for (const z of [-6.5, -3.5, -0.5, 2.5, 5.2]) {
    const x0 = s * rx * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2)), pts = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([x0 * (1 - u * 0.28), wall + Math.sin(u * Math.PI / 2) * 1.6, z]); }
    B.line([[x0, 0, z], ...pts], DARK);
  }

  // ---------------------------------------------------------------- Steer: the cockpit inside the head dome
  { const st = S('steer'), z0 = st.z ?? 7.6;
    // the head's inside: a big round viewport arching over the bow
    const vp = arc(0, 0, 1, -0.75, 0.75, 0, 14).map(([x, , z]) => [x * rx * 0.98, 0, z * rz * 0.98]);
    for (const [y, c] of [[0.6, GLOW], [2.3, GLOW]]) B.line(vp.map(([x, , z]) => [x * (y > 1 ? 0.92 : 1), y, z - (y > 1 ? 0.35 : 0)]), c);
    for (let i = 0; i <= 14; i += 2) { const [x, , z] = vp[i]; B.line([[x, 0.6, z], [x * 0.92, 2.3, z - 0.35]], 0x3d7a72); }
    B.glass(new THREE.PlaneGeometry(rx * 1.1, 1.7), 0x1a4a48, { p: [0, 1.45, rz * 0.9], r: [0.15, 0, 0] });
    // console: a curved desk with levers, a brass compass globe and dials
    const desk = arc(0, z0 - 2.4, 2.6, -0.7, 0.7, 0, 12).map(([x, y, z]) => [x, y, z]);
    B.line(desk.map(([x, , z]) => [x, 0.95, z]), TEAL).line(desk.map(([x, , z]) => [x * 0.88, 0.95, z - 0.45]), TEAL);
    for (const i of [0, 4, 8, 12]) { const [x, , z] = desk[i]; B.line([[x, 0, z], [x, 0.95, z]], 0x3d7a72); }
    B.wire(new THREE.BoxGeometry(2.6, 0.12, 0.5), TEAL, 0x05080a, { p: [0, 0.9, z0 + 0.15] });
    for (const s of [-1, 1]) { B.line([[s * 0.55, 0.95, z0 + 0.05], [s * 0.7, 1.75, z0 - 0.15]], TEAL); B.edges(new THREE.OctahedronGeometry(0.1, 0), ROSE, { p: [s * 0.7, 1.8, z0 - 0.15] }); }
    B.wire(new THREE.IcosahedronGeometry(0.28, 0), WARM, 0x0a0805, { p: [0, 1.3, z0 + 0.25] });
    B.line(circlePts(0.38, 16, 0).map(([x, , z]) => [x, 1.3, z0 + 0.25 + z]), WOOD);
    for (const x of [-1.05, 1.05]) B.line(circlePts(0.14, 10, 0).map(([a, , c]) => [x + a, 1.0 + c, z0 + 0.42]), GLOW, { loop: true });
    // the pilot's cushion
    B.wire(new THREE.CylinderGeometry(0.55, 0.6, 0.18, 8), 0x7a5a8a, 0x0a080c, { p: [0, 0.09, z0 - 1.0] });
    // map table with the route traced on it, a couple of rolled charts
    const mt = [2.6, z0 - 1.8];
    B.wire(new THREE.BoxGeometry(1.5, 0.08, 1.0), WOOD, 0x0a0805, { p: [mt[0], 0.85, mt[1]] });
    for (const [dx, dz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) B.line([[mt[0] + dx, 0, mt[1] + dz], [mt[0] + dx, 0.82, mt[1] + dz]], WOOD_D);
    B.line([[mt[0] - 0.6, 0.9, mt[1] - 0.35], [mt[0] - 0.2, 0.9, mt[1] - 0.05], [mt[0] + 0.05, 0.9, mt[1] - 0.25], [mt[0] + 0.35, 0.9, mt[1] + 0.15], [mt[0] + 0.6, 0.9, mt[1] + 0.3]], GLOW);
    B.edges(new THREE.ConeGeometry(0.08, 0.2, 4), ROSE, { p: [mt[0] + 0.6, 1.0, mt[1] + 0.3] });
    for (const dz of [-0.2, 0.05]) B.wire(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6).rotateZ(Math.PI / 2), 0xfff1cc, 0x0a0805, { p: [mt[0] - 0.1, 0.96, mt[1] + 0.6 + dz] });
  }

  // ---------------------------------------------------------------- Launch: the column up to the turret
  const L = S('launch'), lx = L.x ?? 0, lz = (L.z ?? 2.4) + 1.3;
  { B.wire(new THREE.CylinderGeometry(0.6, 0.75, 3.4, 8, 2), ROSE, 0x0a0508, { p: [lx, 1.7, lz] });
    B.line(circlePts(1.0, 16, 3.5).map(([x, y, z]) => [lx + x, y, lz + z]), ROSE).line(circlePts(1.2, 16, 3.55).map(([x, y, z]) => [lx + x, y, lz + z]), 0x7a4050);
    // ladder up the column's back, to the hatch in the ceiling where the gunner pops out on top
    for (const s of [-0.32, 0.32]) B.line([[lx + s, 0, lz - 0.85], [lx + s, 3.4, lz - 0.72]], WOOD);
    for (let y = 0.35; y < 3.3; y += 0.42) B.line([[lx - 0.32, y, lz - 0.85 + y * 0.04], [lx + 0.32, y, lz - 0.85 + y * 0.04]], WOOD);
    // the loading hopper, and a periscope with its eyepiece
    B.wire(new THREE.CylinderGeometry(0.42, 0.22, 0.5, 6), ROSE, 0x0a0508, { p: [lx + 0.9, 1.25, lz + 0.1] });
    B.line([[lx + 0.6, 1.0, lz + 0.1], [lx + 0.5, 0.9, lz + 0.1]], 0x7a4050);
    B.line([[lx - 0.65, 1.2, lz - 0.3], [lx - 0.95, 1.2, lz - 0.6], [lx - 0.95, 3.3, lz - 0.6]], 0xc4b490);
    B.wire(new THREE.BoxGeometry(0.22, 0.16, 0.3), 0xc4b490, 0x07060a, { p: [lx - 0.95, 1.2, lz - 0.75] });
    // tally of good shots chalked on the column
    for (let i = 0; i < 6; i++) B.line([[lx + 0.48 + i * 0.07, 1.9, lz - 0.45], [lx + 0.48 + i * 0.07, 2.2, lz - 0.45]], 0xfff1cc);
  }

  // ---------------------------------------------------------------- Counter: the serving window on the right wall
  const Cn = S('counter'), cx = (Cn.x ?? -5) - 1.0, cz = Cn.z ?? 0;
  { B.wire(new THREE.BoxGeometry(0.9, 1.0, 3.8), WARM, 0x0a0805, { p: [cx, 0.5, cz] });
    B.wire(new THREE.BoxGeometry(1.1, 0.08, 4.0), WARM, 0x0a0805, { p: [cx + 0.05, 1.04, cz] });
    for (let z = -1.6; z <= 1.6; z += 0.8) B.line([[cx + 0.46, 0.1, cz + z], [cx + 0.46, 0.9, cz + z]], 0x8a6a48);
    // the window with shutters folded open, and a small inner awning
    const wx = -rx * Math.sqrt(1 - (cz / rz) ** 2) + 0.12;
    B.glass(new THREE.PlaneGeometry(3.0, 1.0), AMBER, { p: [wx, 1.75, cz], r: [0, Math.PI / 2, 0] });
    B.line([[wx, 1.25, cz - 1.5], [wx, 2.25, cz - 1.5], [wx, 2.25, cz + 1.5], [wx, 1.25, cz + 1.5]], WARM, { loop: true });
    for (const s of [-1, 1]) B.line([[wx, 1.25, cz + s * 1.5], [wx + 0.55, 1.25, cz + s * 1.85], [wx + 0.55, 2.25, cz + s * 1.85], [wx, 2.25, cz + s * 1.5]], 0x8a6a48);
    for (let i = 0; i <= 6; i++) { const z = cz - 1.6 + i * 3.2 / 6; B.line([[wx, 2.45, z], [wx + 0.45, 2.3 - (i % 2) * 0.08, z]], i % 2 ? 0xfff1cc : WARM); }
    // register, cup stacks, tip jar, a pastry dome
    B.wire(new THREE.BoxGeometry(0.5, 0.35, 0.5), 0xc4b490, 0x07060a, { p: [cx + 0.05, 1.26, cz - 1.4] });
    B.line([[cx + 0.3, 1.43, cz - 1.55], [cx + 0.3, 1.6, cz - 1.5], [cx + 0.3, 1.6, cz - 1.3], [cx + 0.3, 1.43, cz - 1.25]], 0xc4b490);
    for (let i = 0; i < 3; i++) B.wire(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 6), 0xfff1cc, 0x0a0805, { p: [cx + 0.25, 1.17 + i * 0.13, cz + 0.9] });
    for (let i = 0; i < 2; i++) B.wire(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 6), 0xfff1cc, 0x0a0805, { p: [cx + 0.25, 1.17 + i * 0.13, cz + 1.2] });
    B.wire(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 6), GLOW, null, { p: [cx + 0.2, 1.21, cz + 1.6] });
    B.edges(new THREE.IcosahedronGeometry(0.04, 0), WARM, { p: [cx + 0.2, 1.15, cz + 1.6] });
    B.wire(new THREE.SphereGeometry(0.3, 8, 4, 0, TAU, 0, Math.PI / 2), 0xbfefff, null, { p: [cx + 0.1, 1.08, cz - 0.4] });
    for (const dz of [-0.1, 0.1]) B.edges(new THREE.CylinderGeometry(0.1, 0.12, 0.07, 6), 0xff9f6b, { p: [cx + 0.1, 1.12, cz - 0.4 + dz] });
    // menu board on the wall behind the server: one line per drink, in its colour
    const mz = cz + 2.6, mxx = -rx * Math.sqrt(1 - (mz / rz) ** 2) + 0.35;
    B.wire(new THREE.PlaneGeometry(1.2, 0.9), WOOD, 0x0a0c0a, { p: [mxx, 2.0, mz], r: [0, Math.PI / 2 + 0.3, 0] });
    [0xff8a3d, 0x5cc8ff, 0x8be36b].forEach((c, i) => B.line([[0, 0.22 - i * 0.2, -0.35], [0, 0.22 - i * 0.2, 0.25]], c, { t: { p: [mxx + 0.02, 2.0, mz], r: [0, 0.3, 0] } }));
    // cups on hooks along the wall
    for (let i = 0; i < 4; i++) { const z = cz + 3.3 + i * 0.35, x = -rx * Math.sqrt(1 - (z / rz) ** 2) + 0.2; B.line([[x, 2.3, z], [x + 0.1, 2.2, z]], WOOD); B.edges(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 6), [0xff9f6b, 0xfff1cc, 0xc49bff, 0x5cc8ff][i], { p: [x + 0.12, 2.1, z] }); }
  }
  const winGlow = halo(AMBER, 5, 0.3); winGlow.position.set(-rx + 0.6, 1.8, cz); root.add(winGlow);

  // ---------------------------------------------------------------- Brew: stove, cauldron, jars, drying herbs
  // just right of the counter as you face the window (toward the stern): the Bar's brew spot (sim/bar.js barSpot)
  const Br = S('brew'), bx = (Br.x ?? -3.3) - 1.3, bz = (Br.z ?? -3.4) - 0.9;
  let cauldronGlow;
  { B.wire(new THREE.CylinderGeometry(1.0, 1.1, 0.5, 8), 0x9a6a4a, 0x0a0605, { p: [bx, 0.25, bz] });
    for (let i = 0; i < 8; i += 2) { const a = i / 8 * TAU + 0.4; B.wire(new THREE.BoxGeometry(0.22, 0.14, 0.04), AMBER, null, { p: [bx + Math.sin(a) * 1.08, 0.25, bz + Math.cos(a) * 1.08], r: [0, a, 0] }); }
    B.wire(new THREE.SphereGeometry(1.0, 9, 5, 0, TAU, Math.PI / 2, Math.PI / 2), LILAC, 0x07050a, { p: [bx, 1.45, bz] });
    B.line(circlePts(1.0, 18, 1.45).map(([x, y, z]) => [bx + x, y, bz + z]), LILAC);
    for (const s of [-1, 1]) B.line([[bx, 1.4, bz + s * 1.0], [bx, 1.55, bz + s * 1.25], [bx, 1.3, bz + s * 1.25]], LILAC);
    // a long stirring paddle leaning in
    B.line([[bx + 0.3, 1.2, bz + 0.2], [bx + 0.9, 2.6, bz + 0.6]], WOOD);
    cauldronGlow = halo(LILAC, 3.6, 0.45); cauldronGlow.position.set(bx, 1.7, bz); root.add(cauldronGlow);
    // jar shelves on the wall behind the stove
    const jz = bz - 1.35, jx = -rx * Math.sqrt(1 - (jz / rz) ** 2) + 0.5;
    for (const y of [1.1, 1.75, 2.4]) B.line([[jx, y, jz + 0.8], [jx + 0.12, y, jz - 0.8]], WOOD);
    const JAR = [0xff8a3d, 0x5cc8ff, 0x8be36b, 0xc49bff, 0xffd27a, 0xff6f91];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const z = jz + 0.55 - i * 0.55, h = 0.22 + ((r + i) % 3) * 0.07;
      B.wire(new THREE.CylinderGeometry(0.12, 0.13, h, 6), JAR[(r * 3 + i) % 6], null, { p: [jx + 0.1 + i * 0.05, 1.1 + r * 0.65 + h / 2, z] }); }
    // herbs drying on a string over the stove
    const hs = []; for (let i = 0; i <= 8; i++) hs.push([bx + 0.6, 3.0 - Math.sin(i / 8 * Math.PI) * 0.25, bz - 1.1 + i * 0.28]); B.line(hs, 0x6a5a48);
    for (let i = 1; i < 8; i += 2) { const [x, y, z] = hs[i]; B.line([[x, y, z], [x, y - 0.4, z]], MOSS_D); for (const s of [-1, 1]) B.line([[x, y - 0.2, z], [x, y - 0.35, z + s * 0.1]], MOSS); }
    // mortar and pestle on a crate, in the corner by the jars
    const kx = bx + 0.2, kz = bz - 1.9;
    B.wire(new THREE.BoxGeometry(0.6, 0.6, 0.6), WOOD, 0x0a0805, { p: [kx, 0.3, kz] });
    B.wire(new THREE.SphereGeometry(0.2, 7, 3, 0, TAU, Math.PI / 2, Math.PI / 2), 0xc4b490, 0x07060a, { p: [kx, 0.82, kz] });
    B.line([[kx, 0.75, kz], [kx + 0.15, 1.05, kz + 0.1]], 0xc4b490);
  }
  // the drink rack: three shelves of bottles on the left wall, across the room from the window, fed down a pipe to the launcher
  const rz0 = -0.6, rxx = rx * Math.sqrt(1 - ((rz0 + 1.3) / rz) ** 2) - 0.55, perShelf = Math.ceil(rackMax / 3);
  for (let r = 0; r < 3; r++) B.line([[rxx, 1.3 + r * 0.7, rz0 - 0.2], [rxx, 1.3 + r * 0.7, rz0 + perShelf * 0.46]], DIM);
  B.line([[rxx, 0, rz0 - 0.2], [rxx, 2.9, rz0 - 0.2]], WOOD_D).line([[rxx, 0, rz0 + perShelf * 0.46], [rxx, 2.9, rz0 + perShelf * 0.46]], WOOD_D);
  // each slot holds one bottle of every drink; setBottle(slot, drinkIndex) shows the right one (-1 = empty)
  for (let i = 0; i < rackMax; i++) {
    const b = new THREE.Group(); b.position.set(rxx - 0.02, 1.3 + Math.floor(i / perShelf) * 0.7, rz0 + (i % perShelf) * 0.46); b.visible = false;
    b.userData.kinds = DRINKS.map(d => { const k = makeBottle(d.id); k.scale.setScalar(0.85); k.rotation.y = i * 1.3; k.visible = false; b.add(k); return k; });
    root.add(b); bottles.push(b);
  }
  // a glowing feed pipe from the rack along the floor to the launcher column
  B.line([[rxx - 0.1, 0.3, rz0 + perShelf * 0.46], [rxx - 0.6, 0.06, rz0 + perShelf * 0.46 + 0.4], [lx + 1.2, 0.06, lz - 0.2], [lx + 0.7, 0.4, lz - 0.1]], ROSE);

  // ---------------------------------------------------------------- Automate: the bot dock, on the left wall behind the rack
  const Au = S('automate'), ax = Au.x ?? 3.6, az = Au.z ?? -2.4;
  const bench = [ax - 0.1, az + 1.75];
  { // charging alcoves along the left wall, each with a cable and a plug light (the bots park in front: content/bots.js bay)
    for (const z of [-1.6, -2.75, -3.9, -5.0]) { const x = rx * Math.sqrt(1 - (z / rz) ** 2) - 0.12, a = Math.atan2(x / rx ** 2, z / rz ** 2), tx = Math.cos(a) * 0.5, tz = -Math.sin(a) * 0.5;
      B.line([[x - tx, 0, z - tz], [x - tx, 2.5, z - tz], [x + tx, 2.5, z + tz], [x + tx, 0, z + tz]], BLUE);
      B.line([[x, 2.5, z], [x - 0.3, 2.0, z + 0.15], [x - 0.15, 1.5, z + 0.25]], 0x3a4a70); }
    // workbench with tools, a spare bot head, a schematic propped at the back
    B.wire(new THREE.BoxGeometry(1.6, 0.08, 0.8), WOOD, 0x0a0805, { p: [bench[0], 0.9, bench[1]], r: [0, -0.3, 0] });
    for (const [dx, dz] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) { const c = Math.cos(-0.3), sn = Math.sin(-0.3); B.line([[bench[0] + dx * c + dz * sn, 0, bench[1] - dx * sn + dz * c], [bench[0] + dx * c + dz * sn, 0.86, bench[1] - dx * sn + dz * c]], WOOD_D); }
    B.wire(new THREE.BoxGeometry(0.5, 0.36, 0.4), BLUE, 0x05070a, { p: [bench[0] - 0.35, 1.12, bench[1] - 0.05], r: [0, -0.3, 0.2] });
    B.line([[bench[0] + 0.2, 0.96, bench[1]], [bench[0] + 0.6, 0.96, bench[1] - 0.2]], 0xc4b490).line([[bench[0] + 0.6, 0.96, bench[1] - 0.2], [bench[0] + 0.68, 0.96, bench[1] - 0.08], [bench[0] + 0.55, 0.96, bench[1] - 0.1]], 0xc4b490);
    B.wire(new THREE.PlaneGeometry(0.9, 0.6), BLUE, 0x05070f, { p: [bench[0] + 0.1, 1.3, bench[1] + 0.3], r: [-0.2, -0.3, 0] });
    B.line([[-0.3, -0.15, 0], [-0.1, 0.15, 0], [0.1, 0.0, 0], [0.3, 0.2, 0]], BLUE, { t: { p: [bench[0] + 0.1, 1.3, bench[1] + 0.29], r: [-0.2, -0.3 + Math.PI, 0] } });
  }

  // ---------------------------------------------------------------- Exit: the hatch avatars leave by, and the suit stand
  const Ex = S('exit'), exx = (Ex.x ?? 3.8) + 1.4, exz = (Ex.z ?? -6) - 0.9;
  const hatchDoor = new THREE.Group();
  { const hz = exz - 0.2, hx = rx * Math.sqrt(1 - (hz / rz) ** 2) - 0.08, a = Math.atan2(hx / rx ** 2, hz / rz ** 2);   // wall normal angle
    const tx = Math.cos(a), tz = -Math.sin(a);   // along the wall
    const ring = (r, y0, c) => B.line(Array.from({ length: 17 }, (_, i) => { const t = i / 16 * TAU; return [hx + tx * Math.sin(t) * r, y0 + Math.cos(t) * r * 1.15, hz + tz * Math.sin(t) * r]; }), c);
    ring(0.95, 1.15, BLUE); ring(1.12, 1.15, 0x3a4a70);
    hatchDoor.position.set(hx - 0.02, 1.15, hz); hatchDoor.rotation.y = a; root.add(hatchDoor);
    const pivot = new THREE.Group(); pivot.position.x = -0.92; hatchDoor.add(pivot);
    const d = wire(new THREE.CircleGeometry(0.92, 12).scale(1, 1.15, 1).translate(0.92, 0, 0), BLUE, 0x05060a); pivot.add(d);
    pivot.add(polyline(circlePts(0.12, 8).map(([x, , z]) => [0.92 + x, z, 0.02]), BLUE, { loop: true }));
    hatchDoor.userData.pivot = pivot;
    // doormat and a lantern by the door
    B.line(arc(exx - 0.6, exz + 0.3, 0.7, 0, TAU, 0.01, 12).map(([x, y, z]) => [x, y, exz + 0.3 + (z - exz - 0.3) * 0.6]), 0x7a5040);
    B.line([[hx - 0.3, 0, hz + 1.5], [hx - 0.3, 2.4, hz + 1.5], [hx - 0.6, 2.4, hz + 1.5]], WOOD);
    B.wire(new THREE.OctahedronGeometry(0.16, 0), 0xffd27a, null, { p: [hx - 0.6, 2.2, hz + 1.5] });
    // the Beast suit hanging on its stand: a line frame waiting for a spirit to ride as its head
    const sx = exx - 1.6, sz = exz + 1.6;
    B.line([[sx, 0, sz], [sx, 2.0, sz]], WOOD).line([[sx - 0.35, 0, sz - 0.2], [sx, 0.1, sz], [sx + 0.35, 0, sz - 0.2]], WOOD).line([[sx - 0.5, 2.0, sz], [sx + 0.5, 2.0, sz]], WOOD);
    const spine = []; for (let i = 0; i <= 10; i++) { const u = i / 10; spine.push([sx - 0.55 + u * 1.1, 1.75 - Math.sin(u * Math.PI) * 0.18 + (u > 0.85 ? (u - 0.85) * 1.2 : 0), sz]); }
    B.line(spine, 0xffb4a6).line([[sx - 0.55, 1.75, sz], [sx - 0.75, 2.05, sz]], 0xffb4a6);
    for (const [u, d] of [[0.15, 1], [0.8, -1]]) for (const s of [-0.08, 0.08]) { const [x0, y0] = spine[Math.round(u * 10)];
      B.line([[x0, y0, sz + s], [x0 + 0.12 * d, y0 - 0.32, sz + s], [x0 - 0.08 * d, y0 - 0.62, sz + s], [x0 + 0.04 * d, y0 - 0.85, sz + s]], 0xffb4a6); }
    B.line(circlePts(0.2, 10, 0).map(([x, , z]) => [sx - 0.8 + x * 0.3, 2.12 + z, sz + x]), 0x7a5a6a, { loop: true });
  }
  const hatchGlow = halo(BLUE, 3, 0.15); hatchGlow.position.set(exx + 0.6, 1.2, exz - 0.2); root.add(hatchGlow);

  // ---------------------------------------------------------------- the abdomen tank: Glow you can see
  // the very sac the beetle carries outside (Moss 2026-12-16), here on a pedestal: it swells with the Glow, its
  // liquid sloshes in step with the walk, and it blinks pink when low
  const TK = { x: 0, z: AL.z + 0.1, r: 1.25, y0: 0.3, size: 1.75 };
  { B.wire(new THREE.CylinderGeometry(TK.r + 0.25, TK.r + 0.35, TK.y0, 10), GLOW, 0x041210, { p: [TK.x, TK.y0 / 2, TK.z] });
    B.line(circlePts(TK.r + 0.3, 20, TK.y0 + 0.02).map(([x, yy, z]) => [TK.x + x, yy, TK.z + z]), WOOD);
    // three brass cradle arms that hold the sac
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5, c = Math.cos(a), s2 = Math.sin(a);
      B.line([[TK.x + c * (TK.r + 0.1), TK.y0, TK.z + s2 * (TK.r + 0.1)], [TK.x + c * (TK.r + 0.55), TK.y0 + 0.9, TK.z + s2 * (TK.r + 0.55)], [TK.x + c * (TK.r + 0.75), TK.y0 + 1.6, TK.z + s2 * (TK.r + 0.75)]], WOOD); }
    // pipes from the tank out to the launcher column and the cockpit: the Glow that runs everything
    for (const s of [-1, 1]) B.line([[TK.x + s * (TK.r + 0.2), TK.y0 + 0.1, TK.z], [TK.x + s * 1.9, 0.08, TK.z + 2.2], [TK.x + s * 1.2, 0.08, lz - 1.5], [lx + s * 0.6, 0.3, lz - 0.6]], 0x3d7a72);
    B.line([[lx, 0.08, lz + 0.8], [0, 0.08, (S('steer').z ?? 7.6) - 0.6]], 0x3d7a72);
  }
  const sacTank = makeGlowSac({ size: TK.size });
  const tank = sacTank.root; tank.position.set(TK.x, TK.y0 + sacTank.AR[1] * 1.0, TK.z - sacTank.AZ); root.add(tank);
  const tankLbl = label('Glow', GLOW); tankLbl.scale.multiplyScalar(0.8); tankLbl.position.set(TK.x, TK.y0 + sacTank.AR[1] * 2.3 + 0.7, TK.z); root.add(tankLbl);

  // ---------------------------------------------------------------- Map: the round plan table on the rug
  // a low eight-sided table whose top is the map itself: the route traced in teal, dark fog blotches, a compass rose,
  // charts rolled up beside it and a lantern hung over it. Gold pins stand on it, one per marker the crew has set.
  const Mp = S('map'), MT = { x: (Mp.x ?? 0) + 0.2, z: (Mp.z ?? -3.6) + 2.0, r: 1.15, y: 0.78 };
  const mapPins = [];
  { const oct = (r, y) => Array.from({ length: 9 }, (_, i) => { const a = (i + 0.5) / 8 * TAU; return [MT.x + Math.sin(a) * r, y, MT.z + Math.cos(a) * r]; });
    B.wire(new THREE.CylinderGeometry(MT.r, MT.r, 0.08, 8).rotateY(TAU / 16), WOOD, 0x0a0805, { p: [MT.x, MT.y, MT.z] });
    B.line(oct(MT.r + 0.08, MT.y + 0.05), WOOD_D);
    for (let i = 0; i < 8; i += 2) { const a = (i + 0.5) / 8 * TAU; B.line([[MT.x + Math.sin(a) * MT.r * 0.8, MT.y - 0.04, MT.z + Math.cos(a) * MT.r * 0.8], [MT.x + Math.sin(a) * MT.r * 0.95, 0, MT.z + Math.cos(a) * MT.r * 0.95]], WOOD_D); }
    B.line([[MT.x, 0.05, MT.z], [MT.x, MT.y - 0.04, MT.z]], WOOD_D);
    // the map on top: the corridor's edges, the route winding up it, the creek across, fog blotches over the far end
    const top = MT.y + 0.045, sk = 0.7;
    B.line([[MT.x - sk, top, MT.z - sk * 0.95], [MT.x - sk * 0.9, top, MT.z + sk * 0.95]], MOSS_D).line([[MT.x + sk, top, MT.z - sk * 0.95], [MT.x + sk * 0.9, top, MT.z + sk * 0.95]], MOSS_D);
    B.line([[0, -0.85], [0.18, -0.45], [-0.15, -0.1], [0.05, 0.3], [-0.12, 0.6]].map(([x, z]) => [MT.x + x, top + 0.005, MT.z + z]), GLOW);
    B.line([[-0.75, 0.05], [-0.4, 0.1], [0, 0.02], [0.4, 0.09], [0.75, 0.04]].map(([x, z]) => [MT.x + x, top + 0.005, MT.z + z]), 0x5cc8ff);
    B.glass(new THREE.CircleGeometry(0.42, 7).rotateX(-Math.PI / 2), 0x1a2a28, { p: [MT.x + 0.2, top + 0.008, MT.z + 0.62] });
    B.glass(new THREE.CircleGeometry(0.3, 6).rotateX(-Math.PI / 2), 0x1a2a28, { p: [MT.x - 0.35, top + 0.008, MT.z + 0.75] });
    // a compass rose in the corner
    B.line([[MT.x - 0.75, top + 0.01, MT.z - 0.5], [MT.x - 0.55, top + 0.01, MT.z - 0.5]], WARM).line([[MT.x - 0.65, top + 0.01, MT.z - 0.62], [MT.x - 0.65, top + 0.01, MT.z - 0.32]], WARM);
    B.edges(new THREE.ConeGeometry(0.05, 0.12, 3).rotateX(Math.PI / 2), WARM, { p: [MT.x - 0.65, top + 0.03, MT.z - 0.28] });
    // charts rolled up on a stool, and a lantern on a hook over the table
    B.wire(new THREE.CylinderGeometry(0.32, 0.36, 0.45, 6), WOOD, 0x0a0805, { p: [MT.x + 1.75, 0.225, MT.z - 0.4] });
    for (const [dz, c] of [[-0.12, 0xfff1cc], [0.1, 0xe8d8b0], [0, 0xc4b490]]) B.wire(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6).rotateZ(Math.PI / 2).rotateY(0.4), c, 0x0a0805, { p: [MT.x + 1.75, 0.52 + (c === 0xc4b490 ? 0.1 : 0), MT.z - 0.4 + dz] });
    B.line([[MT.x, 3.5, MT.z], [MT.x, 2.6, MT.z]], 0x4a4030);
    B.wire(new THREE.OctahedronGeometry(0.2, 0), 0xffd27a, null, { p: [MT.x, 2.45, MT.z] });
    const lamp = halo(0xffd27a, 2.6, 0.3); lamp.position.set(MT.x, 2.45, MT.z); root.add(lamp);
    const mapGlow = halo(MOSS, 2.4, 0.18); mapGlow.position.set(MT.x, top + 0.2, MT.z); root.add(mapGlow);
    // the pins: shown one per marker (tick({ marks }))
    const spots = [[0.05, -0.5], [0.15, -0.2], [-0.1, 0.12], [0.08, 0.36], [-0.05, 0.55], [0.3, 0.7], [-0.4, 0.3], [0.45, -0.1]];
    for (const [x, z] of spots) { const pin = new THREE.Group();
      pin.add(polyline([[0, 0, 0], [0, 0.2, 0]], 0xd9c9a6)); const head = wire(new THREE.OctahedronGeometry(0.06, 0), 0xffd27a, 0x2a2010); head.position.y = 0.22; pin.add(head);
      pin.position.set(MT.x + x, top, MT.z + z); pin.visible = false; root.add(pin); mapPins.push(pin); }
  }

  // ---------------------------------------------------------------- home comforts: hammock, plants, shelf, lamps, pet
  { // a hammock between two ribs on the left, a spirit-sized pillow in it
    const h0 = [6.0, 2.2, 2.5], h1 = [5.3, 2.2, -0.5], hm = []; for (let i = 0; i <= 10; i++) { const u = i / 10; hm.push([h0[0] + (h1[0] - h0[0]) * u, 2.2 - Math.sin(u * Math.PI) * 0.9, h0[2] + (h1[2] - h0[2]) * u]); }
    B.line(hm, 0xc49bff).line(hm.map(([x, y, z]) => [x - 0.4, y + 0.05, z - 0.1]), 0x8a6aa0);
    for (let i = 1; i < 10; i += 2) B.line([hm[i], [hm[i][0] - 0.4, hm[i][1] + 0.05, hm[i][2] - 0.1]], 0x8a6aa0);
    B.wire(new THREE.SphereGeometry(0.25, 6, 4).scale(1, 0.5, 1.4), 0xfff1cc, 0x0a0805, { p: [5.55, 1.45, 1.6] });
    // potted mushrooms and a fern
    for (const [x, z, c, k] of [[-2.3, 7.4, 0x6fa8ff, 1], [2.5, -3.6, 0xff9f6b, 0.8], [-6.0, -2.5, 0xc49bff, 0.9], [1.8, 8.4, 0x8be36b, 0.7]]) {
      B.wire(new THREE.CylinderGeometry(0.28 * k, 0.2 * k, 0.4 * k, 6), 0x9a6a4a, 0x0a0605, { p: [x, 0.2 * k, z] });
      B.line([[x, 0.4 * k, z], [x + 0.05, 0.85 * k, z]], 0xd9c9a6);
      B.wire(new THREE.SphereGeometry(0.3 * k, 7, 3, 0, TAU, 0, Math.PI / 2), c, 0x07060a, { p: [x + 0.05, 0.82 * k, z] });
    }
    // a moss patch creeping in from the wall, with tiny mushrooms
    for (let i = 0; i < 26; i++) { const a = -0.25 + i * 0.03, r = 6.5 - (i % 5) * 0.12, x = Math.sin(Math.PI / 2 + a) * r * (rx / rx), z = Math.cos(Math.PI / 2 + a) * r * 1.2 + 4.2;
      B.line([[x, 0, z], [x - 0.05, 0.12 + (i % 3) * 0.07, z + 0.03]], i % 2 ? MOSS : MOSS_D); }
    for (const [x, z, c] of [[6.2, 4.6, 0x6fa8ff], [6.0, 4.0, 0xc49bff]]) { B.line([[x, 0, z], [x, 0.18, z]], 0xd9c9a6); B.edges(new THREE.SphereGeometry(0.09, 6, 2, 0, TAU, 0, Math.PI / 2), c, { p: [x, 0.18, z] }); }
    // a bookshelf by the cockpit
    const bkx = -5.0, bkz = 5.6;
    for (const y of [0.05, 0.75, 1.45]) B.line([[bkx, y, bkz - 0.6], [bkx + 0.25, y, bkz + 0.6]], WOOD);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const h = 0.4 + (i % 3) * 0.1; B.line([[bkx + 0.04 * i * 0.4, 0.05 + r * 0.7, bkz - 0.5 + i * 0.18], [bkx + 0.04 * i * 0.4, 0.05 + r * 0.7 + h, bkz - 0.5 + i * 0.18 + (i === 4 ? 0.1 : 0)]], [0xff9f6b, 0x5cc8ff, 0xfff1cc, 0xc49bff, 0x8be36b, WARM][(i + r) % 6]); }
    // the cafe pet: a pill bug curled asleep in a basket
    const pb = [-1.8, -3.6];
    B.line(arc(pb[0], pb[1], 0.55, 0, TAU, 0.25, 14), WOOD).line(arc(pb[0], pb[1], 0.45, 0, TAU, 0.02, 12), WOOD_D);
    for (let i = 0; i < 6; i++) { const a = -1.3 + i * 0.5; B.line(arc(0, 0, 0.32 - i * 0.012, 0, Math.PI, 0, 6).map(([x, y, z]) => [pb[0] + Math.cos(a) * 0.05 + x * 0, 0.3 + Math.sin((z / 0.32) * Math.PI / 2) * 0.22, pb[1] + Math.sin(a) * 0.3 + x * 0.6]), 0x9fa8b4); }
  }
  // string lights across the ceiling, and a few hanging lamps
  const lightPts = [];
  for (const [a, b] of [[[-6, 3.2, 3], [6, 3.2, 3]], [[-5.6, 3.2, -3], [5.6, 3.2, -3]], [[0, 3.4, 8.5], [0, 3.4, -8.5]]]) {
    const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([a[0] + (b[0] - a[0]) * u, a[1] - Math.sin(u * Math.PI) * 0.5, a[2] + (b[2] - a[2]) * u]); }
    B.line(pts, 0x4a4030); lightPts.push(...pts.filter((_, i) => i % 2));
  }
  const lights = makeDots(lightPts, [0xff9f6b, 0x6fc8ff, 0x8be36b, 0xffd27a], 5); root.add(lights);
  for (const [x, z] of [[-2.8, 3.8], [3.0, 3.8], [-3.0, -3.6]]) { B.line([[x, 3.6, z], [x, 2.9, z]], 0x4a4030); B.wire(new THREE.OctahedronGeometry(0.18, 0), 0xffd27a, null, { p: [x, 2.75, z] }); const h = halo(0xffd27a, 2.2, 0.35); h.position.set(x, 2.75, z); root.add(h); }

  // ---------------------------------------------------------------- Kite: a reel by the front right wall (Moss, 2026-12-16)
  // a wooden spool on a post with a crank, the string running up from it through a round skylight in the shell, and
  // a spare diamond kite with its bow tail pinned to the wall. While anyone flies, the spool turns and the string shows.
  const Kt = S('kite'), KR = { x: (Kt.x ?? -3.3) - 1.35, z: (Kt.z ?? 4.5) + 0.75 }, SKY = [KR.x + 0.7, 3.4, KR.z - 0.3];
  const spool = new THREE.Group(); spool.position.set(KR.x, 1.05, KR.z); spool.rotation.y = 0.5; root.add(spool);
  const kiteString = polyline([[KR.x, 1.25, KR.z], SKY], KITE, { o: 0.8 }); kiteString.visible = false; root.add(kiteString);
  { for (const s of [-1, 1]) B.line([[KR.x + s * 0.3 * Math.cos(0.5), 0, KR.z - s * 0.3 * Math.sin(0.5)], [KR.x + s * 0.3 * Math.cos(0.5), 1.05, KR.z - s * 0.3 * Math.sin(0.5)]], WOOD);   // the post's two uprights
    B.wire(new THREE.BoxGeometry(0.8, 0.08, 0.3), WOOD, 0x0a0805, { p: [KR.x, 0.04, KR.z], r: [0, 0.5, 0] });
    // the skylight: a round hatch in the shell, propped open
    const sky = circlePts(0.55, 14, 0).map(([x, , z]) => [SKY[0] + x, SKY[1], SKY[2] + z]);
    B.line(sky, KITE, { loop: true }).line(sky.map(([x, y, z]) => [x, y + 0.08, z]), WOOD_D, { loop: true });
    B.line([[SKY[0] - 0.55, SKY[1], SKY[2]], [SKY[0] - 0.75, SKY[1] + 0.7, SKY[2] + 0.1], [SKY[0] + 0.3, SKY[1] + 0.85, SKY[2] + 0.2], [SKY[0] + 0.55, SKY[1], SKY[2]]], WOOD);
    // the spare kite on the wall, and its tail of bows
    const wz = KR.z + 1.2, wx = -rx * Math.sqrt(1 - (wz / rz) ** 2) + 0.3, ky = 2.1, t = { p: [wx, ky, wz], r: [0, Math.PI / 2 + 0.45, 0] };
    const D = [[0, 0.5, 0], [0.36, 0.08, 0], [0, -0.72, 0], [-0.36, 0.08, 0]];
    B.line(D, KITE, { loop: true, t }).line([D[0], D[2]], 0xfff1cc, { t }).line([D[1], D[3]], 0xfff1cc, { t });
    B.fill(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...D[0], ...D[1], ...D[2], ...D[0], ...D[2], ...D[3]].map((v, i) => i % 3 === 2 ? -0.01 : v), 3)), 0x07080b, t);
    const tail = [[0, -0.72, 0], [0.12, -0.95, 0.02], [-0.04, -1.18, 0.03], [0.1, -1.4, 0.04]];
    B.line(tail, 0xfff1cc, { t });
    for (const [x, y, z] of tail.slice(1)) B.line([[x - 0.07, y - 0.05, z], [x + 0.07, y + 0.05, z]], KITE, { t }).line([[x - 0.07, y + 0.05, z], [x + 0.07, y - 0.05, z]], KITE, { t });
  }
  { const sp = makeBatch();   // the spool itself (turns while a kite is up): two rims, the wound string, a crank
    const rim = circlePts(0.26, 10, 0).map(([x, , z]) => [0, x, z]);
    sp.line(rim.map(([, y, z]) => [-0.22, y, z]), WOOD, { loop: true }).line(rim.map(([, y, z]) => [0.22, y, z]), WOOD, { loop: true });
    for (let i = 0; i < 10; i += 2) { const [, y, z] = rim[i]; sp.line([[-0.22, y, z], [0.22, y, z]], WOOD_D); }
    for (let k = 0; k < 5; k++) { const r = 0.16; sp.line(circlePts(r, 10, 0).map(([x, , z]) => [-0.16 + k * 0.08, x, z]), KITE, { loop: true }); }
    sp.line([[0.24, 0, 0], [0.34, 0, 0], [0.34, 0.22, 0], [0.44, 0.22, 0]], WOOD);
    spool.add(sp.build());
  }

  // ---------------------------------------------------------------- work spots: where whoever works a station stands
  // posts[station] = { spirit, bot }: each { p: [x, y, z], face (yaw, 0 = +z), pose }. A player's spirit takes the spirit
  // spot, the station's bot (bots.js `station`) takes the bot spot, so both can be there at once (Moss 2026-12-15).
  const face = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
  const spot = (p, f, pose = 'stand') => ({ p, face: typeof f === 'number' ? f : face(p, f), pose });
  const z0 = S('steer').z ?? 7.6;
  const posts = {
    steer: { spirit: spot([0, 0.18, z0 - 1.0], 0, 'sit'), bot: spot([1.45, 0, z0 - 2.0], [2.6, 0, z0 - 1.8]) },             // cushion; Navigator at the map table
    launch: { spirit: spot([lx, 1.35, lz - 1.12], 0, 'climb'), bot: spot([lx + 1.75, 0, lz + 0.15], [lx + 0.9, 0, lz + 0.1]) },   // up the ladder; Launchor at the hopper
    counter: { spirit: spot([cx + 0.9, 0, cz + 0.45], -Math.PI / 2), bot: spot([cx + 1.0, 0, cz - 1.05], -Math.PI / 2) },     // behind the counter, facing the window
    bar: { spirit: spot([cx + 0.9, 0, cz + 0.45], -Math.PI / 2), bot: null },                                                     // the Bar: where the Counter was (sim/bar.js); its brew spot is brew's
    brew: { spirit: spot([bx + 1.3, 0, bz + 0.9], [bx, 0, bz]), bot: spot([bx + 1.55, 0, bz - 0.7], [bx, 0, bz]) },            // either side of the cauldron (the Bar's brew spot too)
    automate: { spirit: spot([bench[0] + 0.25, 0, bench[1] - 0.85], -0.3), bot: null },   // at the workbench
    exit: { spirit: spot([exx - 0.55, 0, exz + 0.3], Math.PI / 2 - 0.3), bot: null },                                             // on the doormat
    map: { spirit: spot([MT.x - 0.2, 0, MT.z - 1.75], [MT.x, 0, MT.z]), bot: null, table: [MT.x, MT.z], around: 1.75 },             // at the plan table (several can stand round it)
    kite: { spirit: spot([KR.x + 0.9, 0, KR.z - 0.6], [KR.x, 0, KR.z]), bot: null },                                               // at the reel (their spirit is up on the string)
  };
  // stand an object on a work spot (who: 'spirit' or 'bot'); returns false if the station has no such spot
  const place = (obj, station, who = 'spirit') => { const q = posts[station]?.[who]; if (!q) return false; obj.position.set(...q.p); obj.rotation.y = q.face; return true; };

  // ---------------------------------------------------------------- station pads and labels
  for (const st of stations) {
    if (st.hidden) continue;   // no pad (the Counter and Brew, since the Bar: content/stations.js)
    const ring = polyline(circlePts(1.25, 32, 0.02), st.color, { loop: true }); ring.position.set(st.x, 0, st.z); root.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.set(st.x, 0.01, st.z); root.add(disc);
    const lb = label(st.name, st.color); lb.position.set(st.x, 3.0, st.z); root.add(lb);
    padRings[st.id] = { ring, disc };
  }
  root.add(B.build({ glassOpacity: 0.45 }));

  // ---------------------------------------------------------------- live bits
  let shown = -1, hatchK = 0;
  const api = {
    root, padRings, bots, bottles, cauldronGlow, tank, hatchDoor, mapPins, spool, avatar: null, posts, place,
    // glow, max: the real meter; phase, moving: the beetle's walk (for the slosh); brewing: the drink colour in the pot (or null); hatchOpen: someone is out as an avatar; kites: how many are flying
    tick(t, dt, { glow = 90, max = 150, ref = 150, brewing = null, hatchOpen = false, phase = 0, moving = 0, marks = 0, kites = 0 } = {}) {
      mapPins.forEach((p, i) => { p.visible = i < marks; if (i === 0) p.position.y = MT.y + 0.045 + (marks ? Math.max(0, Math.sin(t * 4)) * 0.06 : 0); });   // the next one bobs
      const k = 1 - Math.exp(-dt * 3);
      // the tank is the abdomen sac: same swell, liquid and blink; the cabin walks with the body, so the liquid
      // keeps level against the body's roll and sloshes with the lumber
      sacTank.setEnergy(glow, max, ref);
      const lum = lumberAt(phase, moving);
      sacTank.tick(t, dt, { nod: lum.nod, roll: lum.roll, frameZ: lum.roll });
      // it swells from its hinge, so keep it sitting in the cradle, centred over the pedestal
      const sc = sacTank.swell.scale; tank.position.set(TK.x, TK.y0 + 0.08 + (sacTank.AR[1] + 0.05 * TK.size) * sc.y, TK.z - sacTank.AZ * sc.z);
      const n = Math.round(glow); if (n !== shown) { shown = n; tankLbl.material.map.dispose(); const l2 = label(`Glow ${n} / ${Math.round(max)}`, GLOW); tankLbl.material.map = l2.material.map; tankLbl.scale.copy(l2.scale).multiplyScalar(0.8); }
      if (brewing !== undefined) cauldronGlow.material.color.setHex(brewing ?? LILAC);
      cauldronGlow.material.opacity = 0.35 + Math.sin(t * 3) * 0.08;
      hatchK += ((hatchOpen ? 1 : 0) - hatchK) * k; hatchDoor.userData.pivot.rotation.y = -hatchK * 1.6; hatchGlow.material.opacity = 0.15 + hatchK * 0.5;
      lights.material.opacity = 0.75 + Math.sin(t * 2.5) * 0.2;
      kiteString.visible = kites > 0; if (kites) spool.children[0].rotation.x += dt * (0.6 + Math.sin(t * 0.7) * 0.5);   // paying out and reeling in on the breeze
    },
  };
  // bots: built here, parked by deck-view from content/bots.js
  for (const id of GOLEM_IDS) { bots[id] = makeGolem(id); root.add(bots[id]); }
  api.tick(0, 0);
  return api;
}
