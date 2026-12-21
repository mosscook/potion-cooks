// The boss generator (the boss kit's second half; the engine is sim/boss-kit.js, the library content/boss-kit.js gen).
// It rolls a whole boss from a seed: a body plan, what it wants (a drink and a topping), an opener phase, maybe a
// middle one, and the final thirsty phase, each filled from the parts library with numbers drawn from the template's
// ranges. Then it checks the framework's first rule (every phase gives the air seat, a ground avatar and the inside
// crew a job) and adds a focus point for any seat a phase left out.
//
//   rollBoss(world, { seed, at })   -> a boss def in the same shape as the named ones (content/boss-kit.js bosses)
//                                      at: how far along the road (0..1): later bosses have three phases and a
//                                      thirstier maw
//
// The same seed always gives the same boss, on every device, so the state keeps only { seed, at } for a rolled boss.
// A rolled boss worth keeping can be copied into BOSSKIT.bosses under a name (that's how new bosses arrive over time).
// Pure: plain data in, plain data out. Its randomness is its own (from the seed), never the game's generator.

const K = world => world.content.balance.bosskit;

// a small seeded generator (mulberry32)
export function seeded(seed) {
  let a = (seed | 0) ^ 0x9e3779b9;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = { next, range: (lo, hi) => lo + (hi - lo) * next(), int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: a => a[Math.floor(next() * a.length)] };
  return r;
}
const r2 = v => Math.round(v * 100) / 100;
// a template number: [lo, hi] -> a number between, rounded; anything else as it is
const num = (R, v) => Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' ? r2(R.range(v[0], v[1])) : v;
function resolve(R, o) {
  if (Array.isArray(o)) return num(R, o);
  if (!o || typeof o !== 'object') return o;
  const out = {}; for (const k in o) out[k] = resolve(R, o[k]); return out;
}

// which seats a phase gives a job (the coverage rule): each focus point's quick seat, 'air' for spotting a hidden
// one, the inside crew and a ground avatar for brood (serve them or shoo them), the ground for sprouts (foraging),
// and the Steer for stomps
export function seatsOf(world, phase) {
  const L = K(world).looks, out = new Set();
  for (const f of phase.foci || []) { const look = L[f.look]; if (!look) continue; out.add(f.seat || look.seat); if (look.hidden) out.add('air'); }
  if (phase.eco?.brood) { out.add('inside'); out.add('ground'); }
  if (phase.eco?.sprouts) out.add('ground');
  if (phase.pressure?.stomp) out.add('steer');
  return out;
}
export const SEATS = ['air', 'ground', 'inside'];

// fill a template's foci onto the body's free slots
function placeFoci(R, world, body, list, used) {
  const L = K(world).looks, foci = [];
  for (const [look, lo, hi] of list) {
    const slot = L[look].slot, free = (body.slots[slot] || []).map((_, i) => i).filter(i => !used.has(slot + i));
    for (let n = R.int(lo, hi); n > 0 && free.length; n--) { const i = free.splice(Math.floor(R.next() * free.length), 1)[0]; used.add(slot + i); foci.push({ look, i }); }
  }
  return foci;
}
// a focus point for a seat the phase left out, on a free slot (air: a pod or candle, ground: a burr or root, inside:
// the heart lantern or the maw)
const FILL = { air: ['pod', 'candle'], ground: ['burr', 'root'], inside: ['lantern', 'maw'] };
function fillSeat(R, world, body, phase, seat, used) {
  for (const look of FILL[seat]) {
    const slot = K(world).looks[look].slot, i = (body.slots[slot] || []).findIndex((_, k) => !used.has(slot + k));
    if (i >= 0) { used.add(slot + i); phase.foci.push({ look, i }); return true; }
  }
  return false;
}

function makePhase(R, world, body, id, T, at, idx, n) {
  const G = K(world).gen, used = new Set();
  const ph = { id, name: T.name, stance: resolve(R, T.stance), patience: Math.round(num(R, T.patience)), foci: placeFoci(R, world, body, T.foci, used) };
  if (T.pressure) ph.pressure = resolve(R, T.pressure);
  if (T.eco) ph.eco = resolve(R, T.eco);
  if (ph.eco?.brood) { ph.eco.brood.kind = R.pick(G.brood); ph.eco.brood.max = Math.round(ph.eco.brood.max); }
  if (ph.eco?.sprouts) ph.eco.sprouts.n = Math.round(ph.eco.sprouts.n);
  for (const f of ph.foci) if (f.look === 'maw') f.need = Math.round(G.maw[0] + (G.maw[1] - G.maw[0]) * at);
  for (const seat of SEATS) if (!seatsOf(world, ph).has(seat)) fillSeat(R, world, body, ph, seat, used);
  const k = n > 1 ? idx / (n - 1) : 1, RW = G.reward;
  ph.reward = { glow: Math.round(RW.glow[0] + (RW.glow[1] - RW.glow[0]) * k), pebbles: Math.round(RW.pebbles[0] + (RW.pebbles[1] - RW.pebbles[0]) * k), growth: Math.round(RW.growth[0] + (RW.growth[1] - RW.growth[0]) * k) };
  return ph;
}

export function rollBoss(world, { seed = 1, at = 0.5 } = {}) {
  const C = world.content, B = K(world), G = B.gen, R = seeded(seed);
  const bodyId = R.pick(Object.keys(B.bodies)), body = B.bodies[bodyId];
  const ING = (C.ingredients || []).filter(g => G.names[g.id]);
  const top = R.pick(ING), drink = top.drink || R.pick(C.drinks).id;
  const openers = Object.keys(G.openers), first = R.pick(openers), n = at < 0.45 ? 2 : 3;
  const plan = [[first, G.openers[first]]];
  if (n === 3) {
    if (R.next() < 0.6) { const m = R.pick(Object.keys(G.middles)); plan.push([m, G.middles[m]]); }
    else { const o = R.pick(openers.filter(k => k !== first)); plan.push([o, G.openers[o]]); }
  }
  const fin = R.pick(Object.keys(G.finals)); plan.push([fin, G.finals[fin]]);
  const phases = plan.map(([id, T], i) => makePhase(R, world, body, id, T, at, i, plan.length));
  for (const ph of phases) if (ph.eco?.brood) ph.eco.brood.drop = top.id;
  const noun = R.pick(body.nouns), name = (R.next() < 0.4 ? 'Old ' : '') + G.names[top.id] + noun;
  return { id: 'wild', name, body: bodyId, size: r2(R.range(0.9, 1.15)), drink, topping: top.id, color: R.pick(G.colors), gift: [top.id, 2], phases, seed, at };
}
