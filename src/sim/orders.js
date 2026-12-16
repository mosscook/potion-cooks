// Serving at the Counter (Moss, 2026-12-16: make serving "better and more significant"; numbers in content/serve.js
// ORDERS). The Counter used to be a row of drink buttons that did what the Servor golem does. Now:
//
//   Order tickets   The Counter worker taps a patron in line to take its order ('order'). Its ticket clips onto the
//                   rail by the cauldron, where the Brewer (who can't see the line) reads what's coming. A patron who
//                   has been heard waits longer, and a ticketed patron tips more.
//   Special orders  Some tickets ask for a drink topped with an ingredient (each kind likes its own; regulars always
//                   want theirs). Served by a person while the pantry has it, the topping goes on: a much bigger tip,
//                   Growth and a pebble. The Beast has to forage it, so the counter has to say what it needs. The Old
//                   Hollow's ticket lists all five of its drinks at once.
//   Handing over    A drink can be handed to a chosen patron ('drink' with sid: the client drags a bottle onto it),
//                   which tips a little more than the buttons. Each kind takes it its own way: a Hopper caught mid-hop
//                   tips extra, a shy Pillbug that has curled up in line won't take anything until it uncurls, and the
//                   wrong drink handed over costs that patron patience.
//   Streak          Right drinks served at the window by the family in a row light the cafe up and add to each tip; a
//                   patron going impatient or drifting off, a wrong hand-off, or a long quiet ends it.
//   Bell, taster    The bell ('bell', with a cooldown) calms the whole line: more patience, and the ones sipping on the
//                   shell climb back down into line. A taster sip ('taster', once per patron, a little Glow) gives one
//                   patron its patience back.
//
//   S.orders   { rail: [ticket], streak: { n, t }, bellT }
//   ticket     { sid, kind, list: [drink indices, one per serving], got (served so far), top: ingredient index | -1,
//                topped: the topping went on, reg: regular's cast index | -1, usual: a regular's usual }
//
// Commands (at the Counter): order { sid }, taster { sid }, bell.
// Events: ordered { sid, pid, list, top, reg, usual }, railFull, tasted { sid }, bell { n }, topped { sid, ing, by },
//         caught { sid, by } (a Hopper mid-hop), streak { n }, streakLost { n }; served events carry aimed (handed
//         over) and bonus (the extra tip from all of this).
// The core calls in through the canServe and serveBonus hooks (sim.js serveAtCounter).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { rand, pick } from './rng.js';
import { pickWant, patienceOf } from './patrons.js';
import { addGrowth, addPebbles } from './growth.js';

const O = world => world.content.balance.orders;
const inLine = s => s.state === 'wait' || s.state === 'impatient';
export const ticketOf = (S, sid) => S.orders?.rail.find(t => t.sid === sid) || null;
const ingIndex = (world, id) => (world.content.ingredients || []).findIndex(g => g.id === id);
const drinkIndex = (world, id) => world.content.drinks.findIndex(d => d.id === id);
// the regular's cast entry for a spirit, if it is one (sim/regulars.js)
export const castOf = (world, s) => (s?.reg >= 0 ? world.content.balance.regulars?.cast[s.reg] : null) || null;
// a Hopper in line is in the air part of its hop
export function airborne(world, s) {
  const K = world.patrons.hopper?.sim; return !!K && s.kind === 'hopper' && (s.hop ?? 0) >= K.crouch;
}

export function newOrders() { return { rail: [], streak: { n: 0, t: 0 }, bellT: 0 }; }

// the Counter worker takes patron sid's order: a ticket on the rail, and the patron calms down a little
export function takeOrder(S, world, p, sid, ev) {
  const X = S.orders, P = O(world); if (!X || p.mode !== 'counter') return false;
  const s = S.spirits.find(o => o.id === sid); if (!s || !inLine(s) || ticketOf(S, sid)) return false;
  if (X.rail.length >= P.rail) { ev.push({ type: 'railFull', pid: p.id }); return false; }
  const cast = castOf(world, s), n = Math.max(1, s.left ?? 1), list = [s.want];
  for (let k = 1; k < n; k++) list.push(cast ? s.want : pickWant(S, world, s.kind));   // the Hollow's whole order, up front
  let top = -1;
  if (cast) top = ingIndex(world, cast.topping);
  else if (rand(S) < (P.special.chance[s.kind] ?? 0)) { const opts = P.special.toppings[s.kind] || []; if (opts.length) top = ingIndex(world, opts[pick(S, opts.length)]); }
  const usual = !!cast && (S.prog?.regs?.[cast.name] | 0) > 0;
  X.rail.push({ sid, kind: s.kind, list, got: 0, top, topped: false, reg: cast ? s.reg : -1, usual });
  if (s.state === 'impatient') { s.state = 'wait'; s.patience = P.patience; }   // heard at last: it climbs back down into line
  else s.patience += P.patience;
  ev.push({ type: 'ordered', sid, pid: p.id, list, top, reg: cast ? s.reg : -1, usual });
  return true;
}
// a taster sip: once per patron, a little Glow, its patience back to full
export function taster(S, world, p, sid, ev, api) {
  const P = O(world); if (p.mode !== 'counter') return false;
  const s = S.spirits.find(o => o.id === sid); if (!s || !inLine(s) || s.tasted) return false;
  if (S.cafe.glow < P.taster.glow + 1) { ev.push({ type: 'lowGlow', pid: p.id }); return false; }
  api.addGlow(S, -P.taster.glow, 'taster'); s.tasted = 1;
  if (s.state === 'impatient') s.state = 'wait';
  s.patience = Math.max(s.patience, patienceOf(world, s));
  ev.push({ type: 'tasted', sid, pid: p.id });
  return true;
}
// the bell: everyone in line waits a while longer; the ones sipping on the shell climb back down
export function ringBell(S, world, p, ev, api) {
  const X = S.orders, P = O(world); if (!X || p.mode !== 'counter' || X.bellT > 0) return false;
  X.bellT = P.bell.cooldown; let n = 0;
  for (const s of api.queue(S)) { n++; if (s.state === 'impatient') { s.state = 'wait'; s.patience = P.bell.patience; } else s.patience += P.bell.patience; }
  ev.push({ type: 'bell', n, pid: p.id });
  return true;
}

