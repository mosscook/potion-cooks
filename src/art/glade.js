// The Lantern Glade (sim/glade.js): the safe ring where the run begins. A ring of lantern mushrooms with low stones
// between them and a faint gold line on the ground where the ward is; a gate of two twisted roots on the far (north)
// side, hung with lanterns, and a signpost pointing on to town; stepping stones from the cafe's spot out through the
// gate; the glow spring (a little pool ringed with stones, where the sac tops up); a log bench; moss and night flowers.
//
//   addGlade(B, G, hgt)   B: a batch (art/batch.js), G: { x, z, r } (route.glade), hgt(x, z): ground height.
//                         Returns { lamps: [[x, y, z, size], ...], spring: [x, y, z], gate: [x, y, z] } for the glows
//                         the client animates (game/features/glade.js).
// Static: everything goes into one batch (three draw calls). Angles: a = 0 points north (+z), the way to town.
import * as THREE from 'three';

export const GLADE_COLORS = { lamp: 0xffc46b, lampGlow: 0xffa84a, stalk: 0xd9c9a8, stone: 0x7d8a96, ward: 0xc9a85a,
  root: 0x8a7a60, moss: 0x8be36b, spring: 0x5fe0d0, reed: 0x6fae7a, sign: 0xc8a878, flowers: [0xff9ad5, 0xc9a6ff, 0xfff0a0, 0x9fd8ff] };
const C = GLADE_COLORS, DARK = 0x07060a;
const GATE_HALF = 2.6;   // half the gate's width
// a small fixed generator, so the glade looks the same everywhere without touching the forest's own random order
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const at = (G, a, d) => [G.x + Math.sin(a) * d, G.z + Math.cos(a) * d];

// geometries shared by every part (made once)
const GEO = {
  capTop: new THREE.SphereGeometry(0.9, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2),   // a low dome
  under: new THREE.CircleGeometry(0.8, 6),
  stone: new THREE.CylinderGeometry(0.4, 0.5, 0.5, 5),
  step: new THREE.CylinderGeometry(0.62, 0.7, 0.14, 6),
  lanternGlass: new THREE.OctahedronGeometry(0.17, 0),
  pool: new THREE.CircleGeometry(1.35, 8),
  log: new THREE.CylinderGeometry(0.42, 0.46, 3.2, 6, 1),
  board: new THREE.BoxGeometry(1.5, 0.42, 0.08),
  stump: new THREE.CylinderGeometry(0.5, 0.6, 0.6, 6),
};

// the cap's rim and middle ring, from the dome's own vertices (rows 2 and 1), a touch outside it so the fill can't hide them
const DOME_RINGS = [2, 1].map(row => { const P = GEO.capTop.attributes.position, w = GEO.capTop.parameters.widthSegments, out = [];
  for (let k = 0; k < w; k++) { const i = row * (w + 1) + k; out.push([P.getX(i) * 1.04, P.getY(i) + 0.01, P.getZ(i) * 1.04]); } return out; });
const DOME_APEX = [0, GEO.capTop.parameters.radius + 0.01, 0];
// a low stone or stepping stone: a dark solid with only its top rim drawn (few lines; the iPad line budget is tight)
function slab(B, geo, color, x, y, z, s, rot = 0) {
  const sides = geo.parameters.radialSegments, rt = geo.parameters.radiusTop, top = y + geo.parameters.height / 2 * s[1], rim = [];
  for (let k = 0; k < sides; k++) { const a = rot + k / sides * Math.PI * 2; rim.push([x + Math.sin(a) * rt * s[0], top, z + Math.cos(a) * rt * s[2]]); }
  B.fill(geo, DARK, { p: [x, y, z], r: [0, rot, 0], s }); B.line(rim, color, { loop: true });
}
// a lantern mushroom at (x, z): a bent stalk, a low six-sided dome of a cap, and a glowing pane under it
function lamp(B, x, z, y0, h, s, lean) {
  const tx = x + Math.sin(lean) * 0.25 * h / 2, tz = z + Math.cos(lean) * 0.25 * h / 2, top = y0 + h;
  B.line([[x, y0, z], [x + (tx - x) * 0.3, y0 + h * 0.4, z + (tz - z) * 0.3], [x + (tx - x) * 0.75, y0 + h * 0.78, z + (tz - z) * 0.75], [tx, top, tz]], C.stalk);
  B.line([[x - 0.22 * s, y0, z], [x, y0 + 0.18 * s, z - 0.05], [x + 0.22 * s, y0, z]], C.stalk);   // a flared foot
  const t = { p: [tx, top - 0.02, tz], r: [0, lean, 0], s: [s, s * 0.62, s] };
  B.fill(GEO.capTop, DARK, t);
  B.line(DOME_RINGS[0], C.lamp, { loop: true, t }); B.line(DOME_RINGS[1], C.lamp, { loop: true, t });   // the dome as two rings and three ribs
  for (const k of [0, 2, 4]) B.line([DOME_RINGS[0][k], DOME_RINGS[1][k], DOME_APEX], C.lamp, { t });            // (the iPad line budget is tight)
  B.glass(GEO.under, C.lampGlow, { p: [tx, top - 0.05, tz], r: [Math.PI / 2, 0, 0], s });
  return [tx, top - 0.15, tz];
}
// a twisted root post from (x, z) up h, leaning in towards the gate's middle by `lean` (signed, along x)
function rootPost(B, x, z, y0, h, lean) {
  const pts = [];
  for (let i = 0; i <= 7; i++) { const u = i / 7; pts.push([x + lean * u * u + Math.sin(u * 8) * 0.12, y0 + u * h, z + Math.cos(u * 7) * 0.1]); }
  B.line(pts, C.root);
  for (const d of [-1, 1]) B.line([[x + d * 0.5, y0, z + 0.25 * d], [x + d * 0.15, y0 + 0.4, z], [x, y0 + 0.9, z]], C.root);   // roots into the ground
  return pts.at(-1);
}

