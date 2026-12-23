// Swarm waves (Moss, 2026-12-16): each map runs a succession of numbered waves that get slowly harder, so a family
// has to keep investing in its towers to keep up. They take rush hour's place (balance.waves.on); small groups still
// turn up in between. Numbers in balance.waves.
//
//   calm -> warning (a side: ahead, left, right or behind the cafe as it faces then) -> the wave pours out of its nest
//   over a few seconds, already craving, and heads for the cafe -> cleared (every one of them content or gone): a
//   bounty, plus a savings bonus for the Glow you kept -> calm again. A wave nobody clears in time just passes, without
//   a bounty.
//
// Waves wait for the run to set off (Moss, 2026-12-17: "waves don't start until cafe leaves safe zone"): the clock
// starts the first time the cafe walks out of the Lantern Glade, and stands still whenever the cafe is back in it.
//
// Swarm nests (Moss, 2026-12-17: be able to scout, anticipate and avoid a wave until ready, without filling the map
// with idle spirits). Each map has a few nests along the route (nestsOf: placed from the route, the same on every
// machine, so they are not in the state). Nobody lives in a nest until its wave hatches, so they cost nothing. The
// next wave always comes from one nest, the nearest one not yet behind the cafe; the client shows it stirring and its
// pods (one per spirit, in the colour of the drink it will want: the preview below). Then:
//   - the clock runs out near the nest: the warning, then the wave hatches there and goes straight for the cafe;
//   - the cafe is far from it (over nests.reach): the nest holds the wave (ripe) until the cafe comes near, or for
//     nests.hold seconds at most, so a family can keep away until its towers are ready, but not for ever;
//   - the cafe walks right up to it (nests.poke): it wakes early, the warning starts at once. Avatars never wake a
//     nest (Moss, 2026-12-18): scouting one up close is safe; only the cafe decides when the wave comes.
// Each nest hatches once. A map with more waves than nests falls back to gathering a wave near the cafe.
//
// Wave n spends a budget of b0 x growth^(n-1) on spirits, each kind at its cost; later waves also unlock tougher kinds
// and arrive hungrier. Every Glow change between two clears is tallied by what it was for (S.ledger, see sim.js
// addGlow) and goes out with the clear, so the game can show where the Glow went.
//
// State (JSON-safe): S.waves = { n, t, warn: { n, side, a, x, z, nest } | null, active: { n, t, a, queue, wants, made,
//   nest } | null, armed, next, ripe, spent: [wave n per nest, 0 = not yet], preview: { n, queue, wants } | null }
//   n = waves started, t = seconds until the next one starts, a = the side as a world angle, armed = the cafe has left
//   the glade, next = the nest the next wave comes from (-1: none), ripe = seconds a due wave has been held.
// Events: waveWarn { n, side, x, z, in, nest }, wave { n, count, of, nest }, waveCleared, wavePassed,
//   nestRipe { n, nest } (a due wave held in its nest), nestPoked { n, nest } (the cafe woke it early).
// hooks (the api from sim.js, see sim/features.js): spawn(S, world, x, z, o) -> spirit, addGlow(S, v, why), opened(S, world, ev) (the Navigator).
import { clamp } from './math.js';
import { range, pick, makeRandom } from './rng.js';
import { pickKind, pickWant, PLAIN } from './patrons.js';
import { patchAt } from './brambles.js';

const SIDE_ANGLE = { ahead: 0, left: Math.PI / 2, right: -Math.PI / 2, behind: Math.PI };
export const wavesOn = world => !!world.content.balance.waves?.on;
export function newWaves(world) {
  const W = world.content.balance.waves;
  return { n: 0, t: W ? W.first : 0, warn: null, active: null, armed: false, next: -1, ripe: 0, spent: nestsOf(world).map(() => 0), preview: null };
}

