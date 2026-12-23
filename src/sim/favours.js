// Patrons that link (the unified design's PR 2; Moss 2026-12-20: "patron favours, new kinds OK"). Each patron kind
// (content/patrons.js, the plain spirit's in PLAIN_PATRON) has a home garnish, a best seat, a fussiness and a favour;
// numbers in content/favours.js (balance.favours). This file plays the seat and favour parts (the home garnish is the
// Bar's: sim/bar.js readPatron):
//
//   The seat     Every serve comes from a seat (seatOf): the Bar, the launcher (a person or the launcher bot), the
//                ground (the Beast or the Waiter, their pounce, bombs, arrows and hits) or the air (the Bird, its towers,
//                the Kite). The window's rack hand-outs (the Servor) are no kind's best seat. A Duskwing rider lulled to
//                the ground by the Bird's sleepy brew counts as served from the air, whoever hands it the drink: the
//                lull was the air seat's part.
//   Tips         A fussy kind (Strider, Pillbug knight) tips `fussy` times as much from every seat; a kind served from
//                its best seat away from the Bar tips seatTip times as much (at the Bar its stars are the bonus).
//                Through the core's tipScale hook, so every serve in the game goes through it.
//   Delight      A patron is delighted by a three-star bottle at the Bar (the Bar's barDelight), by being served full
//                from its best seat away from the Bar, or, a regular, by its favourite garnish at the Bar. Delighted, it
//                does its favour for the family, once (a favour that finds nothing to do, say no trap near the cafe,
//                waits for its next delight: a kind with several servings can try again).
//   Favours      stay   the plain spirit stays on its stool longer (sim/linger.js seated it this tick)
//                fog    a Drifter lights the fog round the cafe on the Map
//                fetch  a Hopper fetches a ripe plant of its home garnish to the pantry (the plant regrows as if picked)
//                sweep  an Inchling clears the nearest set boobytrap near the cafe (its bounty too)
//                guard  a Pillbug knight keeps watch: the next feral that comes close is rolled at, stunned and calmed
//                pods   a Strider shows the next swarm nest on the Map, pods and all
//                dust   a Duskwing rider drops Starmoth dust in the pantry (pebbles when it is full)
//
//   S.favours    { n (favours done this run), guards: [seconds each Pillbug's watch has left] }
//   s.favoured   1 once a patron has done its favour
//
// Events: favour { sid, kind, id, why: 'stars' | 'seat' | 'favourite', reg?, x, z, ...what it did (r, ing, plant,
//         trap, nest, pebbles) }, favourGuard { sid (the feral), x, z }.
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { PLAIN } from './patrons.js';
import { reveal } from './map.js';
import { nextNest, nestsOf, wavesOn } from './waves.js';
import { trapsOf, trapLive, trapCenter, clearTrap } from './traps.js';
import { ripe, pantryCount, newPantry } from './forage.js';
import { addPebbles } from './growth.js';

const F = world => world.content.balance.favours;
const WINDOW = new Set(['quick', 'counter', 'servor']);
const r2 = v => +v.toFixed(2);

// a patron's links (home, comes, seat, favour, fussy, brood), or null (a boss has none)
export function linksOf(world, s) {
  const kind = s?.kind ?? PLAIN;
  if (kind === PLAIN) return world.content.plainPatron || null;
  const P = world.patrons[kind]; return P?.seat ? P : null;
}
// the seat a serve came from: 'bar' | 'launch' | 'ground' | 'air' | 'window' (the Servor's rack hand-outs), or null
export function seatOf(S, world, how, by) {
  if (how === 'bar') return 'bar';
  if (WINDOW.has(how)) return 'window';
  if (by === 'lob') return 'launch';
  if (by === 'tower') return 'air';
  const p = S.players?.[by]; if (!p) return null;
  if (p.mode === 'launch') return 'launch';
  if (p.mode === 'kite') return 'air';
  if (p.mode === 'exit' && p.av) return p.av.kind === 'overseer' ? 'air' : 'ground';
  return null;
}
// the seat that gets the credit for serving s: a Duskwing lulled down by sleepy brew is the air seat's (see the top)
export function seatFor(S, world, s, how, by) {
  const L = linksOf(world, s);
  if (L?.seat === 'air' && s.sleep > 0 && how !== 'bar') return 'air';
  return seatOf(S, world, how, by);
}
// x a serve's tip: fussy kinds, and the best seat away from the Bar
export function tipScale(S, world, s, how, by) {
  const L = linksOf(world, s), X = F(world); if (!L || !X) return 1;
  const seat = seatFor(S, world, s, how, by);
  return (L.fussy || 1) * (seat === L.seat ? X.seatTip?.[seat] ?? 1 : 1);
}