// canServe hook: will this patron take a drink at the window right now? (a shy Pillbug curled up in line won't)
export const canServe = (S, world, s) => !(s.kind === 'pillbug' && s.curl > 0 && s.state === 'wait');
// serveBonus hook: the extra tip for a drink served at the window (called once per serve, before the served event)
export function serveBonus(S, world, s, { by, aimed, tip }, ev) {
  const X = S.orders, P = O(world); if (!X) return 0;
  const person = by !== 'serv', t = ticketOf(S, s.id);
  let b = 0;
  if (t) b += P.ticket;
  if (aimed) {
    b += P.handed;
    if (airborne(world, s)) { b += P.catch; ev.push({ type: 'caught', sid: s.id, by, pid: by }); }
  }
  if (t && t.top >= 0 && !t.topped && person && S.cafe.pantry?.[t.top] > 0) {   // the special: topped from the pantry
    S.cafe.pantry[t.top]--; t.topped = true; b += Math.round(tip * (P.special.tip - 1));
    addGrowth(S, world, P.special.growth, 'special', ev); addPebbles(S, P.special.pebbles, 'special', ev);
    ev.push({ type: 'topped', sid: s.id, ing: t.top, by });
  }
  if (person) {
    const st = X.streak; st.n = st.n > 0 && st.t <= P.streak.window ? st.n + 1 : 1; st.t = 0;
    b += Math.min(st.n - 1, P.streak.max) * P.streak.tipPer;
    if (st.n === 3 || st.n === 5 || st.n % 8 === 0) ev.push({ type: 'streak', n: st.n });
  }
  return b;
}
function breakStreak(X, ev) { if (X.streak.n >= 3) ev.push({ type: 'streakLost', n: X.streak.n }); X.streak.n = 0; X.streak.t = 0; }

export function stepOrders(S, world, dt, ev) {
  const X = S.orders, P = O(world); if (!X) return;
  X.bellT = Math.max(0, X.bellT - dt);
  const n = ev.length;
  for (let i = 0; i < n; i++) {
    const e = ev[i];
    if (e.type === 'served') {   // a ticket moves on to its next drink, or comes off the rail
      const t = ticketOf(S, e.sid); if (!t) continue;
      t.got++;
      const s = S.spirits.find(o => o.id === e.sid);
      if (s && e.left > 0 && t.got < t.list.length) s.want = t.list[t.got];
    } else if (e.type === 'impatient' || e.type === 'driftedOff') breakStreak(X, ev);
    else if (e.type === 'notTheirs' && e.hand) { const s = S.spirits.find(o => o.id === e.sid); if (s) s.patience = Math.max(0.5, s.patience - P.wrongPatience); breakStreak(X, ev); }
  }
  if (X.streak.n > 0 && (X.streak.t += dt) > P.streak.window) breakStreak(X, ev);
  // tickets come off the rail when their patron leaves the line (served full, gone feral, drifted off)
  X.rail = X.rail.filter(t => { const s = S.spirits.find(o => o.id === t.sid); return !!s && inLine(s) && t.got < t.list.length; });
  // the kinds in line: a Hopper keeps hopping on the spot; a shy Pillbug curls up now and then
  const H = world.patrons.hopper?.sim, sh = P.shy;
  for (const s of S.spirits) {
    if (s.state !== 'wait') continue;
    if (s.kind === 'hopper' && H) s.hop = ((s.hop ?? 0) + dt) % (H.crouch + H.air);
    else if (s.kind === 'pillbug' && !(s.curl > 0) && rand(S) < sh.chance * dt) s.curl = sh.curl;
  }
}

export const feature = {
  id: 'orders', version: 1, order: 75, live: true,   // after the serving steps (commands, Servor 40, drinks landing 50, Waiter 60, brew 70)
  init: () => newOrders(),
  step: (S, world, dt, ev) => stepOrders(S, world, dt, ev),
  commands: {
    order: { doc: 'sid: at the Counter, take that patron\'s order (a ticket on the rail by the cauldron; sim/orders.js)', run: (S, world, p, c, ev) => takeOrder(S, world, p, c.sid, ev) },
    taster: { doc: 'sid: at the Counter, give that patron a taster sip (once each; a little Glow; patience back)', run: (S, world, p, c, ev, api) => taster(S, world, p, c.sid, ev, api) },
    bell: { doc: 'at the Counter, ring the bell: the whole line waits longer (cooldown)', run: (S, world, p, c, ev, api) => ringBell(S, world, p, ev, api) },
  },
  canServe, serveBonus,
};
