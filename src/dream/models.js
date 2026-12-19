// The dream diorama's toys: a sky island, the teacup airship cafe, a dream elf potion wizard, a cloud folk patron
// (the avatar of a sleeping dreamer), potions and a teapot helper bot. Solid parts are baked with Clay (one
// vertex-coloured mesh per moving part, look.js toyMat); everything cloudy goes through clouds.js so the cloud
// research can swap how clouds are drawn. Units: the elf is about 2 tall with its hat; the island is 14 across.
import * as THREE from 'three';
import { Clay, M } from '../art/clay.js';
import { toyMat, halos } from './look.js';
import { makeCloud, blob, bank, resetClouds } from './clouds.js';

const PI = Math.PI;
const V2 = (p) => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]);
const torus = (R, r, arc = PI * 2, rs = 6, ts = 20) => new THREE.TorusGeometry(R, r, rs, ts, arc);

// forms: how the same toys are built. round = smooth vinyl, facets = chunky low-poly
export const FORMS = { round: { seg: 1.2, flat: false, round: 0.3 }, facets: { seg: 0.55, flat: true, ico: 1, round: 0 } };
let FORM = FORMS.round;
function mk(fn, name) {
  const c = new Clay(FORM); fn(c);
  const m = new THREE.Mesh(c.build({ hull: false }), toyMat); m.name = name || ''; m.userData.tris = c.pos.length / 9;
  return m;
}
// a vessel cut into liquid (glowing) and glass, with a stopper
function bottle(c, profile, level, liquid, o = {}) {
  c.vessel(profile, level, { color: liquid, top: liquid, glow: 0.75 }, { color: o.glass ?? 0xe8f2ff, gloss: 1.2 }, { m: o.m });
  const top = profile[profile.length - 1];
  c.at(o.m || new THREE.Matrix4(), () => {
    if (o.stopper === 'star') c.ball({ m: M(0, top[1] + 0.05, 0, 0, 0, 0.4, top[0] * 1.6, top[0] * 1.6, top[0] * 0.9), color: 0xffe08a, glow: 0.7, flat: true, lod: 0.3 });
    else if (o.stopper === 'lid') c.lathe([[top[0] * 1.15, top[1]], [top[0] * 1.15, top[1] + 0.04], [top[0] * 0.5, top[1] + 0.06], [0.001, top[1] + 0.07]], { color: 0xf2c45a, gloss: 0.8, smooth: false });
    else c.cyl(top[0] * 0.95, top[0] * 1.1, { m: M(0, top[1] - 0.02, 0, 0, 0, 0, 1, 0.07, 1), color: 0xc8925e });
  });
}
const BOTTLES = {
  flask: { p: [[0.001, 0], [0.08, 0.005], [0.13, 0.05], [0.14, 0.11], [0.11, 0.18], [0.045, 0.22], [0.035, 0.29], [0.042, 0.3]], level: 0.15 },
  vial: { p: [[0.001, 0], [0.05, 0], [0.056, 0.02], [0.056, 0.3], [0.042, 0.33], [0.045, 0.35]], level: 0.23 },
  drop: { p: [[0.001, 0], [0.08, 0.01], [0.11, 0.07], [0.09, 0.16], [0.04, 0.24], [0.026, 0.28]], level: 0.13 },
  jar: { p: [[0.001, 0], [0.1, 0], [0.112, 0.02], [0.112, 0.14], [0.085, 0.165], [0.085, 0.19]], level: 0.12 },
};
export const POTIONS = [
  { kind: 'flask', liquid: 0xff6fb4, name: 'Lullaby pink' },
  { kind: 'vial', liquid: 0x6ff0c8, name: 'Calm mint', stopper: 'star' },
  { kind: 'drop', liquid: 0x9c7bff, name: 'Deep sleep violet', stopper: 'star' },
  { kind: 'jar', liquid: 0xffd25a, name: 'Stardust honey', stopper: 'lid' },
  { kind: 'flask', liquid: 0x66d8ff, name: 'Moonwater blue' },
];

