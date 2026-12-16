// Swarm waves (Moss, 2026-12-16): each map runs a succession of numbered waves that get slowly harder, so a family
// has to keep investing in its towers to keep up. They take rush hour's place (balance.waves.on); small groups still
// turn up in between. Numbers in balance.waves.
//
//   calm -> warning (a side: ahead, left, right or behind the cafe as it faces then) -> the wave gathers on that side
//   over a few seconds, already craving -> cleared (every one of them content or gone): a bounty, plus a savings bonus
//   for the Glow you kept -> calm again. A wave nobody clears in time just passes, without a bounty.
//
// Wave n spends a budget of b0 x growth^(n-1) on spirits, each kind at its cost; later waves also unlock tougher kinds
// and arrive hungrier. Every Glow change between two clears is tallied by what it was for (S.ledger, see sim.js
// addGlow) and goes out with the clear, so the game can show where the Glow went.
//
// State (JSON-safe): S.waves = { n, t, warn: { n, side, a } | null, active: { n, t, a, queue, made } | null }
//   n = waves started, t = seconds until the next one starts, a = the side as a world angle.
// hooks (the api from sim.js, see sim/features.js): spawn(S, world, x, z, o) -> spirit, addGlow(S, v, why), opened(S, world, ev) (the Navigator).
import { clamp } from './math.js';
import { range, pick } from './rng.js';
import { pickKind, PLAIN } from './patrons.js';

const SIDE_ANGLE = { ahead: 0, left: Math.PI / 2, right: -Math.PI / 2, behind: Math.PI };
export const wavesOn = world => !!world.content.balance.waves?.on;
export function newWaves(world) { const W = world.content.balance.waves; return { n: 0, t: W ? W.first : 0, warn: null, active: null }; }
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
  const A = X.active;
  if (A) {
    A.t += dt;
    while (A.made < A.queue.length && A.made < A.queue.length * A.t / W.over) {   // they gather over `over` seconds
      const c = waveCentre(S, world, A.a), kind = A.queue[A.made++], drop = (A.n - 1) * W.needDrop;
      const need = Math.max(W.needMin, range(S, W.need[0] - drop, W.need[1] - drop));
      const s = hooks.spawn(S, world, c.x + range(S, -W.spread, W.spread), c.z + range(S, -W.spread, W.spread), { crowd: 'wave', kind, need });
      s.wave = A.n;
    }
    const left = A.made < A.queue.length || S.spirits.some(s => s.wave === A.n && alive(s));
    if (!left) {   // cleared: the bounty, a savings bonus on what you kept, and the tally since the last clear
      const bounty = W.bounty + W.perWave * A.n, savings = Math.min(W.interestMax, Math.floor(S.cafe.glow * W.interest));
      hooks.addGlow(S, bounty, 'bounty'); hooks.addGlow(S, savings, 'savings');
      const ledger = Object.fromEntries(Object.entries(S.ledger || {}).map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v));
      ev.push({ type: 'waveCleared', n: A.n, bounty, savings, ledger, last: A.n >= W.count });
      S.ledger = {}; X.active = null; X.t = Math.max(W.breather, range(S, ...W.every) - A.t);
    } else if (A.t > W.maxTime) {
      ev.push({ type: 'wavePassed', n: A.n });
      for (const s of S.spirits) if (s.wave === A.n) s.wave = 0;   // they stay, as ordinary craving spirits
      X.active = null; X.t = Math.max(W.breather, range(S, ...W.every) - A.t);
    }
    return;
  }
  if (X.n >= W.count) return;   // this map's waves are done
  X.t -= dt;
  const nearTown = B.z > world.route.town.z - world.content.balance.crowds.notWithin;
  if (!X.warn && X.t <= W.warn) {
    if (nearTown) { X.t = W.warn + 1; return; }   // never right before town: wait
    const side = W.sides[pick(S, W.sides.length)], a = B.h + SIDE_ANGLE[side];
    X.warn = { n: X.n + 1, side, a: +a.toFixed(3) };
    const c = waveCentre(S, world, a);
    ev.push({ type: 'waveWarn', n: X.n + 1, side, x: +c.x.toFixed(1), z: +c.z.toFixed(1), in: W.warn });
  }
  if (X.warn && X.t <= 0) {
    const n = ++X.n, queue = waveQueue(S, world, n);
    X.active = { n, t: 0, a: X.warn.a, queue, made: 0 }; X.warn = null;
    ev.push({ type: 'wave', n, count: queue.length, of: W.count });
    hooks.opened?.(S, world, ev);
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (rush hour stays off while waves are on: wavesOn in sim.js's crowds step)
export const feature = {
  id: 'waves', version: 1, order: 15, live: true,
  init: world => newWaves(world),
  step: (S, world, dt, ev, api) => stepWaves(S, world, dt, ev, api),
};
