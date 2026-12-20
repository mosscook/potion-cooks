// Regulars (Moss, 2026-12-16; numbers and the cast in content/serve.js REGULARS): patrons with names who come back
// run after run for "the usual" (a drink and a topping). The family's save remembers how many times each has been
// served full (S.prog.regs, sim/progress.js). A regular served full tells a rumour about something ahead: a hollow
// to rest in, a plant (a garnish someone in line needs and the pantry lacks, if one grows ahead), a Waiter's energy cache, or a bramble
// maze. The Map uncovers the spot and shows a pin there. Every few visits it leaves a gift.
//
//   S.regulars   { t (seconds to the next one), seen: [cast indices this run], pins: [{ x, z, what, ing, reg }] }
//   a regular is a patron spirit with reg: its cast index
//
// Events: regular { sid, reg, back (served before) }, rumour { reg, what, ing, x, z, side: ahead | left | right },
//         gift { reg, ing | pebbles }.
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { rand, pick, range } from './rng.js';
import { reveal } from './map.js';
import { hollows } from './rest.js';
import { addPebbles } from './growth.js';
import { garnishWants } from './bar.js';

const R = world => world.content.balance.regulars;
const visitsOf = (S, name) => S.prog?.regs?.[name] | 0;
const drinkIndex = (world, id) => Math.max(0, world.content.drinks.findIndex(d => d.id === id));
const ingIndex = (world, id) => (world.content.ingredients || []).findIndex(g => g.id === id);

export function newRegulars(world) { return { t: R(world)?.first ?? 30, seen: [], pins: [] }; }

// who comes next: someone the family knows (most of the time, if anyone), else someone new
function pickCast(S, world) {
  const cast = R(world).cast, free = cast.map((_, i) => i).filter(i => !S.regulars.seen.includes(i) && (cast[i].kind === 'spirit' || !!world.patrons[cast[i].kind]));
  if (!free.length) return -1;
  const known = free.filter(i => visitsOf(S, cast[i].name) > 0), pool = known.length && rand(S) < 0.6 ? known : free;
  return pool[pick(S, pool.length)];
}

function arrive(S, world, ev, api) {
  const P = R(world), X = S.regulars, B = S.beetle, half = world.route.halfWidth;
  const k = pickCast(S, world); if (k < 0) return;
  const c = P.cast[k], z = B.z + range(S, ...P.ahead), x = Math.max(-half + 3, Math.min(half - 3, B.x + range(S, -half * 0.5, half * 0.5)));
  const s = api.spawn(S, world, x, z, { kind: c.kind, want: drinkIndex(world, c.usual), crowd: 'regular', need: 20 });
  s.reg = k; X.seen.push(k);
  ev.push({ type: 'regular', sid: s.id, reg: k, back: visitsOf(S, c.name) > 0 });
}

// what a regular knows about the road ahead: a list of [what, x, z, ing] within the rumour band, nearest first per kind
function rumours(S, world) {
  const P = R(world), B = S.beetle, z0 = B.z + P.rumour[0], z1 = B.z + P.rumour[1], out = [];
  const ahead = (x, z) => z >= z0 && z <= z1 && !S.regulars.pins.some(q => Math.hypot(q.x - x, q.z - z) < 6);
  for (const h of hollows(world)) if (ahead(h.x, h.z)) out.push(['hollow', h.x, h.z, -1]);
  (world.plants || []).forEach(p => { if (!p.yard && ahead(p.x, p.z)) out.push(['plant', p.x, p.z, p.g]); });
  (world.caches || []).forEach(c => { if (!c.yard && ahead(c.x, c.z)) out.push(['cache', c.x, c.z, -1]); });
  for (const b of world.brambles || []) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (ahead(x, z)) out.push(['brambles', x, z, -1]); }
  return out;
}
function tellRumour(S, world, reg, ev) {
  const P = R(world), X = S.regulars, all = rumours(S, world); if (!all.length) return;
  // the most useful first: where a garnish the line needs and the pantry lacks grows (sim/bar.js), then the regular's
  // own topping, then anything
  const wanted = garnishWants(S, world, { missing: true }), own = ingIndex(world, P.cast[reg].topping);
  const near = list => list.sort((a, b) => a[2] - b[2])[0];
  let r = near(all.filter(a => a[0] === 'plant' && wanted.has(a[3]))) || near(all.filter(a => a[0] === 'plant' && a[3] === own));
  if (!r) { const kinds = [...new Set(all.map(a => a[0]))], kind = kinds[pick(S, kinds.length)]; r = near(all.filter(a => a[0] === kind)); }
  const [what, x, z, ing] = r;
  if (S.map) reveal(S, world, x, z, P.reveal);
  X.pins.push({ x: +x.toFixed(2), z: +z.toFixed(2), what, ing, reg }); while (X.pins.length > P.pins) X.pins.shift();
  const B = S.beetle, side = (x - B.x) * -Math.cos(B.h) + (z - B.z) * Math.sin(B.h);   // + on the beetle's right (the window side)
  ev.push({ type: 'rumour', reg, what, ing, x, z, side: Math.abs(side) < 5 ? 'ahead' : side > 0 ? 'right' : 'left' });
}
function giveGift(S, world, reg, ev) {
  const P = R(world), k = ingIndex(world, P.gift), C = S.cafe, room = (C.stats?.pantry ?? world.content.balance.forage?.pantry ?? 0) - (C.pantry || []).reduce((a, b) => a + b, 0);
  if (k >= 0 && C.pantry && room > 0) { C.pantry[k]++; ev.push({ type: 'gift', reg, ing: k }); }
  else { addPebbles(S, P.giftPebbles, 'gift', ev); ev.push({ type: 'gift', reg, pebbles: P.giftPebbles }); }
}

export function stepRegulars(S, world, dt, ev, api) {
  const X = S.regulars, P = R(world); if (!X || !P) return;
  const n = ev.length;
  for (let i = 0; i < n; i++) {   // a regular served full: one more visit in the family's book, a rumour, maybe a gift
    const e = ev[i]; if (e.type !== 'served' || e.left > 0) continue;
    const s = S.spirits.find(o => o.id === e.sid); if (!(s?.reg >= 0) || s.regDone) continue;
    s.regDone = 1; const c = P.cast[s.reg];
    if (S.prog) { S.prog.regs ??= {}; S.prog.regs[c.name] = (S.prog.regs[c.name] | 0) + 1; }
    tellRumour(S, world, s.reg, ev);
    if (visitsOf(S, c.name) % P.giftEvery === 0) giveGift(S, world, s.reg, ev);
  }
  const B = S.beetle;
  X.pins = X.pins.filter(q => q.z > B.z - 12);   // passed by
  X.t -= dt;
  if (X.t <= 0) {
    X.t = range(S, ...P.every);
    if (X.seen.length < P.perRun && B.z < world.route.town.z - 60) arrive(S, world, ev, api);
  }
}

export const feature = {
  id: 'regulars', version: 1, order: 76, live: true,   // after orders (75): a rumour can point at a garnish the line needs
  init: world => newRegulars(world),
  step: stepRegulars,
};
