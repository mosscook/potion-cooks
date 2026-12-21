// Where the patrons in line stand (Moss 2026-12-20, the brewing batch: "put patrons at slightly different spots so aiming
// the potion is different each time", "make more clear which patron is up", "make the patrons follow the cafe in a
// snaking line if they're waiting while it's moving"). Pure: sim.js stepSpirits asks this for each waiting patron's
// spot; numbers in balance.bar.line (content/bar.js).
//
//   moving     the cafe walking: the line snakes after it. The first patron keeps to a spot just behind the window, and
//              each one after follows the one ahead of it at `snake.gap`, so the line bends along the way the cafe went
//   at the Bar the cafe still, with a Bar: the patron who is up (its order is on, or it's first in line) steps up to the
//              bar at its own spot along it (from its id: every patron a different throw); the next one waits just
//              behind it, a step to the side, and everyone else stands back in rows. Only the patron who is up stands
//              at the bar, so only it can take the bottle (sim/bar.js atTheBar): a short or long slide just stops
//              (Moss 2026-12-20: a patron waiting beside it at the bar took bottles meant for the one up: "not for them")
//   otherwise  null: the old fan in front of the window (no Bar)
import { hasBar, barOrder, barHash } from './bar.js';

const LINE = world => world.content.balance.bar?.line;
const fwdOf = B => ({ x: Math.sin(B.h), z: Math.cos(B.h) }), rightOf = B => ({ x: -Math.cos(B.h), z: Math.sin(B.h) });
// a beetle-local spot (out to the window side, along toward the bow) in the world
const place = (B, out, along) => { const r = rightOf(B), f = fwdOf(B); return [B.x + r.x * out + f.x * along, B.z + r.z * out + f.z * along]; };

// the cafe is walking fast enough for the line to snake after it
export const lineMoving = (S, world) => Math.abs(S.beetle.speed || 0) > (LINE(world)?.snake.moving ?? 0.5);
// how far out from the cafe's middle a patron stands (the bar's patrons are nearer than `near`)
export function outFrom(S, s) { const B = S.beetle, r = rightOf(B); return (s.x - B.x) * r.x + (s.z - B.z) * r.z; }
// the spot along the bar a patron steps up to: its own, from its id
export function barSpotOf(world, s) { const [lo, hi] = LINE(world).spots; return lo + (hi - lo) * barHash(s.id, s.seed | 0, 7); }
// the patron who is up at the Bar: its order is on, or it is first in line (still waiting, not up on the shell)
export function upNext(S, world, q = null) {
  const line = (q || S.spirits.filter(s => s.state === 'wait' || s.state === 'impatient').sort((a, b) => a.since - b.since)).filter(s => s.state === 'wait');
  const o = barOrder(S), on = o?.sid != null ? line.find(s => s.id === o.sid) : null;
  return on || line[0] || null;
}

// every waiting patron's spot this tick: Map(id -> [x, z]), or null to keep the old fan. q: the line (sim.js queue)
export function lineSpots(S, world, q) {
  const L = LINE(world), B = S.beetle; if (!L) return null;
  const wait = q.filter(s => s.state === 'wait'), out = new Map();
  if (lineMoving(S, world)) {   // snake after the cafe
    let px = null, pz = null;
    wait.forEach((s, j) => {
      if (!j) { const p = place(B, L.out, L.snake.lead); out.set(s.id, p); }
      else {
        const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz), gap = L.snake.gap;
        out.set(s.id, d > gap ? [px + dx / d * gap, pz + dz / d * gap] : [s.x, s.z]);
      }
      px = s.x; pz = s.z;
    });
    return out;
  }
  if (!hasBar(world)) return null;
  const up = upNext(S, world, q); if (!up) return out;
  const u = barSpotOf(world, up), [, hi] = L.spots;
  out.set(up.id, place(B, L.out, u));
  const rest = wait.filter(s => s !== up), deck = rest.shift();
  if (deck) out.set(deck.id, place(B, L.deck.out, u + L.deck.along <= hi + 1 ? u + L.deck.along : u - L.deck.along));
  rest.forEach((s, j) => {   // rows behind, out of the bottle's way, each patron a little off its slot
    const row = Math.floor(j / L.row.length), k = j % L.row.length, jit = (barHash(s.id, s.seed | 0, 9) - 0.5) * L.jitter;
    out.set(s.id, place(B, L.back + row * L.rowGap, L.row[k] + (row % 2) * 0.8 + jit));
  });
  return out;
}
