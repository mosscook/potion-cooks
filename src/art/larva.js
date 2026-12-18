// The young cafe (the 'larva' life stage, content/evolutions.js): a new family's cafe. It began as a soft grub
// (Moss 2026-12-16: "starting from a larva stage"); Moss 2026-12-18 asked for "a smaller cute beetle, not a grub".
// So it is the Cozy beetle (art/cafe-beetle.js) young: smaller, rounder and chibi, with a big head for its body,
// short legs, a small Glow sac, plain stone wing covers with only a little moss on them, and no launcher yet. It grows
// into the ornate adult (roof slats, sapling, the blossom launcher) at metamorphosis.
//
//   const b = makeLarvaCafe();   scene.add(b.g);
//   each frame: b.updateLegs(phase, moving, 0, tuck)   b.setEnergy(glow, max)   b.tick(t, dt)
//   It answers the same calls as the Cozy beetle, so the world view drives either: aim / setGunner / setAmmo do
//   nothing (no launcher yet), seats.pilot is the pod in its head, seats.counter at its serving window.
import { makeCafeBeetle } from './cafe-beetle.js';

export const LARVA_DEFAULTS = {
  size: 0.72,                // whole model (the adult is 1)
  dome: [1.6, 1.3, 1.32],    // a rounder, shorter shell
  pro: [1.3, 0.6, 0.62],
  head: [0.8, 0.64, 0.7],    // a big head for its body: chibi
  legReach: 0.86,            // short legs
  abdomen: 0.72,             // a small Glow sac
  headLift: 0.2,
  ornate: 0,                 // no roof slats, sapling or bloom stalk yet
  turret: 0,                 // no launcher yet
};

export function makeLarvaCafe(S0 = {}, over = {}) {
  const b = makeCafeBeetle({ ...LARVA_DEFAULTS, ...S0 }, over);
  const setEnergy = b.setEnergy, setBots = b.setBots;
  return Object.assign(b, {
    style: 'larva', kind: 'larva', launcher: null, pivot: null,
    seats: { ...b.seats, gunner: null },
    aim() {}, setGunner() {}, setAmmo() {},
    setEnergy(glow, max = 70, ref = 150) { setEnergy(glow, max, ref); },
    setBots(ks, t) { const { lob, ...rest } = ks || {}; setBots(rest, t); },   // no gunner's seat for a Launchor
    dims: { ...b.dims, top: (b.dims.y + b.dims.E[1]) * b.dims.size },
  });
}
