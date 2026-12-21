// The Bar (Moss, 2026-12-20; numbers in content/bar.js BAR): the Counter and the Brew nook in one station at the
// window. You brew to order in front of the line instead of filling a rack for someone else to hand out. The unified
// design's PR 1 ("Simpler Bar", Moss's answers 2026-12-20) made each serve one decision:
//
//   The order     A patron's order starts when it steps up to the bar: with a person at the Bar, no order on and
//                 nothing in the cauldron, the patron at the front of the line steps up (BAR.next seconds after the
//                 last bottle went) and its drink goes on to brew with that drink's game (sim/brew.js; the bottle is
//                 that patron's, not the rack's). Its patience pauses while its drink brews. A tap on another patron
//                 ('barTake') before the first action of the game swaps the order to it, at no cost.
//   Read it       Every patron has a mood, and some have a temperature, which they never say. They show them (the
//                 tells: game/features/bar.js): sleepy, jittery, gloomy or peckish, and chilly (wants something warm)
//                 or toasty (wants something cool). One garnish answers both: its trait fixes the mood, its nature
//                 (warm or cool, content/ingredients.js) suits the temperature ('barGarnish').
//   Slide it      Flick the finished bottle down the bar ('barSlide', a speed along the bar). It slows as it goes
//                 and whoever it stops in front of takes it. Short of everyone, it waits on the bar for another
//                 flick; past the end it falls off and smashes.
//   Stars         Served to the patron who ordered it: a star each for a well-brewed drink, a garnish that fixes the
//                 mood, and a garnish whose nature suits the temperature (free when the patron has none). Every bottle
//                 tips (BAR.tip.base, more per star: there is no failed drink); three delight it (growth, a pebble,
//                 and it stays on a stool). Anyone else who wanted that drink takes it plain; anyone else spills it.
//   Streak        Bottles a person slides to the patron who ordered them, one after another, add to each tip
//                 (BAR.streak; it moved here from the Counter, which is retired).
//   Rounds        (the unified design's PR 4) A group shares one kind, one drink and one mood, so when one of it steps
//                 up with the rest of it in line, the order is a round: one brew, one garnish, a bottle for each of them
//                 (an Inchling takes a whole round for its segments), slid as a tray, the cauldron's worth at most
//                 (sim/rounds.js; BAR.round). Each bottle tips BAR.round.tip.
//   Waves         While a swarm wave is on, a drink tapped at the Bar pours a batch for the rack at once (barPour,
//                 BAR.rackPour; an order not yet begun steps back for it, as for a batch): the Bar keeps the launcher,
//                 the avatars and the Servor stocked, and the Servor hands rack drinks out at the window beside a
//                 person then, while the Bar goes on brewing to order for the patron who's up.
//
// The plain drinks stay: the rack is batch brewed (a person at the Bar with nobody's order on, or the Brewor in its
// kettle), and the Launcher, the Waiter and the Servor hand those out as rack drinks. They fill a patron's want but never
// read it: a rack drink tips less, so the Bar is where the big tips are and the rest of the cafe keeps the line short.
//
// The Brewor at the Bar (Moss 2026-12-20: it "should do everything, including brewing to order, so it can be used for
// testing and development, with some margin of error and failure built in"). With nobody at the Bar and the cafe open,
// the Brewor (when the cafe has it and it is on) takes the line's orders itself: it brews for BAR.brewor.brew seconds
// (each of the game's 3 actions can miss), picks the jar that fits best (now and then the wrong one), and slides the
// bottle (now and then a little off: it flicks again from where it stopped, or it reaches a neighbour). A person
// stepping up to the Bar takes over at once. Its bottles tip like anyone's but never build a streak or a delight's
// growth and pebbles. The Servor still hands rack drinks to the rest of the line.
//
// The shutters (prep on the road, sim/prep.js): the Bar serves only while the cafe is open. While it walks its shutters
// are shut: nobody steps up to the bar, no bottle slides, and a bottle brewed for someone but not yet slid goes on the
// rack instead (an order not yet begun is simply dropped, its Glow back), so the bench is free for prep. A person at the
// Bar keeps an open cafe open while someone is in line (barHolds), but never stops a walking one. A garnish can come
// from a prepared jar as well as the pantry shelf (sim/prep.js garnishLeft): prepared first.
//
// Where the moods come from (the forage link): a patron's mood is picked from the plants that grow round where it
// first wanted a drink (BAR.local), so the locals crave what grows near them, and a regular's from its usual topping.
// Where nothing grows near, it is its kind's home garnish's mood (content/patrons.js home: a Drifter is sleepy, a
// Hopper jittery), so foragers learn each kind's favourite; a plain spirit or a Strider far from plants is in any mood.
// Its temperature comes from the ground it stood on: chilly by the creek, toasty on the sand, no preference elsewhere.
//
//   Bosses       A boss can't come to the bar. Its rumour's ticket shows at the Bar ('barTake' with its bid): brew its
//                drink, garnish it with the garnish it wants, and the flick sends it to the launcher as a special
//                (S.bar.specials, the launcher's load BAR.specialAmmo) for the Launcher to throw (sim/bosses.js).
//
//   S.bar        { order: null | { sid (or boss: bid, top), i (drink), by (player id, or 'brew' for the Brewor),
//                  n (a round's bottles; none: 1), cost (Glow it cost, given back if it is dropped unbrewed),
//                  q (brew hits, -1 while brewing), g (garnish ingredient index, -1 none), pat (the patience it waits
//                  with while its drink brews), at (where the bottle rests along the bar),
//                  sl: null | { from, v, t, T } (sliding), bot: { t, T, hits } (the Brewor's brew, 'brew' only) },
//                  n (bottles served to order this run), specials: [{ i, ing, bid, q }] (waiting in the launcher),
//                  streak: { n, t }, next (seconds since the last order ended), bt (the Brewor's think timer), k (its
//                  dice: a count that, with the tick, picks its misses without touching the game's random numbers),
//                  pourT (seconds until the next rack pour in a wave) }
//   spirit.mood  the mood's id (BAR.moods), spirit.temp: 'warm' | 'cool' | null (the garnish nature it wants)
//
// Commands (at the Bar): barTake { sid } | { bid }, barGarnish { k }, barSlide { v }. Batch brewing for the rack is the
// core's 'drink' at the Bar while no order is on, or while yours hasn't started (it steps back: sim.js drinkAction).
// Events: barOrder { sid, i, pid, n (a round) }, barBrewed { sid, q, pid }, barDress { g, pid }, barSlide { v, from, d, pid },
//         barStop { at, pid } (stopped in front of nobody), barSmash { at, pid }, barWrong { sid, pid }, barDelight { sid },
//         barDropped { pid }, streak { n }, streakLost { n }, roundSpare { n, pid } (bottles of a round nobody was there
//         for), the core's brewed { pour: true } (a rack pour) and served (how 'bar', with stars, brewed, garnish, nature,
//         g, mood, temp, ing, plain; a round's bottles also round (bottles), k (which one: 0 first)).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { newBrew } from './brew.js';
import { handsOf } from './levels.js';
import { addGrowth, addPebbles } from './growth.js';
import { bossWants } from './bosses.js';
import { kitOrder } from './boss-kit.js';
import { linksOf } from './favours.js';
import { partyOf, bottlesOf, inParty, roundExtra } from './rounds.js';
import { garnishLeft, useGarnish, prepBusy } from './prep.js';

