// Frenzies (Moss, 2026-12-17: "add frenzies that just occasionally appear and run towards cafe"). Now and then a
// small pack of feral spirits shows up out of nowhere, a little way off, and sprints at the cafe: faster than any
// feral, straight for it (they don't need to notice it first). Once they reach it they are ordinary ferals: they hit
// the shell, inchlings and hoppers cling, a drink they want or white hits calm them, towers and the Waiter help.
// Calm the whole pack for a small bounty. A pack still going after maxTime is just ordinary ferals.
//
// They wait for the run like the waves: no clock until the cafe first walks out of the Lantern Glade, none while it
// is back in it, none near town, and none while a swarm wave is warned or on (the clock waits at zero until then).
// Numbers in balance.frenzy (content/frenzy.js).
//
//   S.frenzy { t: seconds to the next one, n: frenzies so far, active: { n, t } | null }
//   a frenzy spirit carries frenzy (its pack number), hunt (heads for the cafe from anywhere) and boost (speed x,
//   while it is running in).
//
// Events: frenzy { n, count, side, x, z } (the pack appeared: x, z its middle), frenzyCalmed { n, bounty },
//         frenzyOver { n } (time ran out). Glow from the bounty comes in as addGlow(S, v, 'bounty').
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp } from './math.js';
import { range, pick, rand } from './rng.js';
import { pickWant } from './patrons.js';

const K = world => world.content.balance.frenzy;
const alive = s => s.state !== 'content' && s.state !== 'leave';
const SIDE = a => (Math.abs(a) < Math.PI / 4 ? 'ahead' : Math.abs(a) > Math.PI * 3 / 4 ? 'behind' : a > 0 ? 'left' : 'right');

// a kind for a frenzy spirit: by balance.frenzy.kinds weight, among those the route lets in by now (patrons' sim.from)
function frenzyKind(S, world) {
  const F = K(world), RT = world.route, prog = clamp((S.beetle.z - RT.start.z) / (RT.town.z - RT.start.z), 0, 1);
  const ok = Object.entries(F.kinds).filter(([id]) => id === 'spirit' || (world.patrons[id] && prog >= (world.patrons[id].sim?.from || 0)));
  let r = rand(S) * ok.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of ok) if ((r -= w) < 0) return id;
  return 'spirit';
}

export function stepFrenzy(S, world, dt, ev, api) {
  const F = K(world), X = S.frenzy, B = S.beetle; if (!F?.on || !X) return;
  const A = X.active;
  if (A) {
    A.t += dt;
    const pack = S.spirits.filter(s => s.frenzy === A.n);
    for (const s of pack) if (s.boost && (s.state !== 'feral' || Math.hypot(s.x - B.x, s.z - B.z) < F.near)) s.boost = 0;   // arrived (or calmed on the way)
    if (!pack.some(alive)) {
      api.addGlow(S, F.bounty, 'bounty'); ev.push({ type: 'frenzyCalmed', n: A.n, bounty: F.bounty }); X.active = null;
    } else if (A.t > F.maxTime) {
      for (const s of pack) { s.frenzy = 0; s.boost = 0; }
      ev.push({ type: 'frenzyOver', n: A.n }); X.active = null;
    }
    return;
  }
  if (S.glade?.in || S.lobby) return;   // the night waits in the glade (sim/glade.js), and never comes to the practice lobby
  const W = S.waves, nearTown = B.z > world.route.town.z - world.content.balance.crowds.notWithin;
  X.t = Math.max(0, X.t - dt);
  if (X.t > 0 || nearTown || W?.warn || W?.active || S.bosses?.list?.length) return;
  // a pack, out of nowhere: a little way off on any side, inside the route
  const half = world.route.halfWidth, a = rand(S) * Math.PI * 2, d = range(S, ...F.dist);
  const cx = clamp(B.x + Math.sin(a) * d, -half + 4, half - 4), cz = clamp(B.z + Math.cos(a) * d, 4, world.route.length - 4);
  const n = ++X.n, count = F.size[0] + pick(S, F.size[1] - F.size[0] + 1) + Math.floor((W?.n || 0) * F.grow);
  for (let i = 0; i < count; i++) {
    const kind = frenzyKind(S, world);
    const s = api.spawn(S, world, cx + range(S, -2.5, 2.5), cz + range(S, -2.5, 2.5), { crowd: 'frenzy', kind, need: range(S, ...F.need), want: pickWant(S, world, kind) });
    s.state = 'feral'; s.frenzy = n; s.hunt = 1; s.boost = F.speed;
  }
  X.active = { n, t: 0 }; X.t = range(S, ...F.every);
  const rel = Math.atan2(Math.sin(Math.atan2(cx - B.x, cz - B.z) - B.h), Math.cos(Math.atan2(cx - B.x, cz - B.z) - B.h));
  ev.push({ type: 'frenzy', n, count, side: SIDE(rel), x: +cx.toFixed(1), z: +cz.toFixed(1) });
}

export const feature = {
  id: 'frenzy', version: 1, order: 16,   // after the glade (9) and the waves (15)
  live: true,
  init: world => ({ t: K(world) ? (K(world).first[0] + K(world).first[1]) / 2 : 0, n: 0, active: null }),
  step: stepFrenzy,
};
