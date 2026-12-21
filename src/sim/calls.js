// Calls across the room (the unified design's PR 5): what the Bar needs and what is coming, for every iPad. Numbers in
// content/calls.js; the pictures in game/calls.js and game/features/calls.js.
//
// Forage pins. A patron in line whose tell the pantry has no fix for (no fresh item and no prepared jar: sim/prep.js
// garnishLeft), or a boss that wants a special whose garnish the pantry lacks, puts up a pin: that ingredient, wanted.
// It shows on the Map and the foragers' minimaps at the nearest ripe plant of it the Map has seen, with a light over
// the plant out in the forest. A pin clears itself when its need goes: the item reaches the pantry (pinMet: brought
// to the hatch, it is straight on the Bar's shelf), or the patron is served or leaves. At most CALLS.pins at once,
// a boss's first, then the ones that fix the most patrons.
//
// Road-ahead calls. While the cafe walks (its shutters shut, the Bar a prep bench), the road ahead (sim/prep.js
// roadAhead) is called out to everyone: each tell when it turns up ahead (not again for a while), and a coming wave's
// colours once per wave. The Bar sees the same in its round window.
//
//   S.calls   { t (seconds to the next look), pins: [{ k (ingredient), why: 'boss' | 'line', n (patrons it would
//             fix; a boss's counts 1), p (plant index it points at, -1: none seen) }], at (seconds to the next road
//             look), said: { mood: time it was last called }, wave (the wave number whose colours were called) }
//
// Events: pinUp { k, why } (a new pin), pinMet { k } (its item reached the pantry), aheadCall { mood, n } (a tell
// coming) or { pods: [drink...] } (a wave's colours).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { garnishFits, natureFits } from './bar.js';
import { garnishLeft, roadAhead } from './prep.js';
import { ripe } from './forage.js';
import { isSeen } from './map.js';
import { bossWants } from './bosses.js';
import { kitTickets } from './boss-kit.js';

const C = world => world.content.balance.calls;
const inLine = s => s.state === 'wait' || s.state === 'impatient';   // (as sim/bar.js)
const r1 = v => Math.round(v * 10) / 10;

export const newCalls = () => ({ t: 0, pins: [], at: 0, said: {}, wave: 0 });

// the bosses' specials that want a garnish now: [{ bid, ing }] (the old bosses and the boss kit's, as the Bar's tickets)
export function bossGarnishes(S, world) {
  const ING = world.content.ingredients, out = [];
  for (const b of S.bosses?.list || []) {
    if (b.st === 'leave' || (b.kind === 'thornback' ? b.head?.ok : b.kind !== 'matriarch')) continue;
    const k = ING.findIndex(g => g.id === bossWants(world, b.kind)?.top); if (k >= 0) out.push({ bid: b.id, ing: k });
  }
  for (const t of kitTickets(S, world)) out.push({ bid: t.bid, ing: t.ing });
  return out;
}

// the nearest ripe plant of ingredient k to the cafe, within reach, on ground the Map has seen: plant index, or -1
export function pinPlant(S, world, k) {
  const B = S.beetle, R = C(world).reach; let best = -1, bd = R;
  world.plants.forEach((p, j) => {
    if (p.g !== k || p.yard) return;
    const d = Math.hypot(p.x - B.x, p.z - B.z); if (d > bd || !ripe(S, world, j) || (S.map && !isSeen(S, world, p.x, p.z))) return;
    bd = d; best = j;
  });
  return best;
}

// what the Bar is missing now: [{ k, why, n }], a boss's first, then by patrons fixed, at most CALLS.pins. For a
// patron, the fix to fetch is one that suits its temperature too if there is one, and one with a ripe plant in sight
// if there is one (so its pin has a spot); ties go to the earlier ingredient (content order)
export function forageNeeds(S, world) {
  const ING = world.content.ingredients, BAR = world.content.balance.bar, out = new Map();
  if (!BAR || !S.bar) return [];
  for (const t of bossGarnishes(S, world)) if (!(garnishLeft(S, t.ing) > 0) && !out.has(t.ing)) out.set(t.ing, { k: t.ing, why: 'boss', n: 1 });
  const want = new Map();   // ingredient -> patrons it would fix
  for (const s of S.spirits) {
    if (!inLine(s) || !s.mood || s.decor) continue;
    const fixes = ING.map((g, k) => k).filter(k => !BAR.fancy.includes(ING[k].trait) && garnishFits(world, s.mood, k));
    if (!fixes.length || fixes.some(k => garnishLeft(S, k) > 0)) continue;   // the shelf can already serve it
    const score = k => (natureFits(world, s.temp, k) ? 2 : 0) + (pinPlant(S, world, k) >= 0 ? 1 : 0);
    const k = fixes.reduce((a, b) => (score(b) > score(a) ? b : a));
    want.set(k, (want.get(k) || 0) + 1);
  }
  for (const [k, n] of [...want].sort((a, b) => b[1] - a[1] || a[0] - b[0])) if (!out.has(k)) out.set(k, { k, why: 'line', n });
  return [...out.values()].slice(0, C(world).pins);
}

function lookAtNeeds(S, world, ev) {
  const X = S.calls, now = forageNeeds(S, world), was = X.pins;
  for (const q of was) if (!now.some(o => o.k === q.k) && garnishLeft(S, q.k) > 0) ev.push({ type: 'pinMet', k: q.k });
  for (const o of now) if (!was.some(q => q.k === o.k)) ev.push({ type: 'pinUp', k: o.k, why: o.why });
  X.pins = now.map(o => ({ ...o, p: pinPlant(S, world, o.k) }));
}

// the road ahead, called out while the cafe walks: a tell that turns up (again after a while), a wave's colours once
function lookAhead(S, world, ev) {
  const X = S.calls, A = C(world).ahead, road = roadAhead(S, world);
  for (const { mood, n } of road.tells) {
    if (n < A.min) continue;
    const last = X.said[mood]; if (last != null && S.time - last < A.again) continue;
    X.said[mood] = r1(S.time); ev.push({ type: 'aheadCall', mood, n });
  }
  const W = S.waves, wn = W?.preview?.n | 0;
  if (road.pods.length && wn && wn !== X.wave) { X.wave = wn; ev.push({ type: 'aheadCall', pods: road.pods.map(p => p.i) }); }
}

export function stepCalls(S, world, dt, ev) {
  const X = S.calls, P = C(world); if (!X || !P || S.lobby) return;
  if ((X.t -= dt) <= 0) { X.t = P.every; lookAtNeeds(S, world, ev); }
  if (S.cafe.open) { X.at = 0; return; }   // (stopped: the line is at the window, nothing to call ahead)
  if ((X.at -= dt) <= 0) { X.at = P.ahead.every; lookAhead(S, world, ev); }
}

export const feature = {
  id: 'calls', version: 1, order: 79, live: true,   // after the Bar (72), prep (73) and the line's moods; before growth (90)
  init: () => newCalls(),
  step: (S, world, dt, ev) => stepCalls(S, world, dt, ev),
};
