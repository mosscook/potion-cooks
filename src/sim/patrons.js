// Patron kinds in the rules (content/patrons.js; Moss asked for all seven in the game, 2026-12-15). sim.js runs one
// state machine for every patron; the hooks here are where the kinds differ: who turns up, what they want, how
// they move, and the tricks each kind plays. The plain patron (kind PLAIN) has none of these and plays as before.
//
// Fields a spirit carries (plain data, only the ones its kind needs):
//   kind   patron id, or PLAIN          left   drinks still to serve before it is content
//   hop    hopper: seconds into its hop cycle (crouch, then air)
//   curl   pillbug: seconds it stays curled up (drinks bounce off), or rolling while feral
//   alt    duskwing: 0 landed .. 1 flying
//   cling  inchling / hopper: 1 while a feral one is clinging to the cafe
import { clamp } from './math.js';
import { rand, pick } from './rng.js';

export const PLAIN = 'spirit';
// the kind's content entry (null for the plain patron)
export const patronOf = (world, s) => world.patrons[s.kind] || null;
const simOf = (world, s) => world.patrons[s.kind]?.sim || null;

// a weighted kind for a new spirit at route progress prog (0..1). Kinds with weight 0 (the boss) never come this way,
// nor kinds the cafe can't serve yet (sim.needs: a station that is locked, e.g. a Strider needs the launcher a larva lacks).
// how: only kinds that come that way (content/patrons.js comes: 'trickle', 'group', 'wave'), e.g. a group's kind
export function pickKind(S, world, prog, how = null) {
  const locked = S.cafe?.stats?.locked || [], comes = p => !how || !p.comes || p.comes.includes(how);
  const list = world.content.patrons.filter(p => p.sim && p.sim.weight > 0 && prog >= (p.sim.from || 0) && !locked.includes(p.sim.needs) && comes(p));
  const wp = comes(world.content.plainPatron || {}) ? world.content.balance.spirits.plainWeight : 0;
  let r = rand(S) * (wp + list.reduce((a, p) => a + p.sim.weight, 0)) - wp;
  if (r < 0) return PLAIN;
  for (const p of list) if ((r -= p.sim.weight) < 0) return p.id;
  return PLAIN;
}
// the drink (index) it wants: weighted by its tastes; the plain patron picks any
export function pickWant(S, world, kind) {
  const P = world.patrons[kind]; if (!P) return pick(S, 3);
  const w = world.content.drinks.map(d => P.tastes[d.id] || 0), tot = w.reduce((a, b) => a + b, 0);
  if (!tot) return pick(S, 3);
  let r = rand(S) * tot; for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return w.length - 1;
}
// kind fields for a new spirit
export function initPatron(S, world, s) {
  const P = world.patrons[s.kind]; if (!P) { s.left = 1; return s; }
  s.left = P.servings;
  if (s.kind === 'hopper') s.hop = rand(S) * (P.sim.crouch + P.sim.air);
  if (s.kind === 'pillbug') s.curl = 0;
  if (s.kind === 'duskwing') s.alt = 1;
  return s;
}
export const patienceOf = (world, s) => patronOf(world, s)?.patience ?? world.content.balance.spirits.patience;
export const refusesWhite = (world, s) => { const P = patronOf(world, s); return !!P && !P.tastes.white; };
export const flying = s => s.kind === 'duskwing' && s.alt > 0.5;

// how far it really moves this tick, given the plain patron's speed sp: pace, hops, curling
export function moveSpeed(world, s, sp, dt, state) {
  const K = simOf(world, s); if (!K || !sp) return sp;
  if (state === 'wait' || state === 'impatient') return sp;       // lining up is positioning, not travel
  if (s.kind === 'pillbug') { if (s.curl > 0 && state !== 'feral') return 0; if (state === 'feral') return sp * K.rollPace; }
  sp *= K.pace;
  if (s.kind === 'hopper') {   // only moves in the air part of each hop, fast enough to keep its pace on average
    const cyc = K.crouch + K.air; s.hop = (s.hop + dt) % cyc;
    return s.hop < K.crouch ? 0 : sp * cyc / K.air;
  }
  return sp;
}

// per-tick kind upkeep before the state machine: timers, flight
export function patronTick(S, world, s, dt, open, dB) {
  const K = simOf(world, s); if (!K) return;
  if (s.kind === 'pillbug' && s.curl > 0) s.curl = Math.max(0, s.curl - dt);
  if (s.kind === 'duskwing') {   // flies unless the cafe is open and it is lining up or close by and craving, or the Bird's
    // sleepy brew lulled it down (sim/sleepy.js): then anyone can serve it, and the air seat gets the credit (sim/favours.js)
    const land = open && (s.state === 'wait' || s.state === 'impatient' || (s.state === 'crave' && dB < 12)) || s.state === 'decor' || s.sleep > 0;
    s.alt = clamp(s.alt + (land ? -dt : dt) * 0.8, 0, 1);
  }
}

// one more drink went down: true when it is full (content), false when it wants another
export function servedOne(S, world, s) {
  s.left = (s.left ?? 1) - 1;
  if (s.left > 0) { s.want = pickWant(S, world, s.kind); s.need = Math.max(s.need, world.content.balance.spirits.craveBelow - 5); s.whiteHits = 0; return false; }
  return true;
}
