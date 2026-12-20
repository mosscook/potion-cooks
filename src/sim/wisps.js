// Will-o'-wisps over the Mistfen (Moss 2026-12-20: "some other simple new elements"): little lost lights drifting low
// over the fen (route.wisps { count, seed }, content/route-fen.js). Walk the Beast or the Waiter into one to catch it:
// it is Glow for the cafe, and the wisp drifts back a while later. The Wisp jar from Dewmere (fx wispGlow,
// content/dewmere.js) makes each one worth more. Numbers: balance.wisps (content/wisps.js). Roads without wisps don't
// notice this feature.
//
//   S.wisps   [seconds until wisp k drifts back (0: it is there)], one per wisp; null on a road without them
//
// Event: wisp { k, pid, x, y, z, glow } (caught). The Glow comes in as addGlow(S, v, 'wisp').
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';
import { townFx } from './town.js';

const K = world => world.content.balance.wisps;
const PLACED = new WeakMap();
// where the wisps hang about, made once per world: [{ x, z, y (over the ground), ph }]
export function wispsOf(world) {
  let out = PLACED.get(world); if (out) return out;
  out = []; PLACED.set(world, out);
  const W = world.route.wisps, C = K(world); if (!W?.count || !C) return out;
  const rnd = makeRandom((world.route.worldSeed | 0) * 7919 + (W.seed | 0) * 131 + (world.route.back ? 17 : 0)), R = (a, b) => a + (b - a) * rnd();
  const z0 = world.route.start.z + C.clear, z1 = world.route.town.z - C.clear, half = world.route.halfWidth - 8, fix = v => +v.toFixed(2);
  for (let n = 0; n < W.count; n++) {
    const lo = z0 + (z1 - z0) * n / W.count, hi = z0 + (z1 - z0) * (n + 1) / W.count;
    let x = 0, z = 0;
    for (let t = 0; t < 12; t++) {   // not inside a rock
      x = R(-half, half); z = R(lo, hi);
      if (!world.colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.5)) break;
    }
    out.push({ x: fix(x), z: fix(z), y: fix(R(C.y[0], C.y[1])), ph: fix(R(0, Math.PI * 2)) });
  }
  return out;
}
// where wisp `it` is at run time `time`: a slow wandering loop round its spot, bobbing
export function wispPos(world, it, time, out = {}) {
  const D = K(world)?.drift ?? 2, t = time * 0.5 + it.ph * 5;
  out.x = it.x + Math.sin(t * 0.37) * D; out.z = it.z + Math.sin(t * 0.23) * Math.cos(t * 0.29) * D;
  out.y = world.hgt(out.x, out.z) + it.y + Math.sin(t * 1.3) * 0.2;
  return out;
}

function stepWisps(S, world, dt) {
  const L = S.wisps; if (!L) return;
  for (let k = 0; k < L.length; k++) if (L[k] > 0) L[k] = Math.max(0, L[k] - dt);
}
// the Beast or the Waiter of player p catches any wisp it walks into
function catchWisps(S, world, p, ev, api) {
  const av = p.av, L = S.wisps; if (!L || p.mode !== 'exit' || !av || av.kind === 'overseer') return;
  const C = K(world), list = wispsOf(world), at = {};
  for (let k = 0; k < list.length; k++) {
    if (L[k] > 0) continue;
    const it = list[k]; if (Math.abs(it.z - av.z) > C.reach + C.drift + 1) continue;
    wispPos(world, it, S.time || 0, at);
    if (Math.hypot(at.x - av.x, at.z - av.z) > C.reach || av.y + C.up < at.y || av.y > at.y + 1) continue;
    L[k] = C.back;
    const g = S.cafe.glow; api.addGlow(S, C.glow + townFx(S, world, 'wispGlow'), 'wisp');
    ev.push({ type: 'wisp', k, pid: p.id, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2), glow: +(S.cafe.glow - g).toFixed(2) });
  }
}

export const feature = {
  id: 'wisps', version: 1, order: 55.2, live: true,
  init: world => (wispsOf(world).length ? wispsOf(world).map(() => 0) : null),
  step: (S, world, dt) => stepWisps(S, world, dt),
  avatarStepped: (S, world, p, ev, api) => catchWisps(S, world, p, ev, api),
};