// ------------------------------------------------------------------ the dream elf potion wizard
export function elf() {
  const g = new THREE.Group(); g.name = 'elf';
  const skin = 0xffdccf, robe = 0x3442b0, robeTop = 0x5a66e0, gold = 0xf2c45a, hair = 0xa8ecd8;
  const body = mk(c => {
    for (const s of [-1, 1]) c.ball({ m: M(0.12 * s, 0.06, 0.06, 0, 0, 0, 0.1, 0.075, 0.16), color: 0x4a2a6a, gloss: 0.4 });   // little shoes
    c.lathe([[0.001, 0.07], [0.31, 0.07], [0.33, 0.12], [0.28, 0.33], [0.2, 0.52], [0.15, 0.64], [0.001, 0.7]], { color: robe, top: robeTop });
    c.at(M(0, 0.1, 0), () => c.add(torus(0.315, 0.032).rotateX(PI / 2), { color: gold, gloss: 0.7 }));           // gold hem
    c.at(M(0, 0.42, 0), () => c.add(torus(0.232, 0.03).rotateX(PI / 2), { color: 0x9a5be0 }));                   // sash
    for (const [x, y] of [[0, 0.26], [0, 0.17]]) c.ball({ m: M(x, y, 0.3 - (y - 0.1) * 0.4, 0, 0, 0.6, 0.035, 0.035, 0.02), color: gold, glow: 0.4, flat: true, lod: 0.3 });   // star buttons
    c.lathe([[0.001, 0.58], [0.2, 0.58], [0.27, 0.6], [0.2, 0.68], [0.001, 0.72]], { color: 0x8a7bff });           // moon collar
    bottle(c, BOTTLES.drop.p, BOTTLES.drop.level, 0x9c7bff, { m: M(-0.2, 0.33, 0.16, 0, 0, 0, 0.7), stopper: 'star' });   // potion on the sash
    // the arm that holds up a potion
    c.tube([[0.15, 0.6, 0], [0.28, 0.68, 0.12], [0.32, 0.84, 0.22]], [0.07, 0.055], { curve: true, color: robeTop });
    c.ball({ m: M(0.32, 0.88, 0.23, 0, 0, 0, 0.065), color: skin });
    bottle(c, BOTTLES.flask.p, BOTTLES.flask.level, 0xff6fb4, { m: M(0.33, 0.9, 0.25, 0, 0, -0.15, 0.85) });
    // the other arm on a crescent staff
    c.tube([[-0.15, 0.6, 0], [-0.27, 0.56, 0.1], [-0.3, 0.62, 0.17]], [0.07, 0.055], { curve: true, color: robeTop });
    c.ball({ m: M(-0.3, 0.64, 0.18, 0, 0, 0, 0.065), color: skin });
    c.tube([[-0.31, 0.02, 0.18], [-0.3, 0.8, 0.18], [-0.29, 1.45, 0.17]], 0.028, { curve: true, color: 0xc8925e });
    c.at(M(-0.29, 1.58, 0.17, 0, 0, -0.9), () => c.add(torus(0.13, 0.03, PI * 1.3, 6, 14), { color: 0xfff2c0, glow: 0.8 }));
    c.ball({ m: M(-0.29, 1.58, 0.17, 0, 0, 0.5, 0.05), color: 0x8affea, glow: 0.9, flat: true, lod: 0.3 });
  }, 'elf-body');
  const head = mk(c => {
    c.ball({ m: M(0, 1.02, 0, 0, 0, 0, 0.38, 0.35, 0.36), color: skin, gloss: 0.1 });
    for (const s of [-1, 1]) {
      c.at(M(0.33 * s, 1.04, -0.02, 0, 0, -s * 1.05), () => c.lathe([[0.075, 0], [0.06, 0.1], [0.03, 0.22], [0.001, 0.32]], { color: skin, m: M(0, 0, 0, 0, 0, 0, 1, 1, 0.55) }));   // long elf ears
      c.ball({ m: M(0.13 * s, 1.0, 0.322, 0, 0, 0, 0.045, 0.068, 0.03), color: 0x2a1a40, gloss: 1.2 });           // bead eyes
      c.ball({ m: M(0.13 * s + 0.015, 1.03, 0.348, 0, 0, 0, 0.016), color: 0xffffff, glow: 1, lod: 0.5 });
      c.ball({ m: M(0.2 * s, 0.93, 0.285, 0, s * 0.5, 0, 0.06, 0.032, 0.02), color: 0xff9ab8, glow: 0.2 });         // blush
    }
    c.ball({ m: M(0, 0.9, 0.333, 0, 0, 0, 0.028, 0.018, 0.015), color: 0x9a3a5a });                                  // small mouth
    c.add(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, 1.95), { m: M(0, 1.04, -0.03, -0.6, 0, 0, 0.405, 0.375, 0.395), color: hair, top: 0xd8fff2, gloss: 0.4 });   // hair cap
    for (const [x, y, z, rz, sx] of [[-0.2, 1.16, 0.25, 0.9, 0.17], [0.03, 1.2, 0.29, -0.5, 0.2], [0.24, 1.12, 0.22, -1.0, 0.13]]) c.ball({ m: M(x, y, z, 0.35, 0, rz, sx, 0.07, 0.08), color: hair, top: 0xd8fff2 });   // swoopy bangs
    for (const s of [-1, 1]) c.ball({ m: M(0.3 * s, 0.86, -0.08, 0, 0, s * 0.25, 0.09, 0.2, 0.12), color: hair });   // locks by the ears
    // the floppy wizard hat
    c.lathe([[0.001, 0], [0.48, 0], [0.56, 0.02], [0.5, 0.05], [0.001, 0.06]], { m: M(0, 1.27, -0.02, -0.12, 0, 0.05), color: 0x4f3fc8, smooth: false });
    c.at(M(0, 1.3, -0.04, -0.12, 0, 0.05), () => {
      c.add(torus(0.27, 0.035).rotateX(PI / 2), { m: M(0, 0.06, 0), color: 0xf2c45a, gloss: 0.7 });
      c.sway(1.1, 0.9, 2);
      c.tube([[0, 0, 0], [0, 0.4, -0.02], [0.04, 0.72, -0.12], [0.2, 0.88, -0.28], [0.36, 0.86, -0.36]], (t) => 0.3 * Math.pow(1 - t, 1.1) + 0.02, { curve: true, color: 0x4f3fc8, top: 0x8a7bff });
      c.ball({ m: M(0.38, 0.84, -0.37, 0, 0, 0.4, 0.07), color: 0xffe08a, glow: 0.9, flat: true, lod: 0.3 });     // star at the tip
      c.calm();
      for (const [x, y, z] of [[0.18, 0.2, 0.15], [-0.12, 0.38, 0.12], [0.05, 0.55, 0.04]]) c.ball({ m: M(x, y, z, 0, 0, 0.5, 0.035), color: 0xffe08a, glow: 0.7, flat: true, lod: 0.3 });   // stars on the hat
    });
  }, 'elf-head');
  g.add(body, head);
  g.userData.anim = (t) => {
    const b = Math.sin(t * 2.1);
    body.scale.set(1 + b * 0.012, 1 - b * 0.012, 1 + b * 0.012);
    head.position.y = -b * 0.012; head.rotation.z = Math.sin(t * 0.9) * 0.05; head.rotation.x = Math.sin(t * 0.7) * 0.03;
  };
  g.add(halos([{ p: [0.33, 0.97, 0.25], size: 0.7, color: 0xff6fb4 }, { p: [-0.29, 1.58, 0.17], size: 0.6, color: 0x8affea }, { p: [0.38, 2.14, -0.41], size: 0.45, color: 0xffe08a }]));
  g.userData.focus = { y: 0.95, dist: 5.2, yaw: -0.6 };   // from its left, past the potion table
  g.userData.pools = [{ p: [0.33, 1.0, 0.3], r: 2.0, color: 0xff6fb4, k: 0.5 }];
  return g;
}

