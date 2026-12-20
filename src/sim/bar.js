// The Bar (Moss, 2026-12-20; numbers in content/bar.js BAR): the Counter and the Brew nook in one station at the
// window. You brew to order in front of the line instead of filling a rack for someone else to hand out:
//
//   Take an order   Tap a patron in line ('barTake'): its drink goes on to brew in the cauldron with that drink's
//                   mini game (the core's brew games, sim/brew.js; the bottle is that patron's, not the rack's). It
//                   watches you make it, so it waits longer.
//   Read it         Every patron has a mood and a way it likes its drink, which it never says. It shows them (the
//                   tells: game/features/bar.js): sleepy, jittery, gloomy or peckish, and chilly (wants it hot) or
//                   toasty (wants it iced). Dress the drink to suit: a garnish from the pantry whose trait fixes the
//                   mood ('barGarnish'), served hot or iced ('barPrep').
//   Slide it        Flick the finished bottle down the bar ('barSlide', a speed along the bar). It slows as it goes
//                   and whoever it stops in front of takes it. Short of everyone, it waits on the bar for another
//                   flick; past the end it falls off and smashes.
//   Stars           Served to the patron who ordered it: a star each for a well-brewed drink, the right garnish and the
//                   right serve. Every star tips more; three delight it (growth, a pebble, and it stays on a stool).
//                   Anyone else who wanted that drink takes it plain; anyone else spills it.
//
// The plain drinks stay: the rack is batch brewed (a person at the Bar with nobody's order on, or the Brewor in its
// kettle), and the Launcher, the Waiter and the Servor hand those out. They fill a patron's want but never read it:
// a plain drink tips the old way, so the Bar is where the big tips are and the rest of the cafe keeps the line short.
//
// Where the moods come from (the forage link): a patron's mood is picked from the plants that grow round where it
// first wanted a drink (BAR.local), so the locals crave what grows near them, and a regular's from its usual topping.
// How it likes it comes from the ground it stood on: chilly by the creek, toasty on the sand.
//
//   Bosses       A boss can't come to the bar. Its rumour's ticket shows at the Bar ('barTake' with its bid): brew its
//                drink, garnish it with the topping it wants, and the flick sends it to the launcher as a special
//                (S.bar.specials, the launcher's load BAR.specialAmmo) for the Launcher to throw (sim/bosses.js).
//
//   S.bar        { specials: [{ i, ing, bid, q }] (waiting in the launcher), order: null | { sid (or boss: bid, top), i (drink), by (player id), q (brew hits, -1 while brewing), g (garnish
//                  ingredient index, -1 none), hot (true hot | false iced | null not picked), at (where the bottle
//                  rests along the bar), sl: null | { from, v, t, T } (sliding) }, n (served to order this run) }
//   spirit.mood  the mood's id (BAR.moods), spirit.temp: 'hot' | 'iced' (how it wants it)
//
// Commands (at the Bar): barTake { sid }, barGarnish { k }, barPrep { hot }, barSlide { v }. Batch brewing for the
// rack is the core's 'drink' at the Bar while no order is on (sim.js drinkAction).
// Events: barOrder { sid, i, pid }, barBrewed { sid, q, pid }, barDress { g, hot, pid }, barSlide { v, from, d, pid },
//         barStop { at, pid } (stopped in front of nobody), barSmash { at, pid }, barWrong { sid, pid }, barDelight { sid },
//         and the core's served (how 'bar', with stars, g, hot, plain).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { newBrew } from './brew.js';
import { handsOf } from './levels.js';
import { addGrowth, addPebbles } from './growth.js';
import { bossWants } from './bosses.js';
import { kitOrder } from './boss-kit.js';

const BAR = world => world.content.balance.bar;
const inLine = s => s.state === 'wait' || s.state === 'impatient';
const wants = s => s.state === 'crave' || inLine(s);
export const hasBar = world => !!BAR(world) && world.content.stations.some(s => s.id === 'bar');
export const barOrder = S => S.bar?.order || null;

