// The Foragor (sim/foragor.js): the cafe's foraging bot, a little stone golem like the other helpers (art/golems.js)
// with a woven basket on its back, a sprout on its head and a leaf rune. No eyes. Its stick legs (single lines) swing as it walks,
// it bobs down to pick, and the basket glows in the ingredient's colour while it carries one.
//
//   const f = makeForagor();   scene.add(f.g);
//   each frame: f.set({ walking: 0..1, picking: bool, carry: css colour | null }, t, dt)
import * as THREE from 'three';
import { halo } from './assets.js';
import { makeBatch } from './batch.js';

const STONE = 0xa39c8e, STONE_D = 0x6f685c, FILL = 0x0a0908, MOSS = 0x8be36b, WEAVE = 0xb08a58, RUNE = 0x9ff5e6;

// a rough pebble (seeded, so it looks the same every time)
function pebble(r, seed, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, seen = new Map();
  let s = seed * 9301 + 49297; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, 0.85 + rnd() * 0.3);
    const m = seen.get(k); p.setXYZ(i, p.getX(i) * m * sx, p.getY(i) * m * sy, p.getZ(i) * m * sz);
  }
  return g;
}

export function makeForagor(scale = 0.5) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.scale.setScalar(scale);
  const B = makeBatch();
  B.wire(pebble(0.55, 3, 1, 0.9, 0.85), STONE, FILL, { p: [0, 1.05, 0] });          // round body
  B.wire(pebble(0.32, 5), STONE, FILL, { p: [0, 1.78, 0.05] });                    // head
  // a leaf rune on the chest
  B.line([[0, 0.82, 0.48], [0, 1.25, 0.5]], RUNE).line([[0, 1.25, 0.5], [-0.12, 1.08, 0.47], [0, 0.95, 0.48]], RUNE).line([[0, 1.25, 0.5], [0.12, 1.08, 0.47], [0, 0.95, 0.48]], RUNE);
  // a sprout on its head
  B.line([[0, 2.05, 0.05], [0.04, 2.35, 0.05]], MOSS).line([[0.04, 2.3, 0.05], [-0.16, 2.42, 0.08], [-0.02, 2.24, 0.06]], MOSS).line([[0.04, 2.35, 0.05], [0.22, 2.48, 0.02], [0.08, 2.3, 0.04]], MOSS);
  // arms
  for (const s of [-1, 1]) B.line([[s * 0.45, 1.2, 0.05], [s * 0.68, 0.98, 0.16], [s * 0.6, 0.74, 0.28]], STONE);   // stick arms (single lines, Moss 2026-12-16)
  // the woven basket on its back: a short open cylinder with a cross weave and two straps
  const bz = -0.62, by = 1.2;
  B.wire(new THREE.CylinderGeometry(0.42, 0.32, 0.6, 7, 1, true), WEAVE, FILL, { p: [0, by, bz] });
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); B.line([[c * 0.32, by - 0.3, bz + sn * 0.32], [Math.cos(a + 0.45) * 0.42, by + 0.3, bz + Math.sin(a + 0.45) * 0.42]], WEAVE); }
  for (const s of [-1, 1]) B.line([[s * 0.25, by + 0.28, bz + 0.3], [s * 0.3, 1.5, -0.2], [s * 0.32, 0.85, -0.25]], WEAVE);
  body.add(B.build());
  const glow = halo(0xffffff, 1.4, 0); glow.position.set(0, by + 0.35, bz); body.add(glow);
  const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); fruit.position.set(0, by + 0.32, bz); fruit.visible = false; body.add(fruit);
  // legs: one stick line each, swung from the hip
  const legs = [-1, 1].map(s => {
    const hip = new THREE.Group(); hip.position.set(s * 0.25, 0.62, 0); g.add(hip);
    const lb = makeBatch(); lb.line([[0, 0, 0], [0, -0.3, 0.06], [0, -0.62, 0]], STONE); hip.add(lb.build());
    return hip;
  });
  let phase = 0;
  return {
    g,
    set({ walking = 0, picking = false, carry = null }, t, dt) {
      phase += dt * (4 + walking * 8) * (walking > 0.02 ? 1 : 0);
      legs.forEach((h, i) => { h.rotation.x = Math.sin(phase + i * Math.PI) * 0.7 * walking; });
      body.position.y = Math.abs(Math.sin(phase)) * 0.08 * walking - (picking ? 0.25 + Math.sin(t * 9) * 0.06 : 0);
      body.rotation.x = picking ? 0.55 : walking * 0.12;
      if (carry) { glow.material.color.set(carry); fruit.material.color.set(carry); }
      glow.material.opacity = carry ? 0.55 + Math.sin(t * 4) * 0.1 : 0; fruit.visible = !!carry;
    },
  };
}