// ------------------------------------------------------------------ the cloud folk patron: a sleeping dreamer's avatar
export function patron() {
  const g = new THREE.Group(); g.name = 'patron';
  const bob = new THREE.Group(); g.add(bob);
  const body = makeCloud([
    ...blob(0.5, 16, 7, { tint: 0xffffff }).map(p => ({ ...p, y: p.y + 0.56 })),
    { x: 0, y: 0.56, z: 0.2, r: 0.45 },   // a smooth round front for the face
    { x: -0.19, y: 0.1, z: 0.06, r: 0.14, tint: 0xf3ecff }, { x: 0.19, y: 0.1, z: 0.06, r: 0.14, tint: 0xf3ecff },   // stubby feet
    { x: -0.52, y: 0.52, z: 0.08, r: 0.15 }, { x: -0.6, y: 0.45, z: 0.16, r: 0.1 }, { x: 0.52, y: 0.52, z: 0.08, r: 0.15 }, { x: 0.6, y: 0.45, z: 0.16, r: 0.1 },   // arms
  ], { name: 'patron-body' });
  const fz = (x, y) => 0.2 + Math.sqrt(Math.max(0, 0.45 ** 2 - x * x - (y - 0.56) ** 2)) + 0.025;   // on the face puff
  const face = mk(c => {
    for (const s of [-1, 1]) {
      c.tube([[0.15 * s - 0.06, 0.62, fz(0.21, 0.62)], [0.15 * s, 0.595, fz(0.15, 0.595)], [0.15 * s + 0.06, 0.62, fz(0.21, 0.62)]], 0.013, { curve: true, color: 0x3a2a5a, sides: 5 });   // sleeping eyes
      c.ball({ m: M(0.25 * s, 0.53, fz(0.25, 0.53) - 0.01, 0, s * 0.5, 0, 0.07, 0.035, 0.02), color: 0xffa0c0, glow: 0.25 });       // blush
    }
    c.ball({ m: M(0, 0.48, fz(0, 0.48), 0, 0, 0, 0.035, 0.042, 0.02), color: 0x6a3a6a });                                    // a little "o" of a snore
    // striped nightcap drooping to one side
    c.at(M(0.04, 0.9, -0.04, -0.12, 0, -0.18), () => {
      c.lathe([[0.36, -0.02], [0.37, 0.04], [0.34, 0.1], [0.001, 0.1]], { color: 0xfff4fa, smooth: false });
      c.sway(1, 0.8, 2);
      const P = [[0, 0.06, 0], [0, 0.35, -0.03], [0.12, 0.58, -0.08], [0.36, 0.62, -0.1], [0.52, 0.48, -0.08]].map(p => new THREE.Vector3(...p));
      const curve = new THREE.CatmullRomCurve3(P), n = 6;
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, pts = [];
        for (let k = 0; k <= 4; k++) pts.push(curve.getPoint(a + (b - a) * k / 4));
        c.tube(pts, (t) => 0.31 * Math.pow(1 - (a + (b - a) * t), 1.15) + 0.02, { color: i % 2 ? 0xfff4fa : 0x8ec8ff });
      }
      c.ball({ m: M(0.54, 0.43, -0.08, 0, 0, 0, 0.09), color: 0xffffff, gloss: 0 });
      c.calm();
    });
  }, 'patron-face');
  bob.add(body, face);
  // the dream bubble: what this dreamer needs, here a pink lullaby potion
  const dream = new THREE.Group(); dream.name = 'dream-bubble';
  dream.add(makeCloud([{ x: 0.42, y: 1.22, z: 0.1, r: 0.06 }, { x: 0.55, y: 1.4, z: 0.1, r: 0.09 },
    ...blob(0.3, 10, 4, { tint: 0xfff0fa }).map(p => ({ ...p, x: p.x + 0.82, y: p.y + 1.85, z: p.z * 0.6 }))], { name: 'dream-cloud' }));
  dream.add(mk(c => bottle(c, BOTTLES.flask.p, BOTTLES.flask.level, 0xff6fb4, { m: M(0.82, 1.73, 0.3, 0, 0, 0.2, 0.95) }), 'dream-potion'));
  dream.add(halos([{ p: [0.82, 1.82, 0.34], size: 1.0, color: 0xff6fb4 }]));
  g.add(dream);
  g.userData.anim = (t) => {
    const h = Math.abs(Math.sin(t * 1.6));
    bob.position.y = h * 0.05; bob.scale.set(1 + (1 - h) * 0.03, 1 - (1 - h) * 0.03, 1 + (1 - h) * 0.03);
    dream.position.y = Math.sin(t * 1.1) * 0.05; dream.rotation.z = Math.sin(t * 0.8) * 0.03;
  };
  g.userData.focus = { y: 0.95, dist: 5.4, yaw: 0.3 };
  return g;
}

// ------------------------------------------------------------------ a small table of potions
export function potions() {
  const g = new THREE.Group(); g.name = 'potions';
  g.add(mk(c => {
    c.lathe([[0.001, 0.62], [0.55, 0.62], [0.6, 0.6], [0.58, 0.52], [0.001, 0.54]], { color: 0xc89ae8, top: 0xf0dcff, smooth: false });   // cloth top
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; c.ball({ m: M(Math.cos(a) * 0.6, 0.53, Math.sin(a) * 0.6, 0, 0, 0, 0.06, 0.07, 0.06), color: 0xe6c8ff }); }   // scallops
    c.cyl(0.07, 0.05, { m: M(0, 0.05, 0, 0, 0, 0, 1, 0.5, 1), color: 0xc8925e });
    c.lathe([[0.001, 0], [0.26, 0], [0.24, 0.06], [0.06, 0.08], [0.001, 0.08]], { color: 0x9a6a46, smooth: false });
    const spots = [[-0.28, 0.08], [0, -0.2], [0.25, 0.12], [0.05, 0.28], [0.3, -0.18]];
    POTIONS.forEach((p, i) => { const b = BOTTLES[p.kind]; bottle(c, b.p, b.level, p.liquid, { m: M(spots[i][0], 0.62, spots[i][1], 0, i, 0, 1.05), stopper: p.stopper }); });
  }, 'potion-table'));
  g.add(halos([[-0.28, 0.08], [0, -0.2], [0.25, 0.12], [0.05, 0.28], [0.3, -0.18]].map(([x, z], i) => ({ p: [x, 0.72, z], size: 0.9, color: POTIONS[i].liquid, phase: i * 0.2 }))));
  g.userData.focus = { y: 0.75, dist: 3.0 };
  g.userData.pools = [{ p: [0, 0.95, 0], r: 2.6, color: 0xc890ff, k: 0.75 }];
  return g;
}

