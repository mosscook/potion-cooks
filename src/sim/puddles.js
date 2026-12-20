// Puddles on the Mistfen road (Moss 2026-12-20: "some other simple new elements"). Shallow water on the way
// (route.puddles [x, z, r], content/route-fen.js): an avatar on foot wading through one slows down and splashes. The
// Wader boots from Dewmere (fx waders, content/dewmere.js) let it splash on through at full speed. Numbers:
// balance.puddles (content/puddles.js). Roads without puddles don't notice this feature.
//
//   S.puddles  { pid: seconds to the next splash } while someone wades; {} otherwise (null on a road without puddles)
//
// Event: wade { pid, x, z } (now and then while an avatar keeps moving through a puddle).
// Pure: plain data in, plain data out, no three.js or DOM.
import { townFx } from './town.js';
import { topSpeed } from './avatar.js';

const K = world => world.content.balance.puddles;
// the puddle (x, z) is in: [x, z, r], or null
export function puddleAt(world, x, z) {
  for (const p of world.route.puddles || []) if (Math.abs(p[1] - z) < p[2] && Math.hypot(p[0] - x, p[1] - z) < p[2]) return p;
  return null;
}
const wading = (world, av) => av.kind !== 'overseer' && av.ground && !av.climb && av.y <= world.hgt(av.x, av.z) + 0.08 && !!puddleAt(world, av.x, av.z);

// each avatar sub-step: in a puddle, no faster than its share of top speed (also run by a client predicting itself)
function slow(S, world, av) {
  if (!world.route.puddles || !wading(world, av)) return;
  if (townFx(S, world, 'waders') > 0) return;
  const cfg = world.content.avatars[av.kind]; if (!cfg?.maxSpeed) return;
  const cap = topSpeed(cfg) * K(world).slow, sp = Math.hypot(av.vx, av.vz);
  if (sp > cap) { const k = cap / sp; av.vx *= k; av.vz *= k; av.speed = Math.min(av.speed, cap); }
}
// after a player's avatar stepped: a splash now and then while it keeps moving through
function splash(S, world, p, ev) {
  const av = p.av; if (!S.puddles || !av || p.mode !== 'exit') return;
  if (!wading(world, av) || Math.hypot(av.vx, av.vz) < K(world).moving) { delete S.puddles[p.id]; return; }
  const t = (S.puddles[p.id] ?? 0) - 1 / 30;
  if (t > 0) { S.puddles[p.id] = t; return; }
  S.puddles[p.id] = K(world).splash;
  ev.push({ type: 'wade', pid: p.id, x: +av.x.toFixed(2), z: +av.z.toFixed(2) });
}

export const feature = {
  id: 'puddles', version: 1, order: 58.5, live: true,
  init: world => world.route.puddles?.length ? {} : null,
  avatarMoved: (S, world, av) => slow(S, world, av),
  avatarStepped: (S, world, p, ev) => splash(S, world, p, ev),
};
