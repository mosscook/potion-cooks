// Sky treasures (sim/sky.js): seed-borne treasures drifting high over the route, for the Overseer's balloon to sweep up.
//   puff    a dandelion puff: a dome of fine seed hairs over a stem, carrying a bead of Glow
//   pebble  a winged maple seed (a samara) spinning slowly, a pebble where the seed should be
//   seed    a tower seed sprouting inside a soap bubble, tinted for the tower it grows into
// Each glows softly so it reads from the Overseer's height against the black. Everything here is visual.
//
//   const t = makeSkyTreasure('seed', 'lure');   scene.add(t.root);
//   each frame: t.update(time, dt)    t.caught() plays the catch (a flash and a fade), t.done once it has
//   t.dispose()
import * as THREE from 'three';
import { halo, circlePts } from './assets.js';
import { makeBatch } from './batch.js';

const TAU = Math.PI * 2, GOLD = 0xffcf6b, HAIR = 0xfff1cc, WING = 0xd9b48a, PEBBLE = 0xd9c9a8, BUBBLE = 0x9ff5e6;
export const SEED_TINT = { sprinkler: 0xffffff, snare: 0xd8f0e8, lure: 0xb6f08c, glowcap: 0xffcf6b };

export function makeSkyTreasure(kind, tower = 'sprinkler') {
  const root = new THREE.Group(); root.name = 'sky-' + kind;
  const spin = new THREE.Group(); root.add(spin);
  const B = makeBatch(); let glowCol = GOLD, glowSize = 2.4, bubble = null;
  if (kind === 'puff') {
    // a stem with the Glow bead at its foot, and a dome of hairs fanning out from its tip, each ending in a little star
    B.line([[0, -0.55, 0], [0, 0.15, 0]], HAIR);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, up = 0.35 + (i % 3) * 0.12, r = 0.5 - (i % 3) * 0.08, tip = [Math.cos(a) * r, 0.15 + up, Math.sin(a) * r];
      B.line([[0, 0.15, 0], [tip[0] * 0.5, 0.15 + up * 0.7, tip[2] * 0.5], tip], HAIR);
      for (const b of [-0.5, 0.5]) B.line([tip, [tip[0] + Math.cos(a + b) * 0.08, tip[1] + 0.05, tip[2] + Math.sin(a + b) * 0.08]], HAIR);
    }
    B.wire(new THREE.IcosahedronGeometry(0.13, 0), GOLD, 0x2a1e08, { p: [0, -0.62, 0] });
  } else if (kind === 'pebble') {
    // a samara: a veined wing out to one side, the pebble at its root
    const wing = [[0, 0, 0], [0.25, 0.08, 0.12], [0.75, 0.1, 0.2], [1.05, 0.06, 0.1], [1.05, 0.03, -0.08], [0.7, 0.02, -0.14], [0.25, 0.0, -0.08]];
    B.line(wing, WING, { loop: true });
    for (let i = 1; i < 5; i++) B.line([[0.05, 0.01, 0], [0.22 * i, 0.06, 0.12 - i * 0.03]], WING);
    B.wire(new THREE.DodecahedronGeometry(0.17, 0), PEBBLE, 0x14110c, { p: [-0.02, -0.02, 0], s: [1.2, 0.85, 1] });
    spin.position.x = -0.45; glowCol = PEBBLE; glowSize = 1.9;
  } else {
    // a seed with two leaves and a curl of root, inside a bubble
    const c = SEED_TINT[tower] ?? 0xffffff;
    B.wire(new THREE.IcosahedronGeometry(0.12, 0), c, 0x0a0c0c, { p: [0, -0.1, 0], s: [0.8, 1.2, 0.8] });
    B.line([[0, 0.02, 0], [0.02, 0.16, 0], [0, 0.24, 0]], c);
    for (const s of [-1, 1]) B.line([[0, 0.2, 0], [s * 0.1, 0.3, 0.02], [s * 0.2, 0.28, 0], [s * 0.12, 0.22, 0], [0, 0.2, 0]], c);
    B.line([[0, -0.24, 0], [0.05, -0.32, 0.02], [0, -0.38, 0.05], [-0.04, -0.34, 0.02]], c);
    bubble = new THREE.Group(); root.add(bubble);
    const BB = makeBatch();
    for (const tilt of [0, Math.PI / 3, -Math.PI / 3]) BB.line(circlePts(0.5, 24).map(([x, , z]) => [x, z * Math.sin(tilt), z * Math.cos(tilt)]), BUBBLE, { loop: true });
    bubble.add(BB.build()); bubble.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = 0.35; } });
    const shine = halo(0xffffff, 0.25, 0.8); shine.position.set(-0.22, 0.22, 0.3); bubble.add(shine);
    glowCol = c; glowSize = 2;
  }
  spin.add(B.build());
  const glow = halo(glowCol, glowSize, 0.4); root.add(glow);
  const ph = Math.random() * TAU;
  let caughtT = -1;
  const api = { root, kind, done: false };
  api.update = (t, dt) => {
    if (caughtT >= 0) {   // caught: a flash, then it shrinks away up into the balloon
      caughtT += dt; const u = Math.min(1, caughtT / 0.5);
      glow.material.opacity = 0.9 * (1 - u); glow.scale.setScalar(glowSize * (1 + u * 1.5)); spin.scale.setScalar(1 - u); if (bubble) bubble.scale.setScalar(1 + u * 0.6);
      if (u >= 1) { api.done = true; root.visible = false; }
      return;
    }
    if (kind === 'pebble') { root.rotation.y = t * 2.2 + ph; root.rotation.z = Math.sin(t * 1.1 + ph) * 0.15; }
    else root.rotation.y = Math.sin(t * 0.4 + ph) * 0.6;
    if (kind === 'puff') root.rotation.z = Math.sin(t * 0.7 + ph) * 0.12;
    glow.material.opacity = 0.32 + Math.sin(t * 1.8 + ph) * 0.1;
  };
  api.caught = () => { if (caughtT < 0) caughtT = 0; };
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}