// ------------------------------------------------------------------ Kettlebot: a teapot helper bot with a propeller
export function bot() {
  const g = new THREE.Group(); g.name = 'bot';
  const hover = new THREE.Group(); g.add(hover);
  const body = mk(c => {
    c.lathe([[0.001, -0.27], [0.18, -0.27], [0.29, -0.17], [0.33, 0], [0.29, 0.14], [0.17, 0.22], [0.001, 0.23]], { color: 0xfff4ea, top: 0xffffff, gloss: 0.4 });
    c.add(torus(0.33, 0.035, PI * 2, 6, 24).rotateX(PI / 2), { m: M(0, -0.02, 0), color: 0x7fe0c8 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + 0.2; c.ball({ m: M(Math.cos(a) * 0.27, -0.14, Math.sin(a) * 0.27, 0, PI / 2 - a, 0, 0.045, 0.045, 0.02), color: 0xb9a6f0 }); }   // porcelain dots
    c.lathe([[0.17, 0.2], [0.18, 0.24], [0.1, 0.3], [0.03, 0.31], [0.001, 0.31]], { color: 0x7fe0c8 });                       // lid
    c.cyl(0.02, 0.02, { m: M(0, 0.3, 0, 0, 0, 0, 1, 0.1, 1), color: 0xf2c45a });
    c.tube([[0.27, -0.06, 0], [0.4, 0.02, 0], [0.48, 0.16, 0]], [0.075, 0.035], { curve: true, color: 0xfff4ea });            // spout
    c.at(M(-0.33, 0.0, 0, 0, 0, PI / 2), () => c.add(torus(0.12, 0.03, PI, 6, 12), { color: 0x7fe0c8 }));                       // handle
    // its one big lens, a glowing moon eye
    c.at(M(0, 0.06, 0.29), () => {
      c.add(torus(0.1, 0.022, PI * 2, 6, 18), { color: 0xf2c45a, gloss: 0.8 });
      c.ball({ m: M(0, 0, 0.0, 0, 0, 0, 0.09, 0.09, 0.05), color: 0x8af0ff, glow: 0.9 });
    });
    // little stick arms carrying a tray with one potion
    for (const s of [-1, 1]) c.tube([[0.22 * s, -0.16, 0.18], [0.24 * s, -0.3, 0.36], [0.17 * s, -0.31, 0.52]], 0.018, { curve: true, color: 0xf2c45a, sides: 5 });
    c.lathe([[0.001, -0.33], [0.19, -0.33], [0.21, -0.3], [0.19, -0.31], [0.001, -0.315]], { m: M(0, 0, 0.55), color: 0xf2c45a, gloss: 0.8, smooth: false });
    bottle(c, BOTTLES.flask.p, BOTTLES.flask.level, 0x6ff0c8, { m: M(0.02, -0.315, 0.55, 0, 0, 0, 0.62) });
  }, 'bot-body');
  const prop = mk(c => {
    c.cyl(0.02, 0.02, { m: M(0, 0, 0, 0, 0, 0, 1, 0.12, 1), color: 0xf2c45a });
    for (let i = 0; i < 3; i++) c.leaf({ m: M(0, 0.1, 0, 0.25, i * PI * 2 / 3, 0, 0.32, 1, 0.13), color: 0xffd0e8, bend: 0.1 });
    c.ball({ m: M(0, 0.11, 0, 0, 0, 0, 0.035), color: 0xf2c45a });
  }, 'bot-propeller');
  prop.position.y = 0.31;
  const jet = makeCloud([{ x: 0, y: -0.36, z: 0, r: 0.09 }, { x: 0.05, y: -0.46, z: 0.02, r: 0.06 }, { x: -0.04, y: -0.53, z: -0.02, r: 0.045 }], { name: 'bot-puffs', detail: 1 });
  hover.add(body, prop, jet, halos([{ p: [0, 0.06, 0.34], size: 0.6, color: 0x8af0ff }, { p: [0.03, -0.24, 0.55], size: 0.5, color: 0x6ff0c8 }]));
  g.userData.anim = (t, dt) => {
    hover.position.y = Math.sin(t * 1.8) * 0.08; hover.rotation.z = Math.sin(t * 1.3) * 0.06; hover.rotation.x = Math.sin(t * 1.1) * 0.04;
    prop.rotation.y += dt * 14;
    const P = jet.userData.puffs;
    for (let i = 0; i < P.length; i++) { const k = (t * 1.4 + i / P.length) % 1; P[i].y = -0.33 - k * 0.28; P[i].r = 0.09 * (1 - k * 0.7); P[i].x = Math.sin(i * 2 + k * 3) * 0.04; }
    jet.userData.refresh();
  };
  g.userData.focus = { y: 0, dist: 3.4 };
  g.userData.pools = [{ p: [0, 0, 0.45], r: 1.6, color: 0x8af0ff, k: 0.7 }];
  return g;
}

// ------------------------------------------------------------------ the teacup airship cafe
export function airship() {
  const g = new THREE.Group(); g.name = 'airship';
  const ship = new THREE.Group(); g.add(ship);
  const OX = 1.35;   // the cup is an oval, longer along x (the way it flies)
  const hull = mk(c => {
    c.at(M(0, 0, 0, 0, 0, 0, OX, 1, 1), () => {
      // saucer, then the cup (outer wall, rim, inner wall, all one profile)
      c.lathe([[0.001, -0.28], [1.6, -0.28], [2.7, -0.06], [3.05, 0.12], [3.1, 0.2], [2.95, 0.19], [1.6, 0.0], [0.001, 0.0]], { color: 0x9c88e6, top: 0xc9b8ff, smooth: false, gloss: 0.5 });
      c.add(torus(3.07, 0.05, PI * 2, 6, 40).rotateX(PI / 2), { m: M(0, 0.17, 0), color: 0xf2c45a, gloss: 0.8 });
      c.add(new THREE.LatheGeometry([[0.001, 0], [1.5, 0], [1.68, 0.06], [2.06, 0.42], [2.34, 1.0], [2.48, 1.55], [2.55, 1.76], [2.6, 1.84], [2.5, 1.88], [2.4, 1.62], [2.24, 1.2], [0.001, 1.2]].map(V2), 40),
        { color: 0xffc4dc, top: 0xfff4ea, gloss: 0.5 });
      c.add(torus(2.46, 0.045, PI * 2, 6, 40).rotateX(PI / 2), { m: M(0, 1.4, 0), color: 0xf2c45a, gloss: 0.8 });
      c.cyl(2.28, 2.3, { m: M(0, 1.1, 0, 0, 0, 0, 1, 0.12, 1), color: 0xc8925e, sides: 32 });                                     // deck
    });
    for (let i = 0; i < 14; i++) {   // polka dots on the porcelain
      const a = i / 14 * PI * 2, r = (i % 2 ? 2.37 : 2.27) + 0.01, x = Math.cos(a) * r * OX, z = Math.sin(a) * r;
      c.ball({ m: M(x, 0.85 + (i % 2) * 0.25, z, 0, Math.atan2(x, z), 0, 0.16, 0.16, 0.05), color: 0xb9a6f0 });
    }
    // the handle at the stern, then the propeller shaft
    c.at(M(-2.55 * OX - 0.35, 1.0, 0, 0, 0, PI / 2), () => c.add(torus(0.55, 0.12, PI, 8, 16), { color: 0xfff4ea, gloss: 0.5 }));
    c.tube([[-2.55 * OX - 0.85, 1.0, 0], [-2.55 * OX - 1.3, 1.0, 0]], 0.06, { color: 0xf2c45a });
    // the counter at the bow, under a scalloped awning, with a shelf of potions
    c.slab(1.0, 0.6, 1.5, { m: M(1.8, 1.5, 0), color: 0xc8925e, top: 0xe0aa74, round: 0.12 });
    c.slab(1.16, 0.08, 1.66, { m: M(1.8, 1.84, 0), color: 0xfff4ea, round: 0.3 });
    for (const z of [-0.75, 0.75]) c.tube([[1.4, 1.2, z], [1.4, 3.0, z]], 0.04, { color: 0xf2c45a });
    for (let i = 0; i < 6; i++) {
      const z = -0.9 + i * 0.36;
      c.slab(0.9, 0.05, 0.36, { m: M(1.75, 3.0, z, 0, 0, -0.38), color: i % 2 ? 0xfff4ea : 0xff8fbf, round: 0.2 });
      c.ball({ m: M(2.17, 2.8, z, 0, 0, 0, 0.18, 0.1, 0.18), color: i % 2 ? 0xfff4ea : 0xff8fbf });
    }
    c.slab(0.12, 0.6, 1.4, { m: M(1.25, 2.3, 0), color: 0x9a6a46, round: 0.2 });
    POTIONS.forEach((p, i) => { const b = BOTTLES[p.kind]; bottle(c, b.p, b.level, p.liquid, { m: M(1.38, 2.05, -0.55 + i * 0.27, 0, 0, 0, 1.0), stopper: p.stopper }); });
    c.slab(0.32, 0.03, 1.45, { m: M(1.36, 2.04, 0), color: 0x9a6a46, round: 0.2 });
    // a chimney shaped like a potion bottle, for steam
    c.lathe([[0.001, 0], [0.32, 0], [0.36, 0.25], [0.3, 0.55], [0.14, 0.75], [0.12, 1.05], [0.17, 1.1], [0.17, 1.16], [0.001, 1.16]], { m: M(-1.9, 1.15, 0), color: 0x7fe0c8, top: 0xb9fff0, gloss: 0.6 });
    // mast and ropes up to the balloon
    c.tube([[0, 1.15, 0], [0, 3.3, 0]], 0.07, { color: 0xc8925e });
    for (const [x, z] of [[-2.6, 1.6], [-2.6, -1.6], [2.4, 1.6], [2.4, -1.6]]) c.tube([[x, 1.86, z * 1.05], [x * 0.75, 3.55, z * 0.45]], 0.018, { color: 0xfff4ea, sides: 4 });
    // a hanging sign with a potion on it
    c.slab(0.05, 0.55, 0.7, { m: M(3.55, 2.45, 0), color: 0x4f3fc8, round: 0.3 });
    bottle(c, BOTTLES.flask.p, BOTTLES.flask.level, 0xff6fb4, { m: M(3.6, 2.27, 0, 0, 0, -PI / 2, 0, 1.25) });
    c.tube([[3.4, 3.2, 0], [3.55, 2.75, 0]], 0.015, { color: 0xf2c45a, sides: 4 });
  }, 'airship-hull');
  // the balloon: a striped blimp lying along x
  const ENV = { y: 5.3 };
  const balloon = mk(c => {
    const prof = new THREE.SplineCurve([[0.001, -4.5], [0.7, -4.1], [1.45, -3.1], [2.0, -1.6], [2.25, 0.2], [2.15, 2.0], [1.7, 3.3], [0.95, 4.05], [0.001, 4.3]].map(V2)).getPoints(30);
    c.at(M(0, ENV.y, 0, 0, 0, -PI / 2), () => {
      const n = 12;
      for (let i = 0; i < n; i++) c.add(new THREE.LatheGeometry(prof, 3, i / n * PI * 2, PI * 2 / n), { color: i % 2 ? 0xfff0f6 : 0x9d86e8, top: i % 2 ? 0xffffff : 0xc4b4ff, gloss: 0.3 });
      for (const [y, r] of [[-3.6, 1.15], [3.3, 1.72]]) c.add(torus(r, 0.06, PI * 2, 6, 28).rotateX(PI / 2), { m: M(0, y, 0), color: 0xf2c45a, gloss: 0.8 });
    });
    // moth-wing fins at the tail, with glowing eye spots
    for (const [rx, ry, rz] of [[-PI / 2, 0, 2.55], [-PI / 2, 0, -2.55 + PI * 2]]) {
      c.at(M(-3.4, ENV.y + (rz > 3 ? -0.6 : 0.6), 0, 0, 0, rz), () => {
        c.ball({ m: M(0.95, 0, 0, 0, 0, 0, 1.0, 0.62, 0.09), color: 0x8fe3d0, top: 0xc8fff0 });
        c.ball({ m: M(1.2, 0.05, 0, 0, 0, 0, 0.26, 0.26, 0.11), color: 0xffd0e8, glow: 0.7 });
      });
    }
    for (const s of [-1, 1]) {
      c.at(M(-3.4, ENV.y, 0.6 * s, 0, -s * 2.55, 0), () => {
        c.ball({ m: M(0.95, 0, 0, 0, 0, 0, 1.0, 0.09, 0.62), color: 0x8fe3d0, top: 0xc8fff0 });
        c.ball({ m: M(1.2, 0.05, 0, 0, 0, 0, 0.26, 0.11, 0.26), color: 0xffd0e8, glow: 0.7 });
      });
    }
    // a crescent moon on the nose
    c.at(M(4.45, ENV.y, 0, 0, PI / 2, 0), () => c.add(torus(0.42, 0.11, PI * 1.25, 8, 18), { m: M(0, 0, 0, 0, 0, -PI * 0.62), color: 0xfff2c0, glow: 0.9 }));
    // lanterns on strings under the balloon
    for (const [x, z, col] of LANTERNS) {
      c.tube([[x, ENV.y - 2.05, z], [x, ENV.y - 2.75, z]], 0.012, { color: 0xfff4ea, sides: 3 });
      c.lathe([[0.001, 0], [0.12, 0.02], [0.17, 0.13], [0.15, 0.26], [0.08, 0.32], [0.001, 0.33]], { m: M(x, ENV.y - 3.1, z), color: col, glow: 0.85 });
      c.cyl(0.07, 0.09, { m: M(x, ENV.y - 2.8, z, 0, 0, 0, 1, 0.06, 1), color: 0xf2c45a });
    }
  }, 'airship-balloon');
  const prop = mk(c => {
    c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.12), color: 0xf2c45a, gloss: 0.8 });
    for (let i = 0; i < 4; i++) c.at(M(0, 0, 0, i * PI / 2, 0, 0), () => c.leaf({ m: M(0, 0, 0, PI / 2, 0, PI / 2, 0.75, 1, 0.38), color: 0xffd0e8, bend: 0.1 }));
  }, 'airship-propeller');
  prop.position.set(-2.55 * OX - 1.32, 1.0, 0);
  const steam = makeCloud(Array.from({ length: 7 }, () => ({ x: -1.9, y: 2.4, z: 0, r: 0.2, tint: 0xfff8ff })), { name: 'airship-steam', detail: 1 });
  ship.add(hull, balloon, prop, steam);
  ship.add(halos([...LANTERNS.map(([x, z, col]) => ({ p: [x, ENV.y - 2.95, z], size: 2.6, color: col })),
    { p: [4.35, ENV.y + 0.1, 0], size: 3.5, color: 0xfff2c0 }, { p: [1.38, 2.2, 0], size: 2.0, color: 0xff9ad0 }]));
  // sailing: a long loop behind the island that passes the dock, so it never parks in front of the toys
  // (an ellipse centred behind the island; the dock is on its near side), then back to the dock when told to stop
  const D = LAYOUT.airship, C = SAIL;
  const th0 = Math.acos((D.p[0] - C.x) / C.a);
  const sail = g.userData.sail = { on: true, a: th0, v: 0, docked: true };
  const HULL = [[-2.1, 2.3], [0, 2.9], [2.1, 2.3]], _p = new THREE.Vector3();
  g.userData.hull = () => HULL.map(([x, r]) => { _p.set(x, 0, 0); ship.localToWorld(_p); return { x: _p.x, z: _p.z, r, y0: _p.y - 0.3 }; });
  g.userData.anim = (t, dt) => {
    // speed: up to 1.5 a second while sailing; when stopping, keep going round to the dock and ease in
    let want = sail.on ? 1.5 : 0;
    const per = (C.a + C.b) / 2;   // about how far one radian of the loop is
    if (!sail.on && !sail.docked) {
      const left = ((sail.a - th0) % (PI * 2) + PI * 2) % (PI * 2) * per;
      want = left < 0.05 || left > PI * 2 * per - 0.3 ? 0 : Math.min(1.5, 0.15 + left * 0.25);
      if (want === 0) { sail.a = th0; sail.docked = true; }
    }
    if (sail.on) sail.docked = false;
    sail.v += (want - sail.v) * Math.min(1, dt * 0.8);
    const sn = Math.sin(sail.a), cs = Math.cos(sail.a);
    sail.a -= sail.v * dt / Math.hypot(C.a * sn, C.b * cs);
    const wob = 1 + Math.sin(sail.a * 3) * 0.04 * Math.min(1, sail.v);   // a lazy weave, not a perfect loop
    const x = C.x + Math.cos(sail.a) * C.a * wob, z = C.z + Math.sin(sail.a) * C.b * wob;
    const tx = C.a * Math.sin(sail.a), tz = -C.b * Math.cos(sail.a);
    g.position.set(x, D.p[1] - 0.15 * Math.min(1, sail.v), z);
    g.rotation.y = Math.atan2(-tz, tx);
    ship.position.y = Math.sin(t * 0.7) * 0.18; ship.rotation.x = Math.sin(t * 0.43) * 0.02 + 0.05 * sail.v / 1.5;   // banks into the turn
    ship.rotation.z = Math.sin(t * 0.55) * 0.025 - 0.03 * sail.v / 1.5;                                               // and dips its bow a touch
    prop.rotation.x += dt * (2 + sail.v * 6);
    const P = steam.userData.puffs;
    for (let i = 0; i < P.length; i++) { const k = (t * 0.22 + i / P.length) % 1; P[i].y = 2.38 + k * 2.4; P[i].x = -1.9 - k * (1.6 + sail.v * 1.2) + Math.sin(k * 6 + i) * 0.12; P[i].z = Math.sin(i * 1.7) * 0.15 * k; P[i].r = 0.14 + Math.sin(k * PI) * 0.32; }
    steam.userData.refresh();
  };
  g.userData.focus = { y: 3.0, dist: 19 };
  g.userData.pools = [{ p: [-1.3, ENV.y - 3.0, 0], r: 4.2, color: 0xffb86a, k: 0.6 }, { p: [1.6, ENV.y - 3.0, 0], r: 4.2, color: 0xff9ad0, k: 0.6 }, { p: [1.5, 2.4, 0], r: 2.2, color: 0xff9ad0, k: 0.45 }];
  return g;
}
const LANTERNS = [[-2.2, 1.15, 0xffb86a], [-0.7, -1.35, 0xffd27a], [0.8, 1.35, 0xff9ad0], [2.3, -1.15, 0xffd27a]];

