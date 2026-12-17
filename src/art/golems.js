// The cafe's helper bots as stone slab golems (Moss, 2026-12-15): rough low-poly stones stacked into bodies,
// woken by a spirit's glow. No eyes: each golem has one glowing rune in its job's colour, and a shape that says
// what it does at a glance.
//
//   const g = makeGolem('nav');   root.add(g);   each frame: g.userData.act(t, working, u)   (u: Launchor's throw, 0..1)
//
//   nav  Navigator: a tall standing-stone menhir with a carved compass disc and a wayfinding lantern stone
//                   floating over its head
//   serv Servor:    squat and wide, a flat tabletop slab for shoulders, carrying a tray of cups, apron slab
//   brew Brewor:    a round boulder with a glowing hollow belly, moss and herbs on its head, a stone ladle arm
//   lob  Launchor:  a low, braced catapult golem with one long throwing arm and a sling cup
// Limbs are single lines (Moss 2026-12-16): legs and arms are bent stick strokes, not stone slabs.
// Every static stone is batched (art/batch.js); only the moving parts are separate.
import * as THREE from 'three';
import { halo, polyline } from './assets.js';
import { makeBatch } from './batch.js';
import { PAPER } from './paper.js';
const lerp = (a, b, k) => a + (b - a) * k;

// paper look: the style lab's cool grey-violet stone
const STONE = PAPER.on ? 0xa29cbc : 0xa39c8e, STONE_D = PAPER.on ? 0x6a6488 : 0x6f685c, FILL = 0x0a0908, MOSS = 0x8be36b, MOSS_D = 0x4f8a3e;
export const GOLEM_COLORS = { nav: 0x7fe0d0, serv: 0xffc070, brew: 0xc49bff, lob: 0xff6f91 };
export const GOLEM_IDS = Object.keys(GOLEM_COLORS);

// a rough stone: a box or blob with its corners nudged, seeded so each golem looks the same every time
function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function slab(w, h, d, seed = 1, rough = 0.12) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, r = rng(seed), seen = new Map();
  for (let i = 0; i < p.count; i++) {   // move shared corners together so the slab stays closed
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, [(r() - 0.5) * rough * w, (r() - 0.5) * rough * h, (r() - 0.5) * rough * d]);
    const [dx, dy, dz] = seen.get(k); p.setXYZ(i, p.getX(i) + dx, p.getY(i) + dy, p.getZ(i) + dz);
  }
  return g;
}
function boulder(r, seed = 1, detail = 0, rough = 0.18) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, rr = rng(seed), seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, 1 + (rr() - 0.5) * rough * 2);
    const s = seen.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
  return g;
}
// a rune: a few glowing strokes on a face (local xy plane, facing +z)
const RUNES = {
  nav: [[[0, -0.16], [0, 0.16]], [[-0.16, 0], [0.16, 0]], [[0, 0.16], [-0.05, 0.08]], [[0, 0.16], [0.05, 0.08]]],          // compass arrow
  serv: [[[-0.14, -0.06], [0.14, -0.06]], [[-0.1, -0.06], [-0.07, 0.1]], [[0.1, -0.06], [0.07, 0.1]], [[-0.07, 0.1], [0.07, 0.1]]],   // a cup
  brew: [[[-0.12, 0.1], [0, -0.14]], [[0, -0.14], [0.12, 0.1]], [[-0.12, 0.1], [0.12, 0.1]], [[0, 0.02], [0, 0.16]]],      // a drop over a pot
  lob: [[[-0.15, -0.12], [0.15, 0.12]], [[0.15, 0.12], [0.02, 0.12]], [[0.15, 0.12], [0.15, 0]]],                          // an arc arrow
};
function rune(B, kind, color, t, s = 1) { B.segs(RUNES[kind].map(([a, b]) => [[a[0] * s, a[1] * s, 0], [b[0] * s, b[1] * s, 0]]), color, t); }
// a limb as one line: [shoulder/hip, elbow/knee, hand/foot] (Moss 2026-12-16: single line forms, not polygons)
function limb(B, pts, color = STONE) { B.line(pts, color); }
// stick legs from under the body down to the ground, knees a touch forward, no feet (Moss 2026-12-15)
function legs(B, x, y0, splay = 0.04) {
  for (const s of [-1, 1]) limb(B, [[s * x, y0, 0], [s * (x + splay), y0 * 0.5, 0.05], [s * x, 0, 0]]);
}

