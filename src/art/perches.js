// High places (sim/perches.js) in the wireframe style: old stumps and rock crags with flat tops. Static, so they go
// into a makeBatch() with the rest of the route's decor. The Beast-only ones carry claw scratches up the side that
// faces the path: a hint that something climbs there, with no words on screen. They also carry a patch of vines down one
// side (o.vine, sim/climb.js): the way up for the Waiter, which climbs them hand over hand.
//
//   addPerchBody(B, o)   o = a world.perches entry ({ x, z, r, top, base, kind, beastOnly })
import * as THREE from 'three';

const BARK = 0x8a7258, RING = 0xbfa07a, WOOD_FILL = 0x0a0705;
const VINE = 0x6f9e58, LEAF = 0x9fd27a;
const ROCK = 0x8b9cab, STRATA = 0x5d6b78, ROCK_FILL = 0x05070a, MOSS = 0x4f7a48, SCRATCH = 0xe8dcc0;
// a little hash so each perch's jitter is its own and the same on every machine
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function addPerchBody(B, o) {
  const bottom = o.base - 0.4, h = o.top - bottom, at = { p: [o.x, bottom + h / 2, o.z] };
  const ring = (rad, y, n, color, rot = 0) => { const pts = []; for (let k = 0; k < n; k++) { const a = rot + k / n * Math.PI * 2; pts.push([o.x + Math.sin(a) * rad, y, o.z + Math.cos(a) * rad]); } B.line(pts, color, { loop: true }); };
  if (o.kind === 'stump') {
    // a squat cut trunk, a touch wider at the foot, with growth rings and a split across the top
    const g = new THREE.CylinderGeometry(o.r, o.r * 1.12, h, 9, 1);
    B.wire(g, BARK, WOOD_FILL, at);
    const y = o.top + 0.005;
    ring(o.r * 0.68, y, 9, RING, 0.2); ring(o.r * 0.38, y, 7, RING, 0.5);
    const a = hash(o.x, o.z) * Math.PI;
    B.line([[o.x - Math.sin(a) * o.r * 0.9, y, o.z - Math.cos(a) * o.r * 0.9], [o.x + Math.sin(a) * o.r * 0.25, y, o.z + Math.cos(a) * o.r * 0.25]], RING);
    // roots flaring out into the ground
    for (let k = 0; k < 5; k++) {
      const ra = a + k / 5 * Math.PI * 2 + hash(k, o.z) * 0.6, s = Math.sin(ra), c = Math.cos(ra), len = o.r * (0.5 + 0.4 * hash(o.x, k));
      B.line([[o.x + s * o.r * 1.05, o.base + 0.55, o.z + c * o.r * 1.05], [o.x + s * (o.r * 1.12 + len * 0.5), o.base + 0.18, o.z + c * (o.r * 1.12 + len * 0.5)], [o.x + s * (o.r * 1.12 + len), o.base - 0.1, o.z + c * (o.r * 1.12 + len)]], BARK);
    }
  } else {
    // a rock column: rough sides (the rim of the top stays flat and round, so what you see is where you stand),
    // strata lines round it, a tuft of moss on top
    const n = 7, segs = Math.max(2, Math.round(h / 1.4)), g = new THREE.CylinderGeometry(o.r, o.r * 1.18, h, n, segs);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); if (y > h / 2 - 1e-3) continue;   // the top ring stays true
      const k = 0.88 + 0.24 * hash(Math.round(p.getX(i) * 10) + o.x, Math.round(y * 10) + o.z);
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    B.wire(g, ROCK, ROCK_FILL, at, 20);
    for (let y = o.top - 0.9; y > o.base; y -= 1.1 + hash(y, o.x) * 0.5) ring(o.r * (1.02 + (o.top - y) / h * 0.16), y, n, STRATA, hash(y, o.z));
    const ty = o.top + 0.005;
    const tuft = new THREE.IcosahedronGeometry(0.28, 0); tuft.scale(1.4, 0.3, 1);
    B.edges(tuft, MOSS, { p: [o.x + o.r * 0.4, ty + 0.03, o.z - o.r * 0.3] });
    B.line([[o.x - o.r * 0.6, ty, o.z + o.r * 0.1], [o.x - o.r * 0.1, ty, o.z + o.r * 0.25], [o.x + o.r * 0.2, ty, o.z + o.r * 0.6]], STRATA);
  }
  if (o.vine) addVines(B, o);
  if (o.beastOnly) {   // claw scratches on the side facing the path (towards x = 0)
    const a = Math.atan2(-o.x, 0.0001) , s = Math.sin(a), c = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a);
    const wr = o.r * (o.kind === 'stump' ? 1.03 : 1.1), y0 = o.top - 1.6;
    for (let k = -1; k <= 1; k++) {
      const off = k * 0.12, x = o.x + s * wr + tx * off, z = o.z + c * wr + tz * off;
      B.line([[x - tx * 0.08, y0, z - tz * 0.08], [x + tx * 0.05, y0 + 0.75, z + tz * 0.05]], SCRATCH);
    }
  }
}

// the vines (sim/climb.js): wavy strands hanging over the lip and down the wall across the patch, little leaf pairs
// along them, the strands crossing now and then; they hug the wall (crags bulge toward the foot, like the body above)
export function addVines(B, o) {
  const v = o.vine, n = Math.max(3, Math.round(v.half * o.r * 4)), rock = o.kind !== 'stump';
  const wallR = y => o.r * (rock ? 1.1 + 0.08 * (o.top - y) / Math.max(1, o.top - o.base) : 1.04 + 0.12 * (o.top - y) / Math.max(1, o.top - o.base)) + 0.02;
  const at = (a, y, out = 0) => { const r = wallR(y) + out; return [o.x + Math.sin(a) * r, y, o.z + Math.cos(a) * r]; };
  for (let k = 0; k < n; k++) {
    const u = n > 1 ? k / (n - 1) * 2 - 1 : 0, a0 = v.a + u * v.half * 0.9, seed = hash(o.x + k, o.z - k);
    const pts = [[o.x + Math.sin(a0) * o.r * 0.82, o.top + 0.01, o.z + Math.cos(a0) * o.r * 0.82], at(a0, o.top + 0.02)];   // over the lip
    const bottom = o.base - 0.05 + seed * 0.35, step = 0.32;
    let i = 0;
    for (let y = o.top - 0.15; y > bottom; y -= step, i++) {
      const a = a0 + Math.sin(y * 2.1 + seed * 6.3) * v.half * 0.22, p = at(a, y);
      pts.push(p);
      // a pair of leaves every other joint, on alternate sides
      if (i % 2 === 0) {
        const side = (i / 2) % 2 ? 1 : -1, tx = Math.cos(a) * side, tz = -Math.sin(a) * side, ox = Math.sin(a), oz = Math.cos(a);
        const tip = [p[0] + tx * 0.16 + ox * 0.05, p[1] - 0.07, p[2] + tz * 0.16 + oz * 0.05];
        const mid = [p[0] + tx * 0.08 + ox * 0.08, p[1] + 0.02, p[2] + tz * 0.08 + oz * 0.08];
        const low = [p[0] + tx * 0.07 + ox * 0.02, p[1] - 0.09, p[2] + tz * 0.07 + oz * 0.02];
        B.line([p, mid, tip, low, p], LEAF);
      }
    }
    B.line(pts, VINE);
  }
}