// ------------------------------------------------------------------ the sky island everything stands on
export function island() {
  const g = new THREE.Group(); g.name = 'island';
  const lumpy = (v) => { const a = Math.atan2(v.z, v.x); if (v.y < -0.4) { const k = 1 + Math.sin(a * 5) * 0.06 + Math.sin(a * 9 + 1) * 0.04; v.x *= k; v.z *= k; } };
  g.add(mk(c => {
    c.lathe([[0.001, 0], [6.6, 0], [7.0, -0.22], [6.95, -0.55]], { color: 0x80d49c, top: 0x9ae6b0, smooth: false, gloss: 0.1, sides: 48 });   // grass top
    c.lathe([[6.95, -0.55], [6.7, -0.9], [5.6, -2.0], [3.9, -3.6], [2.2, -5.4], [0.9, -7.0], [0.001, -8.0]], { color: 0x5a4aa0, top: 0xb39ae6, gloss: 0.2, sides: 48, warp: lumpy });   // rock underside
    for (let i = 0; i < 16; i++) {   // the grass lip drips over the edge
      const a = i / 16 * PI * 2 + 0.1; c.ball({ m: M(Math.cos(a) * 6.85, -0.42, Math.sin(a) * 6.85, 0, -a, 0, 0.38, 0.26, 0.5), color: 0x80d49c });
    }
    // glowing crystals and roots hanging under the island
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996, d = 1.5 + (i % 4) * 1.1, y = -2.3 - (4 - d / 1.4) * 0.8;
      c.lathe([[0.001, 0], [0.22, -0.3], [0.16, -1.0 - (i % 3) * 0.4], [0.001, -1.4 - (i % 3) * 0.5]], { m: M(Math.cos(a) * d, y, Math.sin(a) * d, 0.2 * Math.sin(a), 0, 0.2 * Math.cos(a)), color: i % 2 ? 0x8affea : 0xff9ad0, glow: [0.3, 0.9], flat: true, sides: 5 });
    }
    // path of stepping stones to the pier
    for (let i = 0; i < 6; i++) c.slab(0.7, 0.12, 0.55, { m: M(0.8 + Math.sin(i) * 0.25, 0.03, -1.2 - i * 0.95, 0, i * 0.5, 0), color: 0xd6ccf2, round: 0.4 });
    // the pier, out to the airship
    c.slab(1.4, 0.14, 3.6, { m: M(1.5, 0.08, -7.8), color: 0xc8925e, round: 0.15 });
    for (let i = 0; i < 7; i++) c.slab(1.5, 0.04, 0.06, { m: M(1.5, 0.16, -6.2 - i * 0.5), color: 0x9a6a46, round: 0 });
    for (const [x, z] of [[0.85, -6.1], [2.15, -6.1], [0.85, -9.5], [2.15, -9.5]]) c.cyl(0.08, 0.07, { m: M(x, -0.6, z, 0, 0, 0, 1, 1.25, 1), color: 0x9a6a46 });
    // glow mushrooms and grass tufts
    for (const [x, z, s, col] of [[-2.5, 3.2, 1, 0x8affea], [-2.1, 3.6, 0.7, 0xff9ad0], [3.9, 0.4, 0.9, 0xffd27a], [4.3, 0.9, 0.6, 0x8affea], [-4.8, -0.6, 0.8, 0xff9ad0], [2.6, 4.8, 0.7, 0xffd27a]]) {
      c.cyl(0.05 * s, 0.04 * s, { m: M(x, 0, z, 0, 0, 0, 1, 0.22 * s, 1), color: 0xfff4ea });
      c.lathe([[0.001, 0], [0.2 * s, 0.01], [0.17 * s, 0.09 * s], [0.001, 0.14 * s]], { m: M(x, 0.2 * s, z), color: col, glow: 0.8 });
    }
    c.phase = 0;
    for (let i = 0; i < 40; i++) {
      const a = i * 2.39996, d = 2 + (i * 0.37) % 4.6, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x - 0.2, z - 2) < 1.8 || (Math.abs(x - 0.9) < 0.8 && z < -1)) continue;
      c.at(M(x, 0, z, 0, a, 0), () => { c.sway(0.5, 0.35, 1.5, (i % 7) / 7); for (let k = 0; k < 3; k++) c.leaf({ m: M(0, 0, 0, 0, k * 2.1, 1.1 + k * 0.15, 0.35, 1, 0.08), color: 0x6cbf9a, bend: 0.1 }); c.calm(); });
    }
    // a lamp post with a crescent hook and a moon lantern
    c.tube([[-3.2, 0, 0.6], [-3.2, 2.3, 0.6]], 0.06, { color: 0x4f3fc8 });
    c.at(M(-3.2, 2.55, 0.6, 0, 0, 0), () => c.add(torus(0.3, 0.045, PI * 1.4, 6, 16), { m: M(0, 0, 0, 0, 0, -0.35), color: 0xf2c45a, gloss: 0.8 }));
    c.tube([[-2.92, 2.42, 0.6], [-2.92, 2.1, 0.6]], 0.012, { color: 0xfff4ea, sides: 3 });
    c.ball({ m: M(-2.92, 1.95, 0.6, 0, 0, 0, 0.17, 0.19, 0.17), color: 0xfff2c0, glow: 0.95 });
    c.lathe([[0.15, 0], [0.12, 0.08], [0.001, 0.12]], { m: M(-2.92, 2.08, 0.6), color: 0xf2c45a });
  }, 'island'));
  // cotton-candy trees: curvy trunks under cloud canopies
  const trees = [[-4.3, -2.6, 1.0, 0xffd6ec], [-1.8, -4.9, 0.8, 0xd6fff0], [4.6, -0.6, 0.7, 0xe3d6ff], [-5.2, 2.2, 0.75, 0xe3d6ff]];
  g.add(mk(c => {
    for (const [x, z, s] of trees) c.tube([[x, 0, z], [x + 0.15 * s, 1.0 * s, z], [x - 0.1 * s, 1.9 * s, z + 0.05], [x + 0.05 * s, 2.5 * s, z]], [0.16 * s, 0.07 * s], { curve: true, color: 0x9a6a46, top: 0xc8925e });
  }, 'tree-trunks'));
  trees.forEach(([x, z, s, tint], i) => {
    g.add(makeCloud(blob(1.05 * s, 14, 11 + i, { tint, squash: 0.85 }).map(p => ({ ...p, x: p.x + x, y: p.y + 2.9 * s, z: p.z + z })), { name: 'tree-canopy' }));
  });
  g.add(halos([{ p: [-2.92, 1.95, 0.6], size: 3.2, color: 0xffe8a8 },
    ...[[-2.5, 3.2, 0x8affea], [-2.1, 3.6, 0xff9ad0], [3.9, 0.4, 0xffd27a], [4.3, 0.9, 0x8affea], [-4.8, -0.6, 0xff9ad0], [2.6, 4.8, 0xffd27a]].map(([x, z, col]) => ({ p: [x, 0.3, z], size: 0.9, color: col }))]));
  g.userData.pools = [{ p: [-2.92, 1.8, 0.6], r: 5.5, color: 0xffd890, k: 0.8 }];
  g.scale.setScalar(0.8);
  return g;
}