export function makeGolem(kind = 'nav') {
  const c = GOLEM_COLORS[kind] ?? 0xffffff, g = new THREE.Group(), B = makeBatch(), moving = new THREE.Group(); g.add(moving);
  let act = () => {};
  if (kind === 'nav') {
    // tall menhir body on short legs, a carved compass disc, a lantern stone hovering above
    legs(B, 0.2, 0.75);
    B.wire(slab(0.75, 1.55, 0.42, 12, 0.1), STONE, FILL, { p: [0, 1.5, 0] });
    B.wire(slab(0.55, 0.45, 0.36, 13), STONE, FILL, { p: [0.04, 2.45, 0], r: [0, 0, 0.08] });
    B.line(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [Math.cos(a) * 0.24, 1.6 + Math.sin(a) * 0.24, 0.23]; }), STONE_D);
    rune(B, 'nav', c, { p: [0, 1.6, 0.235] });
    for (const s of [-1, 1]) limb(B, [[s * 0.38, 2.0, 0], [s * 0.56, 1.6, 0.02], [s * 0.6, 1.12, 0.1]]);   // long arms hanging by the menhir
    B.line([[-0.2, 2.7, 0], [-0.12, 2.82, 0.02], [0.02, 2.75, 0]], MOSS);
    const lantern = new THREE.Group(); lantern.position.set(0, 3.15, 0); moving.add(lantern);
    const lb = makeBatch(); lb.wire(boulder(0.16, 17, 0, 0.1), c, FILL); lantern.add(lb.build());
    const lh = halo(c, 1.4, 0.55); lantern.add(lh);
    act = (t, on) => { lantern.position.y = 3.15 + Math.sin(t * 2) * 0.08; lantern.rotation.y = t * (on ? 2 : 0.6); lh.material.opacity = on ? 0.7 : 0.35; };
  } else if (kind === 'serv') {
    // squat and wide, a flat tabletop for shoulders, an apron slab, a tray of cups held out front
    legs(B, 0.3, 0.6);
    B.wire(slab(1.0, 0.75, 0.6, 22), STONE, FILL, { p: [0, 0.95, 0] });
    B.wire(slab(1.35, 0.16, 0.8, 23, 0.06), STONE, FILL, { p: [0, 1.42, 0] });
    B.wire(slab(0.5, 0.4, 0.44, 24), STONE_D, FILL, { p: [0, 1.72, -0.05] });
    B.wire(slab(0.7, 0.55, 0.05, 25, 0.05), 0x8a6a48, FILL, { p: [0, 0.85, 0.32] });
    rune(B, 'serv', c, { p: [0, 1.72, 0.18] });
    for (const s of [-1, 1]) limb(B, [[s * 0.55, 1.32, 0.1], [s * 0.64, 1.0, 0.3], [s * 0.46, 1.16, 0.6]]);   // arms out to the tray's edges
    const tray = new THREE.Group(); tray.position.set(0, 1.18, 0.62); moving.add(tray);
    const tb = makeBatch(); tb.wire(slab(1.0, 0.06, 0.42, 27, 0.04), STONE, FILL);
    [[-0.3, 0xff8a3d], [0, 0x5cc8ff], [0.3, 0x8be36b]].forEach(([x, cc]) => tb.wire(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 6), cc, FILL, { p: [x, 0.1, 0] }));
    tray.add(tb.build());
    act = (t, on) => { tray.position.y = 1.18 + (on ? Math.abs(Math.sin(t * 4)) * 0.04 : 0); tray.rotation.z = on ? Math.sin(t * 3) * 0.05 : 0; };
  } else if (kind === 'brew') {
    // a round boulder golem with a glowing hollow belly (its own little cauldron), moss on its head, a ladle arm
    legs(B, 0.3, 0.58);
    B.wire(boulder(0.72, 32, 1, 0.12), STONE, FILL, { p: [0, 1.2, 0], s: [1, 0.95, 0.9] });
    B.wire(boulder(0.38, 33, 0, 0.15), STONE, FILL, { p: [0, 2.05, -0.05] });
    B.glass(new THREE.CircleGeometry(0.3, 8), c, { p: [0, 1.15, 0.66] });
    B.line(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [Math.cos(a) * 0.34, 1.15 + Math.sin(a) * 0.3, 0.66]; }), STONE_D);
    rune(B, 'brew', c, { p: [0, 2.05, 0.33] }, 0.8);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; B.line([[Math.cos(a) * 0.25, 2.33, Math.sin(a) * 0.22 - 0.05], [Math.cos(a) * 0.3, 2.45 + (i % 3) * 0.06, Math.sin(a) * 0.26 - 0.05]], i % 2 ? MOSS : MOSS_D); }
    B.line([[0.1, 2.38, 0], [0.18, 2.6, 0.05], [0.12, 2.75, 0.02]], MOSS).line([[0.18, 2.6, 0.05], [0.28, 2.66, 0.06]], MOSS_D);
    limb(B, [[-0.66, 1.5, 0.05], [-0.9, 1.15, 0.12], [-0.8, 0.8, 0.22]]);
    const arm = new THREE.Group(); arm.position.set(0.72, 1.45, 0.05); moving.add(arm);
    const ab = makeBatch(); limb(ab, [[0, 0, 0], [0.1, -0.24, 0.02], [0, -0.45, 0]]);
    ab.line([[0, -0.45, 0], [0.05, -0.45, 0.35], [0.05, -0.9, 0.45]], 0x8a7a60); ab.wire(new THREE.SphereGeometry(0.1, 6, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0x8a7a60, FILL, { p: [0.05, -0.9, 0.45] });
    arm.add(ab.build());
    const belly = halo(c, 1.6, 0.4); belly.position.set(0, 1.15, 0.75); g.add(belly);
    act = (t, on) => { arm.rotation.x = on ? Math.sin(t * 5) * 0.5 : 0.1; arm.rotation.z = on ? Math.cos(t * 5) * 0.25 : 0; belly.material.opacity = on ? 0.5 + Math.sin(t * 6) * 0.15 : 0.3; };
  } else {
    // Launchor: low, braced on splayed legs; one long throwing arm ending in a sling cup
    for (const s of [-1, 1]) limb(B, [[s * 0.4, 0.58, 0.05], [s * 0.66, 0.34, 0.1], [s * 0.62, 0, 0.12]]);   // braced, splayed legs
    B.wire(slab(1.15, 0.6, 0.75, 45), STONE, FILL, { p: [0, 0.85, 0] });
    B.wire(slab(0.55, 0.35, 0.45, 46), STONE, FILL, { p: [-0.25, 1.32, 0.05] });
    rune(B, 'lob', c, { p: [-0.25, 1.32, 0.235] });
    limb(B, [[-0.55, 1.0, 0.1], [-0.82, 0.86, 0.26], [-0.76, 0.6, 0.38]]);
    B.wire(boulder(0.18, 48), STONE, FILL, { p: [0.45, 1.25, 0] });   // the shoulder the arm swings on
    const arm = new THREE.Group(); arm.position.set(0.45, 1.25, 0); moving.add(arm);
    const ab = makeBatch();
    limb(ab, [[0, 0.1, 0], [0, 0.66, -0.05], [0, 1.18, -0.17]]);   // one long throwing arm up to the sling cup
    ab.line([[-0.12, 1.3, -0.15], [0, 1.18, -0.18], [0.12, 1.3, -0.15]], 0x8a7a60).line([[-0.12, 1.3, -0.15], [0, 1.38, -0.2], [0.12, 1.3, -0.15]], 0x8a7a60);
    arm.add(ab.build());
    const shot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: c })); shot.position.set(0, 1.3, -0.17); arm.add(shot);
    act = (t, on, u = 0) => {   // u 0..1 since a throw: fling forward fast, then swing back and reload
      const rest = on ? -0.55 + Math.sin(t * 1.5) * 0.06 : -0.2;
      arm.rotation.x = u <= 0 ? rest : u < 0.18 ? lerp(rest, 1.25, u / 0.18) : lerp(1.25, rest, Math.min(1, (u - 0.18) / 0.6));
      shot.visible = !(u > 0.1 && u < 0.8);
    };
  }
  const built = B.build({ glassOpacity: 0.5 }); g.add(built);
  if (built.userData.lines) built.userData.lines.userData.stripW = 0.05;   // paper look: limbs and runes as sturdy strips
  g.userData.act = act; g.userData.kind = kind;
  act(0, false);
  return g;
}
