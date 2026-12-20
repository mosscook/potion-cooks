// The brew games, as plain data + pure updates (numbers: content/brew-games.js). A drink names its game (drinks.js
// `game`, copied to balance.brew.game by drink index):
//   stir  Ember: tap as the ladle passes the glowing arc on the rim
//   pour  Dew: hold to tip the dew leaf, let go when the level sits between the rings
//   pick  Moss: tap each moss bulb on the rim while it is ripe
// Each game takes 3 actions; good ones count as hits, and hits are all the rest of the sim reads (a batch's size for the
// rack from balance.brew.yields, or well brewed at the Bar). b.type is the drink, b.game the game's id.
import { clamp } from './math.js';
import { rand } from './rng.js';

const GAMES = ['stir', 'pour', 'pick'];   // (before balance.brew.game: the three drinks in order)
// the game a brew is playing (an id from content/brew-games.js)
export const gameOf = b => b?.game ?? GAMES[b?.type] ?? null;
// ease: the brewer's Hands (sim/levels.js handsOf; 1 = none): wider stir arcs and pour bands, bulbs ripe for longer
export function newBrew(S, type, by, B, ease = 1) {
  const game = B.game?.[type] ?? GAMES[type], b = { type, game, by, hits: 0, presses: 0, t: 0, done: false };
  if (ease > 1) b.ease = ease;
  if (game === 'stir') { const c = B.stir; b.a = rand(S) * 6.28; b.speed = c.speed; b.w = c.width * ease; b.zone = b.a + Math.PI * (0.7 + rand(S) * 0.6); }
  if (game === 'pour') { const c = B.pour; b.level = c.start; b.rate = c.rate; b.hold = false; newBand(S, b, c); }
  if (game === 'pick') {
    const c = B.pick, slots = c.slots.map(a => [a, rand(S)]).sort((p, q) => p[1] - q[1]).slice(0, 3).map(p => p[0]);
    b.spores = slots.map((a, k) => ({ a: a + (rand(S) - 0.5) * 0.2, born: c.first + k * c.every, grow: c.grow, ripe: (c.ripe - k * c.ripeShrink) * ease, wilt: c.wilt, res: null, rt: 0 }));
  }
  return b;
}
function newBand(S, b, c) {
  const lo = clamp(Math.max(b.level + c.bandAbove, c.bands[b.presses] + rand(S) * c.bandJitter), 0, 0.84);
  b.band = [lo, Math.min(0.96, lo + (c.bandW - b.presses * c.bandShrink) * (b.ease || 1))];
}
// record one action; returns the result event
function result(b, good, kind) { b.presses++; if (good) b.hits++; if (b.presses >= 3) b.done = true; return { type: 'brewStep', game: b.type, id: gameOf(b), good, kind, presses: b.presses, hits: b.hits }; }

// Ember: tap
export function stirTap(S, b, B) {
  const c = B.stir, off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), hit = off <= b.w;
  b.speed *= c.speedUp; b.zone = b.a + Math.PI * (0.6 + rand(S) * 0.8); b.w = Math.max(c.minWidth * (b.ease || 1), b.w - c.narrow);
  return result(b, hit, hit ? 'perfectStir' : 'sloppyStir');
}
// Dew: press and release
export function pourHold(S, b, B, on) {
  if (on) { b.hold = true; return null; }
  if (!b.hold) return null; b.hold = false;
  const good = b.level >= b.band[0] && b.level <= b.band[1];
  const ev = result(b, good, good ? 'onTheLine' : b.level < b.band[0] ? 'notEnough' : 'overfilled');
  if (!b.done) { b.rate *= B.pour.rateUp; newBand(S, b, B.pour); }
  return ev;
}
// Moss: pick bulb k (or the oldest one on the rim when k is undefined)
export function pickSpore(b, k) {
  if (k === undefined) k = b.spores.findIndex(s => s.res === null && b.t >= s.born);
  const s = b.spores[k]; if (!s || s.res !== null || b.t < s.born) return null;
  const age = b.t - s.born, ripe = age >= s.grow && age <= s.grow + s.ripe;
  s.res = ripe ? 'good' : 'bad'; s.rt = 0;
  return result(b, ripe, ripe ? 'pickedRipe' : age < s.grow ? 'tooEarly' : 'wilted');
}
// advance a game by dt; returns events (a wilted bulb counts as a miss, a full leaf pours itself)
export function brewTick(S, b, B, dt) {
  const out = [];
  const g = gameOf(b);
  if (g === 'stir') b.a += b.speed * dt;
  if (g === 'pour' && b.hold) { b.level += b.rate * dt; if (b.level >= 1) { b.level = 1; const e = pourHold(S, b, B, false); if (e) out.push(e); } }
  if (g === 'pick') for (const s of b.spores) {
    if (s.res !== null) { s.rt += dt; continue; }
    if (b.t - s.born >= s.grow + s.ripe + s.wilt) { s.res = 'bad'; s.rt = 0; out.push(result(b, false, 'wilted')); }
  }
  b.t += dt;
  return out;
}