const MOON = [-34, 3, -95];
// ------------------------------------------------------------------ the sky: a ground of cloud, far cloud banks, the moon
// The ground layer the island sits in is a field of puffs that the airship's hull pushes aside as it floats through
// (Moss 2026-12-19): each puff is shoved out of the hull's way, bulges up a little in the bow wave, and springs back
// to where it rests once the ship has passed, so the cafe leaves a wake that slowly fills in.
export function skyworld() {
  const g = new THREE.Group(); g.name = 'skyworld';
  const near = bank({ r0: 4.4, r1: 26, n: 500, y: -1.95, size: [1.3, 2.3], seed: 5, flat: 0.6 });
  for (const p of near) {   // keep the puffs by the island under its grass lip
    const d = Math.hypot(p.x, p.z);
    if (d < 9) p.y = Math.min(p.y, -0.45 - (9 - d) * 0.12 - p.r * p.squash);
  }
  const rest = near.map(p => ({ x: p.x, y: p.y, z: p.z, r: p.r, vx: 0, vy: 0, vz: 0 }));
  const ground = makeCloud(near, { name: 'cloud-ground' });
  const far = makeCloud(bank({ r0: 24, r1: 90, n: 120, y: -2.6, size: [4, 8], seed: 9, flat: 0.5 }), { name: 'cloud-far', detail: 1 });
  g.add(ground, far);
  // a deep floor of cloud under the puffs, so a gap between them reads as cloud in shadow, not open sky
  g.add(mk(c => c.cyl(130, 130, { m: M(0, -2.9, 0, 0, 0, 0, 1, 0.05, 1), color: 0xa898e6, sides: 40 }), 'cloud-floor'));
  const banks = [[-34, 3, -40, 4, 0xfff0fa], [40, 5, -48, 5, 0xeef0ff], [-48, 2, 8, 4.5, 0xf0fff8], [30, 1, 26, 3.5, 0xfff0fa], [8, 7, -72, 6, 0xeef0ff]];
  banks.forEach(([x, y, z, r, tint], i) => g.add(makeCloud(bank({ r1: r * 1.6, n: 9, size: [r * 0.45, r * 0.85], seed: 20 + i, tint, flat: 0.7 }).map(p => ({ ...p, x: p.x + x, y: p.y + y, z: p.z + z })), { name: 'far-cloud', detail: 1 })));
  g.add(mk(c => {
    // the crescent moon, wearing a nightcap
    const pts = [], R = 4.5;
    for (let i = 0; i <= 16; i++) { const a = -1.9 + 3.8 * i / 16; pts.push([Math.cos(a) * R * 0.75, Math.sin(a) * R, 0]); }
    c.at(M(...MOON, 0, 0.35, 0.25), () => {
      c.tube(pts, (t) => 0.18 + Math.sin(t * PI) * 1.7, { curve: true, color: 0xfff2c0, glow: 2, sides: 10 });
      c.tube([[1.5, 3.3, 0], [1.0, 5.0, 0], [-0.5, 5.9, 0], [-1.7, 5.4, 0]], (t) => 1.0 * (1 - t) + 0.14, { curve: true, color: 0x8ec8ff, glow: 1.8, sides: 8 });
      c.ball({ m: M(-1.8, 5.2, 0, 0, 0, 0, 0.4), color: 0xffffff, glow: 2 });
    });
    // a few small floating rocks around the island
    for (const [x, y, z, s] of [[-16, 1.5, -4, 0.8], [17, 3.5, 3, 0.6], [-8, 4.5, -15, 0.5], [12, 1.8, 13, 0.7]]) {   // clear of the airship's circle
      c.lathe([[0.001, 0.25], [1, 0.2], [1.05, 0], [0.7, -0.6], [0.001, -1.4]], { m: M(x, y, z, 0, x, 0, s), color: 0x5a4aa0, top: 0xb39ae6, flat: true, sides: 7 });
      c.lathe([[0.001, 0.32], [1.0, 0.22], [1.02, 0.2]], { m: M(x, y, z, 0, x, 0, s), color: 0x8fdcb4, smooth: false, sides: 7 });
    }
  }, 'moon-rocks'));
  g.add(halos([{ p: [MOON[0] + 1.0, MOON[1], MOON[2]], size: 40, color: 0x8a7ab0 }]));
  g.userData.anim = (t, dt) => { far.rotation.y += dt * 0.004; };
  // push the ground puffs out of the hull's way. hull: [{ x, z, r, y0 }] circles in world space (y0: the hull's bottom)
  g.userData.displace = (hull, dt) => {
    if (!dt) return;
    for (let i = 0; i < near.length; i++) {
      const p = near[i], q = rest[i];
      let ox = p.x - q.x, oy = p.y - q.y, oz = p.z - q.z;
      // spring back to rest, a little under-damped so the wake ripples as it fills
      q.vx += (-ox * 1.6 - q.vx * 1.5) * dt; q.vy += (-oy * 2.2 - q.vy * 1.8) * dt; q.vz += (-oz * 1.6 - q.vz * 1.5) * dt;
      p.x += q.vx * dt; p.y += q.vy * dt; p.z += q.vz * dt;
      for (const h of hull) {
        if (p.y + p.r * 0.6 < h.y0) continue;
        const dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 0.001, min = h.r + p.r * 0.55;
        if (d >= min) continue;
        const push = min - d, nx = dx / d, nz = dz / d;
        p.x += nx * push; p.z += nz * push; p.y += push * 0.3;           // shoved aside, heaped up in a bow wave
        q.vx += nx * push * 2.5; q.vz += nz * push * 2.5; q.vy += push * 0.8;
      }
      ox = p.x - q.x; oz = p.z - q.z;
      p.r = q.r * (1 + Math.min(0.22, Math.hypot(ox, oz) * 0.07));      // heaped puffs swell
    }
    ground.userData.refresh();
  };
  // how far the furthest ground puff is from where it rests (tests: the wake)
  g.userData.wake = () => near.reduce((m, p, i) => Math.max(m, Math.hypot(p.x - rest[i].x, p.z - rest[i].z)), 0);
  return g;
}

