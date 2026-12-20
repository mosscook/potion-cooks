// The Mistfen's own bits (Moss 2026-12-20: "a second route map ... some other simple new elements"; content/route-fen.js):
// reed beds with cattails, lily pads on the water, shallow puddles, the will-o'-wisps, and the signpost at a town's
// gate that points down the roads (game/town-ui.js). Decor builders work into a makeBatch() B (batch.js) like the
// ferns; the wisp is a little group of its own (it moves).
//
//   addReeds(B, x, z, r, rnd, hgt)    a bed of reeds and cattails round (x, z), radius r (rnd: a random source)
//   addLily(B, x, y, z, s, rot, k)    a lily pad lying on the water at height y (k: 0..1, which pads get a flower)
//   addPuddle(B, x, y, z, r, seed)    a shallow puddle: a pale wet rim, water, a glint
//   makeWisp()                        { g, tick(t) }: a will-o'-wisp (a pale glowing seed in a tissue halo)
//   addSignpost(B, roads)             a signpost at the origin: a post and one arm per road (roads: [{ a: angle, color }])
import * as THREE from 'three';
import { PAPER } from './paper.js';
import { PAL, M, mix } from './claymesh.js';
import { halo, circlePts } from './assets.js';

export const FEN = { reed: 0x6f8a4a, reedTop: 0xa7bd6a, cattail: 0x6b4630, cattailTop: 0x8f5f3e, lily: 0x3f8a5a, lilyTop: 0x6fb46e, flower: 0xffb3d0,
  puddle: 0x3f7f94, rim: 0x5a6a5c, wisp: 0xbff7ea, post: 0xa86c44, postTop: 0xdba46c };

export function addReeds(B, x, z, r, rnd, hgt) {
  const n = Math.round(6 + r * 3);
  B.clay(c => {
    c.sway(0.3, 2.4, 1.4, x * 0.7 + z);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * Math.sqrt(rnd()), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = hgt(px, pz);
      const h = 1.6 + rnd() * 2.2, lean = (rnd() - 0.5) * 0.5, lz = (rnd() - 0.5) * 0.5;
      const top = [px + lean, y + h, pz + lz];
      c.tube([[px, y - 0.1, pz], [px + lean * 0.4, y + h * 0.55, pz + lz * 0.4], top], [0.06, 0.02], { color: FEN.reed, top: FEN.reedTop, sides: 3 });
      if (i % 3 === 0) c.cyl(0.11, 0.1, { m: M(top[0], top[1] - 0.75, top[2], 0, 0, 0, 1, 0.6, 1), color: FEN.cattail, top: FEN.cattailTop, sides: 5 });   // a cattail head
      else if (i % 3 === 1) c.leaf({ m: M(px, y + h * 0.3, pz, 0, a, 1.1, h * 0.55, 1, 0.16), color: FEN.reed, top: FEN.reedTop, bend: 0.3 });   // a long blade
    }
    c.calm();
  });
}

export function addLily(B, x, y, z, s, rot, k = 0) {
  const g = new THREE.CircleGeometry(1, 9, 0.35, Math.PI * 2 - 0.7); g.rotateX(-Math.PI / 2);
  if (PAPER.on) B.clay(c => {
    c.add(g, { m: M(x, y, z, 0, rot, 0, s, 1, s), color: FEN.lily, top: FEN.lilyTop, fixed: true });
    if (k > 0.6) c.ball({ m: M(x + Math.sin(rot) * s * 0.2, y + 0.12, z + Math.cos(rot) * s * 0.2, 0, rot, 0, s * 0.22, s * 0.16, s * 0.22), color: FEN.flower, top: 0xffe6f0, lod: 0.5 });
  });
  else B.line(circlePts(s, 9, 0).map(([px, , pz]) => [px + x, y, pz + z]), FEN.lilyTop, { loop: true });
}

export function addPuddle(B, x, y, z, r, seed = 1) {
  const ring = n => { const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = 1 + Math.sin(a * 3 + seed) * 0.08 + Math.sin(a * 5 + seed * 2) * 0.05; pts.push([Math.sin(a) * w, Math.cos(a) * w]); } return pts; };
  const shape = (k, lift) => { const P = ring(14), pos = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; pos.push(0, lift, 0, b[0] * k, lift, b[1] * k, a[0] * k, lift, a[1] * k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
  if (PAPER.on) B.clay(c => {
    c.add(shape(1.12, 0.02), { m: M(x, y, z, 0, 0, 0, r, 1, r), color: FEN.rim, fixed: true });
    c.add(shape(1, 0.05), { m: M(x, y, z, 0, 0, 0, r, 1, r), color: FEN.puddle, top: FEN.puddle, fixed: true });
    c.add(shape(0.22, 0.07), { m: M(x - r * 0.3, y, z + r * 0.25, 0, 0.4, 0, r * 1.6, 1, r * 0.5), color: mix(FEN.puddle, 0xffffff, 0.45), fixed: true, glow: 0.4 });
  });
  else B.line(ring(14).map(([px, pz]) => [x + px * r, y + 0.05, z + pz * r]), 0x6fa8ff, { loop: true });
}

export function makeWisp() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: FEN.wisp }));
  const glow = halo(FEN.wisp, 1.6, 0.55), outer = halo(0x7fe0d0, 3.2, 0.18);
  g.add(core, glow, outer);
  return { g, core, tick(t) { core.rotation.y = t * 2.3; core.rotation.x = t * 1.1; const k = 0.85 + Math.sin(t * 5.3) * 0.15; glow.scale.setScalar(1.6 * k); } };
}

// roads: [{ a: the angle it points (0 = +z), color }]
export function addSignpost(B, roads = []) {
  if (PAPER.on) B.clay(c => {
    c.tube([[0, 0, 0], [0, 2.6, 0]], [0.13, 0.1], { color: FEN.post, top: FEN.postTop, sides: 5 });
    roads.forEach((r, i) => {
      const y = 2.25 - i * 0.48, s = Math.sin(r.a), co = Math.cos(r.a);
      c.slab(1.5, 0.32, 0.08, { m: new THREE.Matrix4().makeRotationY(r.a - Math.PI / 2).setPosition(s * 0.7, y, co * 0.7), color: r.color ?? PAL.woodTop, top: mix(r.color ?? PAL.woodTop, 0xffffff, 0.25) });
      c.slab(0.3, 0.3, 0.08, { m: new THREE.Matrix4().makeRotationY(r.a - Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4)).setPosition(s * 1.45, y, co * 1.45), color: r.color ?? PAL.woodTop });
    });
    c.ball({ m: M(0, 2.75, 0, 0, 0, 0, 0.2), color: 0xffcf6b, glow: 0.8, lod: 0.5 });
  });
  else { B.line([[0, 0, 0], [0, 2.6, 0]], FEN.post); roads.forEach((r, i) => { const y = 2.25 - i * 0.48; B.line([[0, y, 0], [Math.sin(r.a) * 1.5, y, Math.cos(r.a) * 1.5]], r.color ?? FEN.postTop); }); }
}
