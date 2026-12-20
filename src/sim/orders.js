// Serving at the window (Moss, 2026-12-16: make serving "better and more significant"; numbers in content/serve.js
// ORDERS). The patron kinds' ways of taking a drink at the window, and handing a drink to a chosen patron:
//
//   Handing over    A drink can be handed to a chosen patron ('drink' with sid), which tips a little more than the
//                   first-in-line serve. Each kind takes it its own way: a Hopper caught mid-hop tips extra, a shy
//                   Pillbug that has curled up in line won't take anything until it uncurls, and the wrong drink
//                   handed over costs that patron patience.
//
// The Counter's order tickets (the rail), its special requests with a topping, the bell and the taster sip retired with
// the unified design (Moss, 2026-12-20): the Bar takes every order and reads every patron (sim/bar.js), and the streak
// moved there too. The Counter station itself stays hidden in the sim (content/stations.js), and the Servor still hands
// rack drinks out of the window through it.
//
// Commands: none of its own (the core's 'drink' with sid hands a drink over).
// Events: caught { sid, by } (a Hopper mid-hop); served events carry aimed (handed over) and bonus (the extra tip).
// The core calls in through the canServe and serveBonus hooks (sim.js serveAtCounter).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { rand } from './rng.js';

const O = world => world.content.balance.orders;
// the regular's cast entry for a spirit, if it is one (sim/regulars.js)
export const castOf = (world, s) => (s?.reg >= 0 ? world.content.balance.regulars?.cast[s.reg] : null) || null;
// a Hopper in line is in the air part of its hop
export function airborne(world, s) {
  const K = world.patrons.hopper?.sim; return !!K && s.kind === 'hopper' && (s.hop ?? 0) >= K.crouch;
}

// canServe hook: will this patron take a drink at the window right now? (a shy Pillbug curled up in line won't)
export const canServe = (S, world, s) => !(s.kind === 'pillbug' && s.curl > 0 && s.state === 'wait');
// serveBonus hook: the extra tip for a drink handed over at the window (called once per serve, before the served event)
export function serveBonus(S, world, s, { by, aimed }, ev) {
  const P = O(world); if (!aimed) return 0;
  let b = P.handed;
  if (airborne(world, s)) { b += P.catch; ev.push({ type: 'caught', sid: s.id, by, pid: by }); }
  return b;
}

export function stepOrders(S, world, dt, ev) {
  const P = O(world), n = ev.length;
  for (let i = 0; i < n; i++) {   // the wrong drink handed over: that patron waits less
    const e = ev[i];
    if (e.type === 'notTheirs' && e.hand) { const s = S.spirits.find(o => o.id === e.sid); if (s) s.patience = Math.max(0.5, s.patience - P.wrongPatience); }
  }
  // the kinds in line: a Hopper keeps hopping on the spot; a shy Pillbug curls up now and then
  const H = world.patrons.hopper?.sim, sh = P.shy;
  for (const s of S.spirits) {
    if (s.state !== 'wait') continue;
    if (s.kind === 'hopper' && H) s.hop = ((s.hop ?? 0) + dt) % (H.crouch + H.air);
    else if (s.kind === 'pillbug' && !(s.curl > 0) && rand(S) < sh.chance * dt) s.curl = sh.curl;
  }
}

export const feature = {
  id: 'orders', version: 2, order: 75, live: true,   // after the serving steps (commands, Servor 40, drinks landing 50, Waiter 60, brew 70)
  init: () => ({}),
  step: (S, world, dt, ev) => stepOrders(S, world, dt, ev),
  canServe, serveBonus,
};