// ------------------------------------------------------------------ the whole diorama
// where each toy stands (and what the page's focus buttons look at)
// the airship's sailing loop: an ellipse centred behind the island, a across (x), b deep (z)
const SAIL = { x: 0, z: -13.5, a: 13, b: 4.5 };
export const LAYOUT = {
  elf: { p: [-0.5, 0, 1.7], ry: 0.95 },
  potions: { p: [0.65, 0, 2.15], ry: 0.3 },
  patron: { p: [1.95, 0, 2.7], ry: -1.05 },
  bot: { p: [-1.75, 1.25, 3.0], ry: 0.55 },
  airship: { p: [1.5, -0.85, -9.03], ry: 0 },   // the dock, on the near side of its sailing loop
};
export function buildWorld({ facets = false } = {}) {
  FORM = facets ? FORMS.facets : FORMS.round;
  resetClouds();
  const root = new THREE.Group(); root.name = 'dream';
  const parts = { island: island(), skyworld: skyworld(), elf: elf(), potions: potions(), patron: patron(), bot: bot(), airship: airship() };
  for (const [k, o] of Object.entries(parts)) {
    const L = LAYOUT[k]; if (L) { o.position.set(...L.p); o.rotation.y = L.ry; }
    root.add(o);
  }
  // each frame: animate the toys, then let the airship's hull part the cloud ground
  const update = (t, dt) => {
    for (const o of Object.values(parts)) o.userData.anim?.(t, dt);
    parts.skyworld.userData.displace(parts.airship.userData.hull(), dt);
  };
  return { root, parts, update };
}
