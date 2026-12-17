// The Lantern Glade (Moss, 2026-12-16: "a small functional and visual/landscaped safe zone at the starting/departure
// point where the run begins"). A ring of lantern mushrooms round the spot where the cafe wakes up at dusk, with a
// gate on the far side where the run sets off. Inside the ring the family can get ready in peace:
//
//   - no spirit comes in: patrons, crowds and wave spirits are kept outside the lanterns, and a feral that gets in
//     calms down (clingers drop off); nothing notices a cafe standing in the glade;
//   - the night waits: the timers for groups, rush hour, swarm waves and frenzies don't run while the cafe is in the
//     glade (and waves and frenzies don't start counting until the cafe first walks out);
//   - the glow spring tops the sac back up, after the cafe has stood still a moment, to the Glow a run starts with
//     (never past it, so waiting at the start isn't a way to begin richer).
//
// It is for the start of the run: walk back to it later and it is just as safe, but it is a long way back.
// The ring itself (where and how big) is route data (route.glade); its numbers are balance.glade (content/glade.js).
//
//   S.glade  { in: the cafe is in the glade, still: seconds it has stood still there, out: times it has left }
//
// Events: gladeOut { first } the cafe walked out through the ring (first: the run setting off), gladeIn the cafe came
//         back in, gladeFull the spring has topped the sac up, calmed { sid, by: 'glade' } a feral calmed at the ring.
//         Glow from the spring comes in as addGlow(S, v, 'glade') (the wave ledger shows it).
//
// Pure: plain data in, plain data out, no three.js or DOM.

const K = world => world.content.balance.glade;
// the ring: { x, z, r } from the route, or null on a route without one
export const gladeOf = world => world.route.glade || null;
// is (x, z) inside the ring (pad: extra room past the lanterns)
export function inGlade(world, x, z, pad = 0) {
  const G = gladeOf(world); return !!G && Math.hypot(x - G.x, z - G.z) < G.r + pad;
}
// spirits the ring keeps out: anyone still out and about (not decor, not fading away full or hungry)
const KEPT_OUT = new Set(['wander', 'crave', 'wait', 'impatient', 'feral']);

export function stepGlade(S, world, dt, ev, api) {
  const G = gladeOf(world), g = S.glade; if (!G || !g) return;
  const P = K(world), B = S.beetle, inside = inGlade(world, B.x, B.z);
  if (inside !== g.in) {
    g.in = inside; g.still = 0; g.full = false;
    if (inside) ev.push({ type: 'gladeIn' }); else { ev.push({ type: 'gladeOut', first: !g.out }); g.out++; }
  }
  if (inside) {
    // the night waits: give back the time the crowds (order 10) are about to take off their clocks (the waves, 15,
    // and frenzies, 16, hold their own clocks while S.glade.in)
    const X = S.crowd; if (X) { X.groupT += dt; if (!X.rush) X.rushT += dt; }
    // the glow spring: once the cafe has stood still a moment, back up to the Glow a run starts with
    g.still = Math.abs(B.speed) < P.still ? g.still + dt : 0;
    const C = S.cafe, cap = Math.min(C.max, world.content.balance.glow.start);
    if (g.still >= P.settle && C.glow < cap) {
      api.addGlow(S, Math.min(P.regen * dt, cap - C.glow), 'glade');
      if (C.glow >= cap - 1e-6 && !g.full) { g.full = true; ev.push({ type: 'gladeFull' }); }
    }
  }
  // the ring keeps spirits out: anyone inside is set back just past the lanterns, and a feral calms down first.
  // Not in the practice lobby (sim/lobby.js): there the glade is where friendly patrons come to be served.
  if (S.lobby) return;
  const edge = G.r + P.ward;
  for (const s of S.spirits) {
    if (s.decor || !KEPT_OUT.has(s.state)) continue;
    const dx = s.x - G.x, dz = s.z - G.z, d = Math.hypot(dx, dz); if (d >= edge) continue;
    if (s.state === 'feral') { s.state = 'crave'; s.cling = 0; s.need = Math.max(s.need, P.calmNeed); ev.push({ type: 'calmed', sid: s.id, by: 'glade' }); }
    if (s.state === 'wait' || s.state === 'impatient') s.state = 'crave';   // no queue at a window in the glade
    const ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 1;
    s.x = G.x + ux * edge; s.z = G.z + uz * edge; s.y = world.hgt(s.x, s.z);
    const out = s.vx * ux + s.vz * uz; if (out < 0) { s.vx -= out * ux; s.vz -= out * uz; }   // its drift no longer points in
  }
}

export const feature = {
  id: 'glade', version: 1, order: 9,   // before the crowds (10) and the waves (15): their clocks stop the same tick
  live: true,
  init: (world, S) => ({ in: inGlade(world, S.beetle.x, S.beetle.z), still: 0, full: false, out: 0 }),
  step: stepGlade,
  notice: (S, world) => (S.glade?.in && !S.lobby ? 0 : 1),   // nothing notices a cafe in the glade (but the practice lobby's patrons do: sim/lobby.js)
};