const BAR = world => world.content.balance.bar;
const BOT = 'brew';   // the Brewor's id as an order's `by`
const inLine = s => s.state === 'wait' || s.state === 'impatient';
const wants = s => s.state === 'crave' || inLine(s);
// bedded down (sim/rest.js): the bots doze (as sim/crew.js dozing, kept here so the two files don't import each other)
const dozing = (S, world) => !!S.rest?.on && S.rest.t >= (world.content.balance.rest?.settle ?? 0);
export const hasBar = world => !!BAR(world) && world.content.stations.some(s => s.id === 'bar');
export const barOrder = S => S.bar?.order || null;
const keyOf = o => o.boss ?? o.sid;
const people = S => Object.values(S.players).filter(p => p.mode === 'bar');
const waveOn = S => !!S.waves?.active;   // a swarm wave is on (sim/waves.js): the Bar pours rack refills
// in a wave the Servor hands rack drinks out at the window beside a person at the Bar, who pours them (sim.js stepBots)
export const barServorHelps = S => waveOn(S);

// a person at the Bar keeps the cafe still: only while it is open and someone is in line or a bottle is on the way to one
// (a walking cafe walks on, its shutters shut: sim/prep.js)
export const barHolds = (S, world) => !!S.bar && S.cafe.open && ((!!S.bar.order && !S.bar.order.boss) || S.spirits.some(inLine));
// a number in [0, 1) from a spirit's id and seed and a salt: the same on every machine, and it leaves the game's
// random sequence alone (picking moods must not shift every seeded test)
export function barHash(a, b, salt) {
  let h = (a * 374761393 + b * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// the Brewor's dice: a fresh number each throw, from its throw count and the tick
const dice = (S, salt) => barHash((S.bar.k = (S.bar.k | 0) + 1), S.tick | 0, salt);

// the mood index for a trait, or -1 (a fancy trait fits every mood but picks none)
export const moodOfTrait = (world, trait) => BAR(world).moods.findIndex(m => m.traits.includes(trait));
// pick a patron's mood and its temperature, from where it stands now (see the top)
export function readPatron(S, world, s) {
  const P = BAR(world), ING = world.content.ingredients, R = P.local;
  if (s.grp != null) {   // one of a group: the group's mood and temperature (the first of it to be read picks them)
    const m = S.spirits.find(q => q !== s && q.grp === s.grp && q.mood); if (m) { s.mood = m.mood; s.temp = m.temp; return; }
  }
  let mood = -1;
  const reg = s.reg >= 0 ? world.content.balance.regulars?.cast?.[s.reg] : null;
  if (reg?.topping) { const g = ING.find(x => x.id === reg.topping); if (g) mood = moodOfTrait(world, g.trait); }
  if (mood < 0) {
    const near = (world.plants || []).filter(p => Math.abs(p.x - s.x) < R && Math.abs(p.z - s.z) < R && Math.hypot(p.x - s.x, p.z - s.z) < R && moodOfTrait(world, ING[p.g].trait) >= 0);
    if (near.length) mood = moodOfTrait(world, ING[near[Math.floor(barHash(s.id, s.seed, 1) * near.length)].g].trait);
  }
  if (mood < 0) {   // nothing grows near: its kind's home garnish (content/patrons.js home; a fancy one names no mood)
    const g = ING.find(x => x.id === linksOf(world, s)?.home); if (g) mood = moodOfTrait(world, g.trait);
  }
  if (mood < 0) mood = Math.floor(barHash(s.id, s.seed, 2) * P.moods.length);
  const creek = world.creekBand ? world.creekBand(s.z) : 0, sand = world.sandW ? world.sandW(s.x, s.z) : 0;
  s.mood = P.moods[mood].id; s.temp = creek > P.temp.creek ? 'warm' : sand > P.temp.sand ? 'cool' : null;
}
// does garnish g (ingredient index, -1 none) fix a patron in mood m?
export function garnishFits(world, mood, g) {
  if (!(g >= 0)) return false;
  const P = BAR(world), tr = world.content.ingredients[g]?.trait;
  return P.fancy.includes(tr) || !!P.moods.find(m => m.id === mood)?.traits.includes(tr);
}
// does garnish g's nature suit a patron wanting `temp` ('warm' | 'cool'; none: anything does, even no garnish)?
export function natureFits(world, temp, g) {
  if (!temp) return true;
  const n = g >= 0 ? world.content.ingredients[g]?.nature : null;
  return n === 'any' || n === temp;
}
// the stars a bottle earns from the patron who ordered it: well brewed, the mood fixed, the temperature suited
export function starsFor(world, s, o) {
  const P = BAR(world);
  return { brewed: o.q >= P.quality, garnish: garnishFits(world, s.mood, o.g), nature: natureFits(world, s.temp, o.g) };
}
export const starCount = st => (st.brewed ? 1 : 0) + (st.garnish ? 1 : 0) + (st.nature ? 1 : 0);
// the ingredients that would fix the mood of someone in line (all of them: index -> how many patrons it would fix),
// and the ones where the pantry holds no fix at all for that patron (the forager's to-do list)
export function garnishWants(S, world, { missing = false } = {}) {
  const P = BAR(world), ING = world.content.ingredients, out = new Map(); if (!P || !S.bar) return out;
  for (const s of S.spirits) {
    if (!inLine(s) || !s.mood) continue;
    const fixes = ING.map((g, k) => k).filter(k => !P.fancy.includes(ING[k].trait) && garnishFits(world, s.mood, k));
    if (missing && fixes.some(k => garnishLeft(S, k) > 0)) continue;
    for (const k of fixes) out.set(k, (out.get(k) || 0) + 1);
  }
  return out;
}
// how far along the bar a spirit stands (from the window's middle, + toward the bow)
// standing at the bar (not back in the rows behind it, sim/line.js): only these take a bottle that stops in front of them
export function atTheBar(S, world, s) { const B = S.beetle; return Math.abs((s.x - B.x) * -Math.cos(B.h) + (s.z - B.z) * Math.sin(B.h)) < (BAR(world).line?.near ?? Infinity); }
export function alongBar(S, s) { const B = S.beetle; return (s.x - B.x) * Math.sin(B.h) + (s.z - B.z) * Math.cos(B.h); }
// where a slide that set off at `from` with speed v stops, and how long it takes
export function slideStop(world, from, v) { const F = BAR(world).slide.friction; return { at: from + v * Math.abs(v) / (2 * F), T: Math.abs(v) / F }; }
// where a sliding bottle is t seconds after setting off
export function slideAt(world, sl, t) { const F = BAR(world).slide.friction, u = Math.min(t, sl.T), s = Math.sign(sl.v); return sl.from + sl.v * u - s * F * u * u / 2; }
// the flick from `from` that stops the bottle at `to`
export function flickFor(world, from, to) { const d = to - from; return Math.sign(d) * Math.sqrt(2 * BAR(world).slide.friction * Math.abs(d)); }

// a boss that wants a special brewed at the Bar now: { bid, kind, i (drink), ing (its garnish) } or null
export function bossOrder(S, world, bid) {
  if (typeof bid === 'string' && bid[0] === 'K') return kitOrder(S, world, bid);   // a boss on the boss kit (sim/boss-kit.js)
  const b = (S.bosses?.list || []).find(o => o.id === bid); if (!b || b.st === 'leave') return null;
  if (b.kind === 'thornback' ? b.head?.ok : b.kind !== 'matriarch') return null;
  const w = bossWants(world, b.kind), i = world.content.drinks.findIndex(d => d.id === w.want), ing = world.content.ingredients.findIndex(g => g.id === w.top);
  return i >= 0 && ing >= 0 ? { bid, kind: b.kind, i, ing } : null;
}
function order(S, world, by, i, o, s, ev, api, cost = BAR(world).cost) {
  const X = S.bar, C = S.cafe, P = BAR(world), Bw = world.content.balance.brew;
  api.addGlow(S, -cost, 'brew');
  if (by !== BOT) { C.brew = newBrew(S, i, by, Bw, handsOf(S, world, by)); C.brew.order = o.boss ?? o.sid; }
  X.order = { i, by, q: -1, g: -1, at: P.slide.start, sl: null, pat: 0, cost, ...o };
  if (by === BOT) X.order.bot = { t: 0, T: P.brewor.brew, hits: 0 };
  X.next = 0;
  if (s) {
    if (s.state === 'impatient') s.state = 'wait';   // it climbs down off the shell to watch
    s.patience = X.order.pat = Math.max(s.patience, P.patience);
  }
  ev.push({ type: 'barOrder', ...(o.boss ? { boss: o.boss } : { sid: o.sid }), i, pid: by, ...(o.n > 1 && { n: o.n }) });
}
// the order hasn't really started (its game untouched): it can still be swapped for another, at no cost
function swappable(S, world, by) {
  const o = barOrder(S), b = S.cafe.brew;
  return !!o && o.by === by && by !== BOT && o.q < 0 && !!b && b.order === keyOf(o) && b.presses === 0;
}
function cancel(S, world, api) {
  const o = barOrder(S); if (!o) return;
  if (o.by !== BOT && S.cafe.brew?.order === keyOf(o)) S.cafe.brew = null;
  api.addGlow(S, o.cost ?? BAR(world).cost, 'brew');   // nothing was brewed: the Glow goes back
  S.bar.order = null;
}
// a person at the Bar taps a drink while their order hasn't started: they want a batch for the rack instead, so the
// order steps back (free) and the core brews the batch (sim.js drinkAction). True if the order stepped back. Tapping the
// order's own drink keeps the order: it is already that drink, brewing for the patron (Moss 2026-12-20 picked the
// patron's drink to make it, which used to turn the order into a rack batch)
export function barYield(S, world, pid, i, api) {
  if (!swappable(S, world, pid) || S.bar.order.i === i) return false;
  cancel(S, world, api); S.bar.next = 0; return true;
}
// during a swarm wave (BAR.rackPour): a drink tapped at the Bar pours a batch for the rack at once, no game. An order
// not yet begun steps back for it (free). True if the tap was the pour's (poured, or turned away: rack full, low Glow,
// too soon after the last one); false lets the core treat it as ever (a brew game going on: finish it first)
export function barPour(S, world, p, i, ev, api) {
  const P = BAR(world), RP = P?.rackPour, C = S.cafe, B = world.content.balance;
  if (!RP || p.mode !== 'bar' || !S.bar || !waveOn(S) || !(i >= 0 && i < world.content.drinks.length)) return false;
  if (!C.open) return false;   // shutters shut (sim/prep.js): a batch brewed at the cauldron, as ever
  if (S.bar.order) { if (!swappable(S, world, p.id)) return false; cancel(S, world, api); S.bar.next = 0; }
  else if (C.brew) return false;
  if (S.bar.pourT > 0) return true;
  const cap = C.stats?.rack ?? B.rack.max;
  if (C.rack.length >= cap) { ev.push({ type: 'rackFull', pid: p.id }); return true; }
  if (C.glow < B.brew.cost + B.brew.minGlowAfter) { ev.push({ type: 'lowGlow', pid: p.id }); return true; }
  api.addGlow(S, -B.brew.cost, 'brew');
  let kept = 0; for (let k = 0, n = B.brew.yields[RP.hits] + (C.stats?.brewExtra || 0); k < n; k++) if (C.rack.length < cap) { C.rack.push(i); kept++; }
  S.bar.pourT = RP.every;
  ev.push({ type: 'brewed', i, kept, by: p.id, pour: true });
  return true;
}
// take patron c.sid's order (or brew boss c.bid's special) for `by` (a player id at the Bar, or the Brewor)
function take(S, world, by, c, ev, api) {
  const X = S.bar, C = S.cafe, P = BAR(world), Bw = world.content.balance.brew;
  if (X.order) {
    if (!swappable(S, world, by) || (typeof c.bid === 'string' ? X.order.boss === c.bid : X.order.sid === c.sid)) return;
    cancel(S, world, api);
  }
  if (C.brew) return;
  if (typeof c.bid === 'string') {
    const t = bossOrder(S, world, c.bid); if (!t) return;
    if ((X.specials?.length || 0) >= P.specials) { ev.push({ type: 'barSpecialsFull', pid: by }); return; }
    if (C.glow < P.cost + Bw.minGlowAfter) { ev.push({ type: 'lowGlow', pid: by }); return; }
    order(S, world, by, t.i, { sid: null, boss: c.bid, top: t.ing }, null, ev, api); return;
  }
  if (!S.cafe.open || prepBusy(S, by)) return;   // the shutters are shut (sim/prep.js), or the mortar has your hands
  const q = api.queue(S), s = q.find(o => o.id === c.sid); if (!s) { ev.push({ type: 'nobodyWants', pid: by }); return; }
  // one of a group with the rest of it in line (or an Inchling): a round, a bottle for each (sim/rounds.js)
  const n = bottlesOf(partyOf(S, world, s, s.want, q)), cost = P.cost + roundExtra(world, n);
  if (C.glow < cost + Bw.minGlowAfter) { ev.push({ type: 'lowGlow', pid: by }); return; }
  if (!s.mood) readPatron(S, world, s);
  order(S, world, by, s.want, { sid: s.id, ...(n > 1 && { n }) }, s, ev, api, cost);
}
function dress(S, world, by, k, ev) {
  const o = barOrder(S); if (!o || o.by !== by || o.sl) return;
  k = Number.isInteger(k) ? k : -1; if (k >= 0 && !(garnishLeft(S, k) > 0)) return;
  o.g = k === o.g ? -1 : k;
  ev.push({ type: 'barDress', g: o.g, pid: by });
}
function slide(S, world, by, v, ev) {
  const o = barOrder(S), P = BAR(world).slide; if (!o || o.by !== by || o.q < 0 || o.sl || !Number.isFinite(v) || !v) return;
  if (o.boss) { special(S, world, o, ev); return; }
  if (!S.cafe.open) return;   // shutters shut: it waits (sim/prep.js)
  v = Math.max(-P.max, Math.min(P.max, v));
  const end = slideStop(world, o.at, v);
  o.sl = { from: o.at, v, t: 0, T: end.T };
  ev.push({ type: 'barSlide', v, from: o.at, d: end.at - o.at, pid: by });
}
// a boss's special, garnished with the garnish it wants, goes to the launcher (any flick sends it); without it, it can't
function special(S, world, o, ev) {
  const X = S.bar;
  if (o.g !== o.top || !(garnishLeft(S, o.g) > 0)) { ev.push({ type: 'barNeeds', ing: o.top, pid: o.by }); return; }
  useGarnish(S, o.g);
  (X.specials ??= []).push({ i: o.i, ing: o.top, bid: o.boss, q: o.q });
  X.order = null; ev.push({ type: 'barSpecial', i: o.i, ing: o.top, bid: o.boss, pid: o.by });
}
function streakOn(S, world, ev) {
  const P = BAR(world).streak, st = S.bar.streak;
  st.n = st.n > 0 && st.t <= P.window ? st.n + 1 : 1; st.t = 0;
  if (st.n === 3 || st.n === 5 || st.n % 8 === 0) ev.push({ type: 'streak', n: st.n });
  return Math.min(st.n - 1, P.max) * P.tipPer;
}
function breakStreak(S, ev) { const st = S.bar.streak; if (st.n >= 3) ev.push({ type: 'streakLost', n: st.n }); st.n = 0; st.t = 0; }
// the bottle stopped at `at` along the bar: whoever stands in front of it takes it (see the top)
function arrive(S, world, o, at, ev, api) {
  const P = BAR(world), X = S.bar, ING = world.content.ingredients, person = o.by !== BOT;
  o.sl = null; o.at = at;
  const ordered = S.spirits.find(s => s.id === o.sid && inLine(s)) || null;
  if (Math.abs(at) > P.slide.half) {   // off the end
    if (ordered) ordered.patience -= P.wrongPatience;
    X.order = null; X.next = 0; ev.push({ type: 'barSmash', at, pid: o.by }); if (person) breakStreak(S, ev); return;
  }
  let s = null, best = P.slide.reach;
  for (const q of api.queue(S)) { const d = Math.abs(alongBar(S, q) - at); if (d <= best && atTheBar(S, world, q)) { best = d; s = q; } }
  if (!s) { ev.push({ type: 'barStop', at, pid: o.by }); return; }   // waits on the bar for another flick
  X.order = null; X.next = 0;
  // the patron who ordered it (one that changed its mind since is just another patron, below), or for a round any of
  // its party: the bottle, or each bottle on the tray (sim/rounds.js)
  const n = o.n || 1, mine = !!ordered && ordered.want === o.i && (s === ordered || (n > 1 && inParty(ordered, s, o.i)));
  if (mine) {
    const party = partyOf(S, world, ordered, o.i, api.queue(S), n), st = starsFor(world, ordered, o), stars = starCount(st), T = n > 1 ? P.round.tip : P.tip;
    if (o.g >= 0) useGarnish(S, o.g);   // one garnish for the round, a prepared jar's first (sim/prep.js)
    X.n++;
    const bonus = person ? streakOn(S, world, ev) : 0, ing = o.g >= 0 ? ING[o.g].id : null;
    let k = 0;
    for (const m of party) for (let j = 0; j < m.n; j++, k++) {
      api.serve(S, world, m.s, T.base + stars * T.star + (k ? 0 : bonus), 'bar', o.by, ev, { stars, ...st, g: o.g, mood: m.s.mood, temp: m.s.temp, ing,
        ...(n > 1 && { round: n, k }), ...(!k && bonus && { bonus }) });
    }
    if (k < n) ev.push({ type: 'roundSpare', n: n - k, pid: o.by });   // a bottle nobody was there for
    if (stars === 3) {
      if (person) { addGrowth(S, world, P.delight.growth, 'bar', ev); addPebbles(S, P.delight.pebbles, 'bar', ev); }
      ev.push({ type: 'barDelight', sid: ordered.id, by: o.by, ...(n > 1 && { round: n }) });
    }
    return;
  }
  if (ordered) ordered.patience -= P.wrongPatience;
  if (s.want === o.i) { api.serve(S, world, s, P.tip.base, 'bar', o.by, ev, { stars: 0, plain: true }); return; }
  s.patience -= P.wrongPatience; ev.push({ type: 'barWrong', sid: s.id, pid: o.by }); if (person) breakStreak(S, ev);
}

// ---------------------------------------------------------------- the Brewor at the Bar (see the top)
// the jar it picks for patron s: the best fit in the pantry (mood first, then temperature), or now and then a wrong one
function breworJar(S, world, s) {
  const P = BAR(world), ING = world.content.ingredients;
  const have = ING.map((g, k) => k).filter(k => garnishLeft(S, k) > 0);
  if (!s) return -1;
  if (dice(S, 11) < P.brewor.wrongJar) {   // a slip of the claw: a jar that doesn't fix the mood, or none
    const wrong = have.filter(k => !garnishFits(world, s.mood, k));
    return wrong.length ? wrong[Math.floor(dice(S, 12) * wrong.length)] : -1;
  }
  let best = -1, bs = 0;
  for (const k of have) {
    const fits = garnishFits(world, s.mood, k), sc = (fits ? 2 : 0) + (s.temp && natureFits(world, s.temp, k) ? 1 : 0) - (P.fancy.includes(ING[k].trait) ? 0.5 : 0);   // it saves the rare ones
    if (sc > bs) { bs = sc; best = k; }
  }
  return best;
}
// one tick of the Brewor at the Bar: take the next order, brew it, dress it, slide it
function stepBrewor(S, world, dt, ev, api) {
  const X = S.bar, C = S.cafe, P = BAR(world), W = P.brewor, o = X.order;
  if (o && o.by === BOT) {
    if (people(S).length) { X.order = null; X.next = 0; ev.push({ type: 'barDropped', pid: BOT }); return; }   // a person takes over the Bar
    if (o.sl) return;                                   // sliding: stepBar moves it
    if (o.q < 0) {                                      // brewing in its kettle
      const b = o.bot; b.t += dt; if (b.t < b.T) return;
      let hits = 0; for (let k = 0; k < 3; k++) if (dice(S, 20 + k) >= W.miss) hits++;
      o.q = hits; delete o.bot; o.wait = W.think * 0.5;
      ev.push({ type: 'barBrewed', sid: o.sid, q: hits, i: o.i, pid: BOT });
      const s = S.spirits.find(q => q.id === o.sid && inLine(q));
      o.g = breworJar(S, world, s); ev.push({ type: 'barDress', g: o.g, pid: BOT });
      return;
    }
    if ((o.wait -= dt) > 0 || !C.open) return;   // (shutters shut: stepBar puts its bottle on the rack)
    o.wait = W.think;
    // the patron who ordered it, or (gone from the line) anyone else who wants that drink, or nobody: it pours it away
    const s = S.spirits.find(q => q.id === o.sid && inLine(q)) || api.queue(S).find(q => q.want === o.i && atTheBar(S, world, q));
    if (!s) { X.order = null; X.next = 0; ev.push({ type: 'barDropped', pid: BOT }); return; }
    let to = alongBar(S, s);
    if (dice(S, 30) < W.slip) to += (dice(S, 31) * 2 - 1) * W.err;
    slide(S, world, BOT, flickFor(world, o.at, to), ev);
    return;
  }
  if (o) return;
  const awake = !!C.bots?.brew && !dozing(S, world) && !(C.stumble > 0) && C.open;
  if (!awake || people(S).length) { X.bt = 0; return; }
  if ((X.bt = (X.bt || 0) - dt) > 0) return;
  X.bt = W.think;
  const s = api.queue(S)[0];
  if (!s || C.glow < P.cost + W.reserve) return;
  take(S, world, BOT, { sid: s.id }, ev, api);
}

// the shutters are shut (the cafe walks: sim/prep.js) with an order on for someone at the bar: one not yet begun is
// dropped (its Glow back); a bottle brewed and waiting goes on the rack as a plain drink (its garnish stays on the
// shelf), so the bench is free; one still brewing carries on and goes the same way once brewed. A sliding bottle
// finishes its slide; a boss's special is the launcher's, shutters or not
function shutOrder(S, world, ev, api) {
  const o = barOrder(S); if (!o || o.boss || o.sl) return;
  const person = o.by !== BOT, b = S.cafe.brew;
  if (o.q < 0) {
    if (!person || swappable(S, world, o.by)) { cancel(S, world, api); S.bar.next = 0; ev.push({ type: 'barShut', sid: o.sid, pid: o.by }); }
    return;
  }
  const C = S.cafe, room = (C.stats?.rack ?? world.content.balance.rack.max) - C.rack.length;
  if (room <= 0) return;   // the rack is full: it waits on the bar for the shutters to open
  C.rack.push(o.i); S.bar.order = null; S.bar.next = 0;
  if (person && b?.order === keyOf(o)) S.cafe.brew = null;
  ev.push({ type: 'barRacked', i: o.i, sid: o.sid, pid: o.by });
}
export function stepBar(S, world, dt, ev, api) {
  const X = S.bar; if (!X) return;
  X.streak ??= { n: 0, t: 0 };
  for (const p of Object.values(S.players)) if (p.barSpot && p.mode !== 'bar') delete p.barSpot;   // off the Bar: back to the window next time
  const P = BAR(world);
  // every patron that wants a drink gets its mood and temperature the first time it does (where it is then)
  for (const s of S.spirits) if (!s.mood && !s.decor && wants(s)) readPatron(S, world, s);
  // the streak: a long quiet, or a patron given up on, ends it
  if (X.streak.n > 0 && (X.streak.t += dt) > P.streak.window) breakStreak(S, ev);
  else if (X.streak.n > 0 && ev.some(e => e.type === 'impatient' || e.type === 'driftedOff')) breakStreak(S, ev);
  if (!S.cafe.open) shutOrder(S, world, ev, api);
  stepBrewor(S, world, dt, ev, api);
  if (X.pourT > 0) X.pourT = Math.max(0, X.pourT - dt);
  const o = X.order;
  if (!o) {   // the next patron in line steps up to a person at the Bar
    X.next = (X.next || 0) + dt;
    const p = people(S)[0], C = S.cafe, s = p && !C.brew && C.open && !prepBusy(S, p.id) && X.next >= P.next ? api.queue(S)[0] : null;
    if (s && C.glow >= P.cost + world.content.balance.brew.minGlowAfter) take(S, world, p.id, { sid: s.id }, ev, api);
    return;
  }
  if (o.by !== BOT) {
    const p = S.players[o.by];
    if (!p || p.mode !== 'bar') { X.order = null; X.next = 0; if (S.cafe.brew?.order === keyOf(o)) S.cafe.brew = null; ev.push({ type: 'barDropped', pid: o.by }); return; }   // walked off: the order is lost
  }
  // the patron it was for left the line (served off the rack, drifted off) or now wants another drink: the bottle goes to
  // the next one in line who wants that drink instead (Moss 2026-12-20: "check the potion-patron match rule logic"),
  // so the patron who is up is always one it suits. Nobody wants it: it stays for whoever does next.
  if (o.sid != null && !o.boss) {
    const s = S.spirits.find(q => q.id === o.sid);
    if (!s || !inLine(s) || s.want !== o.i) {
      const n = api.queue(S).find(q => q.state === 'wait' && q.want === o.i);
      if (n && n.id !== o.sid) {
        if (S.cafe.brew?.order === o.sid) S.cafe.brew.order = n.id;
        o.sid = n.id; o.pat = Math.max(n.patience, P.patience); if (!n.mood) readPatron(S, world, n);
        ev.push({ type: 'barRetarget', sid: n.id, i: o.i, pid: o.by });
      }
    }
  }
  if (o.q < 0 && o.sid != null) {   // its patience pauses while its drink brews (a round's: the whole party's)
    const s = S.spirits.find(q => q.id === o.sid);
    if (s && inLine(s)) for (const q of o.n > 1 ? S.spirits.filter(q => inParty(s, q, o.i)) : [s]) { if (q.state === 'impatient') q.state = 'wait'; q.patience = Math.max(q.patience, o.pat); }
  }
  if (o.sl) { o.sl.t += dt; if (o.sl.t >= o.sl.T) arrive(S, world, o, slideAt(world, o.sl, o.sl.T), ev, api); }
}
// the core's brewDone hook: a brew made to order is the patron's bottle, not the rack's
function brewDone(S, world, b, ev) {
  const o = barOrder(S); if (b.order == null || !o || keyOf(o) !== b.order) return false;
  o.q = b.hits; ev.push({ type: 'barBrewed', sid: o.sid, q: b.hits, i: b.type, pid: b.by });
  return true;
}
const atBar = p => p.mode === 'bar';

export const feature = {
  id: 'bar', version: 2, order: 72, live: true,   // after the brew games (70) and asks (71), before orders (75) and linger (77)
  init: world => hasBar(world) ? { order: null, n: 0, specials: [], streak: { n: 0, t: 0 }, next: 0, bt: 0, k: 0 } : null,
  step: (S, world, dt, ev, api) => stepBar(S, world, dt, ev, api),
  commands: {
    barTake: { doc: 'sid: at the Bar, take that patron\'s order (or swap the order not yet begun for it): its drink goes on to brew, for it; or bid: brew that boss\'s special for the launcher (sim/bar.js)', run: (S, world, p, c, ev, api) => { if (atBar(p) && S.bar) take(S, world, p.id, c, ev, api); } },
    barGarnish: { doc: 'k: at the Bar, garnish the order with pantry ingredient k (-1 or the same again: none); its trait fixes a mood, its nature (warm, cool) suits a temperature', run: (S, world, p, c, ev) => { if (atBar(p)) dress(S, world, p.id, c.k, ev); } },
    barSpot: { doc: 'spot: at the Bar, step to the cauldron (\'brew\') or back to the window (\'serve\'): only where you stand and what you see; everything works from either', run: (S, world, p, c) => { if (atBar(p)) { if (c.spot === 'brew') p.barSpot = 'brew'; else delete p.barSpot; } } },
    barSlide: { doc: 'v: at the Bar, flick the finished bottle down the bar at v units a second (+ toward the bow)', run: (S, world, p, c, ev) => { if (atBar(p)) slide(S, world, p.id, +c.v, ev); } },
  },
  brewDone,
};