// ---------------------------------------------------------------- the favours
const room = (S, world) => (S.cafe.stats?.pantry ?? world.content.balance.forage?.pantry ?? 0) - pantryCount(S);
const ingIndex = (world, id) => (world.content.ingredients || []).findIndex(g => g.id === id);
const DO = {
  stay(S, world, s, A) {   // linger seated it this tick (a three-star bottle at the Bar): longer on the stool
    if (s.seat === undefined || !(s.lt > 0)) return null;
    s.lt = r2(s.lt + (world.content.balance.linger?.time ?? 0) * ((A.times ?? 1) - 1));
    return { seat: s.seat };
  },
  fog(S, world, s, A) {
    if (!S.map) return null;
    const B = S.beetle; reveal(S, world, B.x, B.z, A.r);
    return { r: A.r, at: [r2(B.x), r2(B.z)] };
  },
  fetch(S, world, s, A) {
    const g = ingIndex(world, linksOf(world, s)?.home); if (g < 0 || !S.forage || room(S, world) < 1) return null;
    const B = S.beetle; let best = -1, bd = A.r;
    world.plants.forEach((p, k) => { if (p.g !== g) return; const d = Math.hypot(p.x - B.x, p.z - B.z); if (d <= bd && ripe(S, world, k)) { bd = d; best = k; } });
    if (best < 0) return null;
    const pl = world.plants[best];
    S.forage.plants[best] = world.content.ingredients[g].regrow;
    S.cafe.pantry ??= newPantry(world); S.cafe.pantry[g] = (S.cafe.pantry[g] || 0) + 1;
    return { ing: g, plant: best, at: [r2(pl.x), r2(pl.z)] };
  },
  sweep(S, world, s, A, ev, api) {
    const B = S.beetle; let best = -1, bd = A.r;
    trapsOf(world).forEach((t, k) => { if (!trapLive(S, k)) return; const c = trapCenter(world, k), d = Math.hypot(c.x - B.x, c.z - B.z); if (d <= bd) { bd = d; best = k; } });
    if (best < 0 || !clearTrap(S, world, best, { id: 'favour' }, ev, api)) return null;
    const c = trapCenter(world, best); return { trap: best, at: [r2(c.x), r2(c.z)] };
  },
  guard(S, world, s, A) {
    const X = S.favours; if (X.guards.length >= A.max) return null;
    X.guards.push(A.time); return { guards: X.guards.length };
  },
  pods(S, world, s, A) {
    if (!S.map || !wavesOn(world) || !S.waves) return null;
    const k = nextNest(S, world), o = nestsOf(world).find(n => n.i === k); if (!o) return null;
    reveal(S, world, o.x, o.z, o.r + A.r);
    return { nest: k, at: [o.x, o.z] };
  },
  dust(S, world, s, A, ev) {
    const g = ingIndex(world, 'starmoth');
    if (g >= 0 && room(S, world) >= A.n) { S.cafe.pantry ??= newPantry(world); S.cafe.pantry[g] = (S.cafe.pantry[g] || 0) + A.n; return { ing: g, n: A.n }; }
    addPebbles(S, A.pebbles, 'favour', ev); return { pebbles: A.pebbles };
  },
};
// patron s was delighted (why): its favour, if it hasn't done one yet and finds something to do
export function doFavour(S, world, s, why, ev, api) {
  const L = linksOf(world, s), X = F(world); if (!L?.favour || !X || s.favoured || !S.favours) return false;
  const A = X.list[L.favour], run = DO[L.favour]; if (!A || !run) return false;
  const out = run(S, world, s, A, ev, api); if (!out) return false;
  s.favoured = 1; S.favours.n++;
  ev.push({ type: 'favour', sid: s.id, kind: s.kind ?? PLAIN, id: L.favour, why, ...(s.reg >= 0 && { reg: s.reg }), x: r2(s.x), z: r2(s.z), ...out });
  return true;
}
// a regular's favourite garnish (its cast topping), as an ingredient index, or -1
function favouriteOf(world, s) {
  if (!(s.reg >= 0)) return -1;
  const c = world.content.balance.regulars?.cast?.[s.reg]; return c?.topping ? ingIndex(world, c.topping) : -1;
}

export function stepFavours(S, world, dt, ev, api) {
  const X = S.favours, P = F(world); if (!X || !P) return;
  const n = ev.length, find = sid => S.spirits.find(o => o.id === sid);
  for (let i = 0; i < n; i++) {
    const e = ev[i];
    if (e.type === 'barDelight') { const s = find(e.sid); if (s) doFavour(S, world, s, 'stars', ev, api); continue; }
    if (e.type !== 'served') continue;
    const s = find(e.sid); if (!s || s.favoured) continue;
    if (e.how === 'bar') {   // a regular's favourite garnish delights it, stars or not (a plain hand-over carries no garnish)
      if (P.favourite && !e.plain && e.g >= 0 && e.g === favouriteOf(world, s)) doFavour(S, world, s, 'favourite', ev, api);
      continue;
    }
    const L = linksOf(world, s);
    if (L && L.seat !== 'bar' && !(e.left > 0) && seatFor(S, world, s, e.how, e.by) === L.seat) doFavour(S, world, s, 'seat', ev, api);
  }
  // the Pillbug knights' watch: the next feral that comes close is rolled at
  if (!X.guards.length) return;
  X.guards = X.guards.map(t => r2(t - dt)).filter(t => t > 0);
  const G = P.list.guard, B = S.beetle, SP = world.content.balance.spirits;
  for (const s of S.spirits) {
    if (!X.guards.length) break;
    if (s.state !== 'feral' || s.decor || s.stun > 0 || Math.hypot(s.x - B.x, s.z - B.z) > G.r) continue;
    X.guards.shift();
    s.stun = G.stun; s.need = Math.min(100, (s.need || 0) + G.calm);
    ev.push({ type: 'favourGuard', sid: s.id, x: r2(s.x), z: r2(s.z) });
    if (s.need >= SP.feralCalmAt) { s.state = 'crave'; s.cling = 0; ev.push({ type: 'calmed', sid: s.id, by: 'guard' }); }
  }
}

export const feature = {
  id: 'favours', version: 1, order: 78, live: true,   // after the Bar (72), orders (75), regulars (76) and linger (77): seats this tick's delights
  init: world => F(world) ? { n: 0, guards: [] } : null,
  step: stepFavours,
  tipScale,
};