export function addGlade(B, G, hgt) {
  const R = rng(4242), y = (x, z) => hgt(x, z), lamps = [];
  const gap = Math.asin(Math.min(1, (GATE_HALF + 0.6) / G.r));   // the gate's half-angle on the ring
  // the ward: a faint gold line on the ground just inside the ring, in dashes, open at the gate
  const N = 72;
  for (let k = 0; k < N; k += 2) {
    const a0 = k / N * Math.PI * 2, a1 = (k + 1.2) / N * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a0), Math.cos(a0))) < gap) continue;
    const pts = [];
    for (let i = 0; i <= 1; i++) { const [px, pz] = at(G, a0 + (a1 - a0) * i, G.r - 0.3); pts.push([px, y(px, pz) + 0.06, pz]); }
    B.line(pts, C.ward);
  }
  // lantern mushrooms round the ring (none across the gate), and low stones between them
  const L = 8;
  for (let k = 0; k < L; k++) {
    const a = gap + 0.25 + (k / (L - 1)) * (Math.PI * 2 - 2 * gap - 0.5), [x, z] = at(G, a, G.r + 0.2);
    const tall = k % 3 === 1, h = tall ? 3.1 : 2 + R() * 0.6, s = tall ? 1.25 : 0.85 + R() * 0.25;
    const p = lamp(B, x, z, y(x, z), h, s, a + Math.PI + (R() - 0.5) * 0.6);   // leaning in, over the glade
    lamps.push([...p, tall ? 3.4 : 2.6]);
    if (k < L - 1) {   // a low stone between this lamp and the next
      const b = a + (0.5 * (Math.PI * 2 - 2 * gap - 0.5)) / (L - 1), [sx, sz] = at(G, b, G.r + 0.1), ss = 0.8 + R() * 0.4;
      slab(B, GEO.stone, C.stone, sx, y(sx, sz) + 0.1, sz, [ss, ss * 0.8, ss], R() * 3);
    }
  }
  // the gate: two root posts either side of the way north, an arch between them, a lantern hanging from each side
  const gz = G.z + Math.sqrt(G.r * G.r - GATE_HALF * GATE_HALF), gy = y(G.x, gz);
  const lt = rootPost(B, G.x - GATE_HALF, gz, y(G.x - GATE_HALF, gz), 4.1, 0.5), rt = rootPost(B, G.x + GATE_HALF, gz, y(G.x + GATE_HALF, gz), 4.4, -0.5);
  const arch = []; for (let i = 0; i <= 10; i++) { const u = i / 10; arch.push([lt[0] + (rt[0] - lt[0]) * u, lt[1] + (rt[1] - lt[1]) * u + Math.sin(u * Math.PI) * 0.9 + Math.sin(u * 13) * 0.06, gz + Math.sin(u * 9) * 0.1]); }
  B.line(arch, C.root);
  for (const u of [0.22, 0.5, 0.78]) {   // lanterns on strings under the arch
    const q = arch[Math.round(u * 10)], drop = u === 0.5 ? 1.1 : 0.7, ly = q[1] - drop;
    B.line([q, [q[0], ly + 0.26, q[2]]], C.stalk);
    B.glass(GEO.lanternGlass, C.lampGlow, { p: [q[0], ly, q[2]], s: [1, 1.3, 1] });
    lamps.push([q[0], ly, q[2], u === 0.5 ? 2.2 : 1.6]);
  }
  // the signpost by the gate, its board an arrow pointing on to town, a little mushroom drawn on it
  const sx = G.x + GATE_HALF + 1.4, sz = gz - 0.8, sy = y(sx, sz);
  B.line([[sx, sy, sz], [sx, sy + 2.3, sz]], C.sign);
  B.wire(GEO.board, C.sign, DARK, { p: [sx, sy + 1.9, sz], r: [0, Math.PI / 2, 0.08] });
  B.line([[sx, sy + 2.11, sz + 0.75], [sx, sy + 1.9, sz + 1.05], [sx, sy + 1.69, sz + 0.75]], C.sign);   // the arrow's head, pointing north
  B.line([[sx - 0.05, sy + 1.8, sz - 0.35], [sx - 0.05, sy + 1.98, sz - 0.35]], C.lamp);                 // the mushroom: stalk...
  B.line([[sx - 0.05, sy + 1.98, sz - 0.6], [sx - 0.05, sy + 2.08, sz - 0.35], [sx - 0.05, sy + 1.98, sz - 0.1], [sx - 0.05, sy + 1.98, sz - 0.6]], C.lamp);   // ...and cap
  // stepping stones from the cafe's spot out through the gate and a little beyond
  for (let i = 0; i < 7; i++) {
    const pz = G.z + 4 + i * 1.9, px = G.x + (i % 2 ? 0.45 : -0.45) + Math.sin(i * 1.7) * 0.2, sc = 0.8 + R() * 0.3;
    slab(B, GEO.step, C.stone, px, y(px, pz) + 0.04, pz, [sc, 1, sc * 0.85], R() * 2);
  }
  // the glow spring, west of the cafe: a pool ringed with stones, reeds on its far side
  const wx = G.x - 6.2, wz = G.z - 2.2, wy = y(wx, wz);
  B.glass(GEO.pool, C.spring, { p: [wx, wy + 0.08, wz], r: [-Math.PI / 2, 0, 0.2] });
  { const rim = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2; rim.push([wx + Math.cos(a) * 1.4, wy + 0.1, wz + Math.sin(a) * 1.4]); } B.line(rim, C.spring); }
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2, px = wx + Math.cos(a) * 1.85, pz = wz + Math.sin(a) * 1.85, ss = 0.7 + R() * 0.3;
    B.fill(GEO.stone, DARK, { p: [px, y(px, pz) + 0.05, pz], r: [0, R() * 3, 0], s: [ss, ss * 0.6, ss] });   // dark stones: the pool's rim is the line
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * (0.75 + k * 0.1), px = wx + Math.cos(a) * 2.3, pz = wz + Math.sin(a) * 2.3, py = y(px, pz), h = 0.9 + R() * 0.7;
    B.line([[px, py, pz], [px + 0.1, py + h * 0.6, pz], [px + 0.25, py + h, pz + 0.05]], C.reed);
  }
  // a log bench east of the cafe, a stump beside it
  const bx = G.x + 6.4, bz = G.z - 1.2, by = y(bx, bz);
  B.wire(GEO.log, C.root, DARK, { p: [bx, by + 0.42, bz], r: [Math.PI / 2, 0, 0.35] });
  slab(B, GEO.stump, C.root, bx + 1.1, y(bx + 1.1, bz + 2.3) + 0.3, bz + 2.3, [1, 1, 1]);
  // moss tufts and night flowers about the grass, kept off the cafe's spot, the path, the spring and the bench
  const clear = (x, z) => (Math.abs(x - G.x) < 2.6 && Math.abs(z - G.z) < 4.5) || (Math.abs(x - G.x) < 1.6 && z > G.z) || Math.hypot(x - wx, z - wz) < 2.6 || Math.hypot(x - bx, z - bz) < 2.2;
  for (let n = 0, tries = 0; n < 14 && tries < 200; tries++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * (G.r - 1.2), [x, z] = at(G, a, d); if (clear(x, z)) continue;
    const py = y(x, z), w = 0.18 + R() * 0.1, h = 0.14 + R() * 0.1, r0 = R() * 3; n++;
    for (let k = 0; k < 3; k++) { const a = r0 + k * 2.1; B.line([[x, py, z], [x + Math.cos(a) * w, py + h * (0.7 + (k % 2) * 0.3), z + Math.sin(a) * w]], C.moss); }
  }
  for (let n = 0, tries = 0; n < 9 && tries < 200; tries++) {
    const a = R() * Math.PI * 2, d = 2.5 + Math.sqrt(R()) * (G.r - 3.5), [x, z] = at(G, a, d); if (clear(x, z)) continue;
    const py = y(x, z), h = 0.35 + R() * 0.25, col = C.flowers[n % C.flowers.length], fy = py + h; n++;
    B.line([[x, py, z], [x + 0.04, fy, z]], C.reed);
    const petals = []; for (let k = 0; k < 3; k++) { const pa = k / 3 * Math.PI * 2 + a; petals.push([x + 0.04 + Math.cos(pa) * 0.16, fy + 0.03, z + Math.sin(pa) * 0.16]); }
    B.line(petals, col, { loop: true });
  }
  return { lamps, spring: [wx, wy + 0.4, wz], gate: [G.x, gy, gz] };
}