// a number in [0, 1) from a spirit's id and seed and a salt: the same on every machine, and it leaves the game's
// random sequence alone (picking moods must not shift every seeded test)
function hash01(a, b, salt) {
  let h = (a * 374761393 + b * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// the mood index for a trait, or -1 (a fancy trait fits every mood but picks none)
export const moodOfTrait = (world, trait) => BAR(world).moods.findIndex(m => m.traits.includes(trait));
// pick a patron's mood and how it wants its drink, from where it stands now (see the top)
export function readPatron(S, world, s) {
  const P = BAR(world), ING = world.content.ingredients, R = P.local;
  let mood = -1;
  const reg = s.reg >= 0 ? world.content.balance.regulars?.cast?.[s.reg] : null;
  if (reg?.topping) { const g = ING.find(x => x.id === reg.topping); if (g) mood = moodOfTrait(world, g.trait); }
  if (mood < 0) {
    const near = (world.plants || []).filter(p => Math.abs(p.x - s.x) < R && Math.abs(p.z - s.z) < R && Math.hypot(p.x - s.x, p.z - s.z) < R && moodOfTrait(world, ING[p.g].trait) >= 0);
    if (near.length) mood = moodOfTrait(world, ING[near[Math.floor(hash01(s.id, s.seed, 1) * near.length)].g].trait);
  }
  if (mood < 0) mood = Math.floor(hash01(s.id, s.seed, 2) * P.moods.length);
  const creek = world.creekBand ? world.creekBand(s.z) : 0, sand = world.sandW ? world.sandW(s.x, s.z) : 0;
  const temp = creek > P.temp.creek ? 'hot' : sand > P.temp.sand ? 'iced' : hash01(s.id, s.seed, 3) < 0.5 ? 'hot' : 'iced';
  s.mood = P.moods[mood].id; s.temp = temp;
}
// does garnish g (ingredient index, -1 none) suit a patron in mood m?
export function garnishFits(world, mood, g) {
  if (!(g >= 0)) return false;
  const P = BAR(world), tr = world.content.ingredients[g]?.trait;
  return P.fancy.includes(tr) || !!P.moods.find(m => m.id === mood)?.traits.includes(tr);
}
// the stars a bottle earns from the patron who ordered it: well brewed, the right garnish, the right serve
export function starsFor(world, s, o) {
  const P = BAR(world);
  return { brewed: o.q >= P.quality, garnish: garnishFits(world, s.mood, o.g), serve: o.hot != null && o.hot === (s.temp === 'hot') };
}
// how far along the bar a spirit stands (from the window's middle, + toward the bow)
export function alongBar(S, s) { const B = S.beetle; return (s.x - B.x) * Math.sin(B.h) + (s.z - B.z) * Math.cos(B.h); }
// where a slide that set off at `from` with speed v stops, and how long it takes
export function slideStop(world, from, v) { const F = BAR(world).slide.friction; return { at: from + v * Math.abs(v) / (2 * F), T: Math.abs(v) / F }; }
// where a sliding bottle is t seconds after setting off
export function slideAt(world, sl, t) { const F = BAR(world).slide.friction, u = Math.min(t, sl.T), s = Math.sign(sl.v); return sl.from + sl.v * u - s * F * u * u / 2; }

// a boss that wants a special brewed at the Bar now: { bid, kind, i (drink), ing (its topping) } or null
export function bossOrder(S, world, bid) {
  if (typeof bid === 'string' && bid[0] === 'K') return kitOrder(S, world, bid);   // a boss on the boss kit (sim/boss-kit.js)
  const b = (S.bosses?.list || []).find(o => o.id === bid); if (!b || b.st === 'leave') return null;
  if (b.kind === 'thornback' ? b.head?.ok : b.kind !== 'matriarch') return null;
  const w = bossWants(world, b.kind), i = world.content.drinks.findIndex(d => d.id === w.want), ing = world.content.ingredients.findIndex(g => g.id === w.top);
  return i >= 0 && ing >= 0 ? { bid, kind: b.kind, i, ing } : null;
}
function takeBoss(S, world, p, bid, ev, api) {
  const X = S.bar, C = S.cafe, P = BAR(world), Bw = world.content.balance.brew, t = bossOrder(S, world, bid);
  if (!t) return;
  if ((X.specials?.length || 0) >= P.specials) { ev.push({ type: 'barSpecialsFull', pid: p.id }); return; }
  if (C.glow < P.cost + Bw.minGlowAfter) { ev.push({ type: 'lowGlow', pid: p.id }); return; }
  api.addGlow(S, -P.cost, 'brew');
  C.brew = newBrew(S, t.i, p.id, Bw, handsOf(S, world, p.id)); C.brew.order = bid;
  X.order = { sid: null, boss: bid, top: t.ing, i: t.i, by: p.id, q: -1, g: -1, hot: null, at: P.slide.start, sl: null };
  ev.push({ type: 'barOrder', boss: bid, i: t.i, pid: p.id });
}
function take(S, world, p, c, ev, api) {
  const X = S.bar, C = S.cafe, P = BAR(world), Bw = world.content.balance.brew;
  if (p.mode !== 'bar' || X.order || C.brew) return;
  if (typeof c.bid === 'string') { takeBoss(S, world, p, c.bid, ev, api); return; }
  const sid = c.sid, s = api.queue(S).find(q => q.id === sid); if (!s) { ev.push({ type: 'nobodyWants', pid: p.id }); return; }
  if (C.glow < P.cost + Bw.minGlowAfter) { ev.push({ type: 'lowGlow', pid: p.id }); return; }
  api.addGlow(S, -P.cost, 'brew');
  if (!s.mood) readPatron(S, world, s);
  C.brew = newBrew(S, s.want, p.id, Bw, handsOf(S, world, p.id)); C.brew.order = sid;
  X.order = { sid, i: s.want, by: p.id, q: -1, g: -1, hot: null, at: P.slide.start, sl: null };
  if (s.state === 'impatient') s.state = 'wait';   // it climbs down off the shell to watch
  s.patience = Math.max(s.patience, 0) + P.patience;
  ev.push({ type: 'barOrder', sid, i: s.want, pid: p.id });
}
function dress(S, world, p, c, ev) {
  const o = barOrder(S); if (p.mode !== 'bar' || !o || o.sl) return;
  if ('k' in c) { const k = Number.isInteger(c.k) ? c.k : -1; if (k >= 0 && !(S.cafe.pantry?.[k] > 0)) return; o.g = k === o.g ? -1 : k; }
  if ('hot' in c) o.hot = c.hot === null ? null : !!c.hot;
  ev.push({ type: 'barDress', g: o.g, hot: o.hot, pid: p.id });
}
function slide(S, world, p, v, ev) {
  const o = barOrder(S), P = BAR(world).slide; if (p.mode !== 'bar' || !o || o.q < 0 || o.sl || !Number.isFinite(v) || !v) return;
  if (o.boss) { special(S, world, o, ev); return; }
  v = Math.max(-P.max, Math.min(P.max, v));
  const end = slideStop(world, o.at, v);
  o.sl = { from: o.at, v, t: 0, T: end.T };
  ev.push({ type: 'barSlide', v, from: o.at, d: end.at - o.at, pid: p.id });
}
// a boss's special, garnished with its topping, goes to the launcher (any flick sends it); without the topping it can't
function special(S, world, o, ev) {
  const X = S.bar;
  if (o.g !== o.top || !(S.cafe.pantry?.[o.g] > 0)) { ev.push({ type: 'barNeeds', ing: o.top, pid: o.by }); return; }
  S.cafe.pantry[o.g]--;
  (X.specials ??= []).push({ i: o.i, ing: o.top, bid: o.boss, q: o.q });
  X.order = null; ev.push({ type: 'barSpecial', i: o.i, ing: o.top, bid: o.boss, pid: o.by });
}
// the bottle stopped at `at` along the bar: whoever stands in front of it takes it (see the top)
function arrive(S, world, o, at, ev, api) {
  const P = BAR(world), X = S.bar, ING = world.content.ingredients;
  o.sl = null; o.at = at;
  const ordered = S.spirits.find(s => s.id === o.sid && inLine(s)) || null;
  if (Math.abs(at) > P.slide.half) {   // off the end
    if (ordered) ordered.patience -= P.wrongPatience;
    X.order = null; ev.push({ type: 'barSmash', at, pid: o.by }); return;
  }
  let s = null, best = P.slide.reach;
  for (const q of api.queue(S)) { const d = Math.abs(alongBar(S, q) - at); if (d <= best) { best = d; s = q; } }
  if (!s) { ev.push({ type: 'barStop', at, pid: o.by }); return; }   // waits on the bar for another flick
  X.order = null;
  if (s === ordered) {
    const st = starsFor(world, s, o), stars = (st.brewed ? 1 : 0) + (st.garnish ? 1 : 0) + (st.serve ? 1 : 0);
    if (o.g >= 0 && S.cafe.pantry?.[o.g] > 0) S.cafe.pantry[o.g]--;
    X.n++;
    api.serve(S, world, s, P.tip.base + stars * P.tip.star, 'bar', o.by, ev, { stars, ...st, g: o.g, hot: o.hot, mood: s.mood, temp: s.temp, ing: o.g >= 0 ? ING[o.g].id : null });
    if (stars === 3) { addGrowth(S, world, P.delight.growth, 'bar', ev); addPebbles(S, P.delight.pebbles, 'bar', ev); ev.push({ type: 'barDelight', sid: s.id }); }
    return;
  }
  if (ordered) ordered.patience -= P.wrongPatience;
  if (s.want === o.i) { api.serve(S, world, s, P.tip.base, 'bar', o.by, ev, { stars: 0, plain: true }); return; }
  s.patience -= P.wrongPatience; ev.push({ type: 'barWrong', sid: s.id, pid: o.by });
}

export function stepBar(S, world, dt, ev, api) {
  const X = S.bar; if (!X) return;
  // every patron that wants a drink gets its mood and serve the first time it does (where it is then)
  for (const s of S.spirits) if (!s.mood && !s.decor && wants(s)) readPatron(S, world, s);
  const o = X.order; if (!o) return;
  const p = S.players[o.by];
  if (!p || p.mode !== 'bar') { X.order = null; if (S.cafe.brew?.order === o.sid) S.cafe.brew = null; ev.push({ type: 'barDropped', pid: o.by }); return; }   // walked off: the order is lost
  if (o.sl) { o.sl.t += dt; if (o.sl.t >= o.sl.T) arrive(S, world, o, slideAt(world, o.sl, o.sl.T), ev, api); }
}
// the core's brewDone hook: a brew made to order is the patron's bottle, not the rack's
function brewDone(S, world, b, ev) {
  const o = barOrder(S); if (b.order == null || !o || (o.boss ?? o.sid) !== b.order) return false;
  o.q = b.hits; ev.push({ type: 'barBrewed', sid: o.sid, q: b.hits, i: b.type, pid: b.by });
  return true;
}

export const feature = {
  id: 'bar', version: 1, order: 72, live: true,   // after the brew games (70) and asks (71), before orders (75) and linger (77)
  init: world => hasBar(world) ? { order: null, n: 0, specials: [] } : null,
  step: (S, world, dt, ev, api) => stepBar(S, world, dt, ev, api),
  commands: {
    barTake: { doc: 'sid: at the Bar, take that patron\'s order: its drink goes on to brew, for it; or bid: brew that boss\'s special for the launcher (sim/bar.js)', run: (S, world, p, c, ev, api) => take(S, world, p, c, ev, api) },
    barGarnish: { doc: 'k: at the Bar, garnish the order with pantry ingredient k (-1 or the same again: none)', run: (S, world, p, c, ev) => dress(S, world, p, { k: c.k }, ev) },
    barPrep: { doc: 'hot: at the Bar, serve the order hot (true) or iced (false)', run: (S, world, p, c, ev) => dress(S, world, p, { hot: c.hot }, ev) },
    barSlide: { doc: 'v: at the Bar, flick the finished bottle down the bar at v units a second (+ toward the bow)', run: (S, world, p, c, ev) => slide(S, world, p, +c.v, ev) },
  },
  brewDone,
};