// ---------------------------------------------------------------- the nests (static: from the route, never in the state)
const NESTS = new WeakMap();
const pathX = (path, z) => {
  for (let i = 0; i < path.length - 1; i++) { const [x0, z0] = path[i], [x1, z1] = path[i + 1]; if (z <= z1) return x0 + (x1 - x0) * clamp((z - z0) / (z1 - z0 || 1), 0, 1); }
  return path[path.length - 1][0];
};
// [{ i, x, z, r }] in order up the route: alternating sides of the Navigator's path, clear of rocks, high places,
// bramble mazes, the creek, the glade and the town
export function nestsOf(world) {
  if (NESTS.has(world)) return NESTS.get(world);
  const W = world.content.balance.waves, N = W?.nests, R = world.route, out = [];
  if (N && W.on) {
    const rnd = makeRandom((R.worldSeed || 1) * 7919 + 17), Rr = (a, b) => a + (b - a) * rnd(), half = R.halfWidth;
    const last = R.town.z - (world.content.balance.crowds?.notWithin ?? 45), G = R.glade;
    const clear = (x, z) => Math.abs(x) < half - N.r - 3
      && !(world.colliders || []).some(o => Math.hypot(o.x - x, o.z - z) < o.r + N.r + 1.5)
      && !patchAt(world, x, z, N.r + 3)
      && Math.abs(z - R.creek.z) > R.creek.half + N.r + 5
      && !(G && Math.hypot(x - G.x, z - G.z) < G.r + N.r + 20)
      && (!world.pathDist || world.pathDist(x, z) > N.r + 5);
    let z = N.from, sd = rnd() < 0.5 ? -1 : 1;
    for (let i = 0; i < N.count && z < last; i++, z += Rr(...N.gap), sd = -sd) {
      let spot = null;
      for (let k = 0; k < 40 && !spot; k++) {
        const s = k % 2 ? -sd : sd, zz = z + (k >> 1) * (k % 4 < 2 ? 1.5 : -1.5), x = pathX(R.path, zz) + s * Rr(...N.side);
        if (zz < last && clear(x, zz)) spot = { x: +x.toFixed(2), z: +zz.toFixed(2) };
      }
      if (spot) out.push({ i: out.length, x: spot.x, z: spot.z, r: N.r });
    }
  }
  NESTS.set(world, out); return out;
}
// the nest the next wave comes from: the nearest one not yet hatched and not behind the cafe, or -1
export function nextNest(S, world) {
  const W = world.content.balance.waves, X = S.waves, B = S.beetle; let best = -1, bd = Infinity;
  for (const o of nestsOf(world)) {
    if (X.spent?.[o.i] || o.z < B.z - W.nests.behind) continue;
    const d = Math.hypot(o.x - B.x, o.z - B.z); if (d < bd) { bd = d; best = o.i; }
  }
  return best;
}
// what wave n will bring, picked ahead of time so its nest can show it: kinds and the drink each will want
function previewOf(S, world, n) {
  const queue = waveQueue(S, world, n);
  return { n, queue, wants: queue.map(k => pickWant(S, world, k)) };
}
const sideOf = (B, x, z) => {
  const rel = Math.atan2(Math.sin(Math.atan2(x - B.x, z - B.z) - B.h), Math.cos(Math.atan2(x - B.x, z - B.z) - B.h));
  return Math.abs(rel) < Math.PI / 4 ? 'ahead' : Math.abs(rel) > Math.PI * 3 / 4 ? 'behind' : rel > 0 ? 'left' : 'right';
};
// the spirits wave n brings: a budget spent on kinds (cheapest first if the budget runs short), as kind ids
export function waveBudget(world, n) { const W = world.content.balance.waves; return W.b0 * W.growth ** (n - 1); }
export function waveQueue(S, world, n) {
  const W = world.content.balance.waves, prog = clamp(W.count > 1 ? (n - 1) / (W.count - 1) : 1, 0, 1) * W.unlock;
  const out = []; let b = waveBudget(world, n);
  while (b > 0.5 && out.length < 48) {
    let k = pickKind(S, world, prog), c = W.cost[k] ?? 1;
    if (c > b + 0.5) { k = PLAIN; c = W.cost[PLAIN] ?? 1; }
    out.push(k); b -= c;
  }
  return seatCheck(S, world, out, prog);
}
// the seat that serves a kind best (content/patrons.js seat; the plain patron's is the Bar)
export const kindSeat = (world, k) => (world.patrons[k] || (k === PLAIN ? world.content.plainPatron : null))?.seat ?? null;
// every wave gives several seats a target (the unified design: "waves check they give at least two best seats a
// target", balance.waves.seatCheck): if fewer than n of the wave seats (launcher, ground, air) are some kind's best seat,
// one spirit at a time makes way for a kind whose best seat is missing (the cheapest, unlocked by now if any is, else
// the soonest to unlock; never one the cafe can't serve, so no Strider for a larva without a launcher). The one making
// way is the last whose best seat isn't a wave seat (a plain spirit, a Drifter), else the last of a seat that has
// more than one; a dearer kind in sends a cheap spirit or two home, so the wave keeps to its budget. Pure and the same
// on every machine: it rolls nothing.
export function seatCheck(S, world, out, prog) {
  const W = world.content.balance.waves, C = W.seatCheck; if (!C) return out;
  const locked = S.cafe?.stats?.locked || [], seat = k => kindSeat(world, k), cost = p => W.cost[p.id] ?? 1, from = p => p.sim.from || 0;
  const kinds = world.content.patrons.filter(p => p.sim?.weight > 0 && !locked.includes(p.sim.needs) && C.seats.includes(p.seat));
  const can = C.seats.filter(se => kinds.some(p => p.seat === se)), need = Math.min(C.n, can.length);
  const best = se => kinds.filter(p => p.seat === se).sort((a, b) => (from(a) > prog) - (from(b) > prog) || from(a) - from(b) || cost(a) - cost(b))[0];
  const lastIndex = f => { for (let j = out.length - 1; j >= 0; j--) if (f(out[j])) return j; return -1; };
  for (let tries = 0; tries < need; tries++) {
    const have = new Set(out.map(seat).filter(se => C.seats.includes(se)));
    if (have.size >= need) break;
    const miss = can.filter(se => !have.has(se)), se = miss.find(x => from(best(x)) <= prog) ?? miss[0], k = best(se).id;
    let j = lastIndex(x => !C.seats.includes(seat(x)));
    if (j < 0) j = lastIndex(x => out.filter(y => seat(y) === seat(x)).length > 1);
    let over = (W.cost[k] ?? 1) - (j < 0 ? 0 : W.cost[out[j]] ?? 1);
    if (j < 0) out.push(k); else out[j] = k;
    // a dearer kind in: the wave's budget still holds, so spirits that aren't a wave seat's job make up for it
    for (let d = lastIndex(x => x !== k && !C.seats.includes(seat(x))); over > 0.5 && d >= 0 && out.length > 2; d = lastIndex(x => x !== k && !C.seats.includes(seat(x)))) {
      over -= W.cost[out[d]] ?? 1; out.splice(d, 1);
    }
  }
  return out;
}
// where wave spirits gather: `dist` out from the cafe on the wave's side, kept inside the route
function waveCentre(S, world, a) {
  const W = world.content.balance.waves, B = S.beetle, half = world.route.halfWidth;
  return { x: clamp(B.x + Math.sin(a) * W.dist, -half + 4, half - 4), z: clamp(B.z + Math.cos(a) * W.dist, 4, world.route.length - 4) };
}
const alive = s => s.state !== 'content' && s.state !== 'leave';

export function stepWaves(S, world, dt, ev, hooks) {
  const W = world.content.balance.waves, X = S.waves, B = S.beetle;
  if (!W?.on || !X) return;
  const nests = nestsOf(world), N = W.nests;
  const A = X.active;
  if (A) {
    A.t += dt;
    const nest = A.nest >= 0 ? nests[A.nest] : null;
    while (A.made < A.queue.length && A.made < A.queue.length * A.t / W.over) {   // they pour out over `over` seconds
      const c = nest || waveCentre(S, world, A.a), i = A.made++, kind = A.queue[i], drop = (A.n - 1) * W.needDrop;
      const need = Math.max(W.needMin, range(S, W.need[0] - drop, W.need[1] - drop)), sp = nest ? nest.r : W.spread;
      const s = hooks.spawn(S, world, c.x + range(S, -sp, sp), c.z + range(S, -sp, sp), { crowd: 'wave', kind, need, want: A.wants?.[i] });
      s.wave = A.n; if (nest) s.hunt = 1;   // out of a nest: straight for the cafe, however far
    }
    const left = A.made < A.queue.length || S.spirits.some(s => s.wave === A.n && alive(s) && !s.net);   // (whoever the Bird's net holds is dealt with)
    if (!left) {   // cleared: the bounty, a savings bonus on what you kept, and the tally since the last clear
      const bounty = W.bounty + W.perWave * A.n, savings = Math.min(W.interestMax, Math.floor(S.cafe.glow * W.interest));
      hooks.addGlow(S, bounty, 'bounty'); hooks.addGlow(S, savings, 'savings');
      const ledger = Object.fromEntries(Object.entries(S.ledger || {}).map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v));
      ev.push({ type: 'waveCleared', n: A.n, bounty, savings, ledger, last: A.n >= W.count });
      S.ledger = {}; X.active = null; X.t = Math.max(W.breather, range(S, ...W.every) - A.t);
    } else if (A.t > W.maxTime) {
      ev.push({ type: 'wavePassed', n: A.n });
      for (const s of S.spirits) if (s.wave === A.n) { s.wave = 0; s.hunt = 0; }   // they stay, as ordinary craving spirits
      X.active = null; X.t = Math.max(W.breather, range(S, ...W.every) - A.t);
    }
    return;
  }
  if (X.n >= W.count) { X.next = -1; X.preview = null; return; }   // this map's waves are done
  // the clock waits for the run to set off, and while the cafe is back in the glade
  if (S.glade?.in || S.lobby) return;   // (the practice lobby, sim/lobby.js, never gets a wave)
  X.armed = true;
  // the nest the next wave will come from (fixed once the warning is out), and what it will bring
  if (!X.warn) X.next = nests.length ? nextNest(S, world) : -1;
  if (X.preview?.n !== X.n + 1) X.preview = previewOf(S, world, X.n + 1);
  const nest = X.next >= 0 ? nests[X.next] : null, dN = nest ? Math.hypot(nest.x - B.x, nest.z - B.z) : 0;
  X.t -= dt;
  // walking the cafe right up to the nest wakes it early (an avatar never does)
  if (nest && !X.warn && X.t > W.warn && dN < nest.r + N.poke) { X.t = W.warn; ev.push({ type: 'nestPoked', n: X.n + 1, nest: nest.i }); }
  const nearTown = B.z > world.route.town.z - world.content.balance.crowds.notWithin;
  if (!X.warn && X.t <= W.warn) {
    if (nearTown) { X.t = W.warn + 1; return; }   // never right before town: wait
    if (nest && dN > N.reach && X.ripe < N.hold) {   // due, but the cafe is far from the nest: it holds the wave
      if (!X.ripe) ev.push({ type: 'nestRipe', n: X.n + 1, nest: nest.i });
      X.ripe += dt; X.t = W.warn; return;
    }
    let side, a, c;
    if (nest) { c = nest; side = sideOf(B, nest.x, nest.z); a = Math.atan2(nest.x - B.x, nest.z - B.z); }
    else { side = W.sides[pick(S, W.sides.length)]; a = B.h + SIDE_ANGLE[side]; c = waveCentre(S, world, a); }
    X.warn = { n: X.n + 1, side, a: +a.toFixed(3), x: +c.x.toFixed(1), z: +c.z.toFixed(1), nest: nest ? nest.i : -1 };
    ev.push({ type: 'waveWarn', n: X.n + 1, side, x: X.warn.x, z: X.warn.z, in: W.warn, nest: X.warn.nest });
  }
  if (X.warn && X.t <= 0) {
    const n = ++X.n, P = X.preview?.n === n ? X.preview : previewOf(S, world, n), at = X.warn.nest;
    X.active = { n, t: 0, a: X.warn.a, queue: P.queue, wants: P.wants, made: 0, nest: at };
    if (at >= 0) X.spent[at] = n;
    X.warn = null; X.ripe = 0; X.preview = null;
    ev.push({ type: 'wave', n, count: P.queue.length, of: W.count, nest: at });
    hooks.opened?.(S, world, ev);
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (rush hour stays off while waves are on: wavesOn in sim.js's crowds step)
export const feature = {
  id: 'waves', version: 2, order: 15, live: true,
  init: world => newWaves(world),
  step: (S, world, dt, ev, api) => stepWaves(S, world, dt, ev, api),
  commands: {
    devWave: { doc: 'a tester brings the next wave now: its warning starts at once, a nest holding it lets it go (sim/waves.js)', frozen: true, run: devWave },
  },
};
// devWave (the ?dev panel, game/dev.js): the next wave's clock jumps to its warning, and a nest holding it lets it go.
// The glade and the last stretch before town still hold it, as they always do.
export function devWave(S, world, p, c, ev) {
  const W = world.content.balance.waves, X = S.waves; if (!W?.on || !X) return;
  const what = X.active ? 'a wave is on already' : X.n >= W.count ? "this map's waves are done" : X.warn ? 'the wave is on its way'
    : S.glade?.in ? 'wave waits for the cafe to leave the glade' : 'wave coming';
  if (!X.active && !X.warn && X.n < W.count) { X.t = Math.min(X.t, W.warn); X.ripe = W.nests?.hold ?? X.ripe; }
  ev.push({ type: 'devDone', what, pid: p.id });
}
