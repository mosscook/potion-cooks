// Prep on the road (the unified design's PR 3; numbers in content/prep.js PREP). The cafe takes turns: while it walks,
// its shutters are shut and the Bar is a prep bench; when it stops, the shutters open, the line steps up and the Bar
// serves. The Steer (or the Navigator) chooses when: a person at the Bar no longer holds a walking cafe still, they only
// keep an open one open while someone is in line (sim/bar.js barHolds).
//
// On the bench, three jobs:
//   Batch the rack      at the Bar's cauldron, as ever (the core's 'drink' at the Bar with no order on: sim.js
//                       drinkAction). The Brewor batches the rack in its own kettle beside you (sim.js stepBots)
//   Prepare a garnish   tap a pantry item: it goes into the mortar and a short tap game (grind: rings close in on the
//                       mortar's rim, tap as each one meets it) turns it into a prepared jar at the front of the bar. A
//                       prepared jar fills PREP.serves garnishes instead of one. Prep is only a bonus (Moss's answer
//                       2026-12-20): nothing wilts, fresh or prepared, and a grind with too few good taps just puts
//                       the item back on the shelf as it was
//   Read the road ahead the little window in the shutters shows the moods of the patrons ahead (the ones walking beside
//                       the cafe, and a guess for the ones it is coming to, from what grows round them: the same rule
//                       as their mood, sim/bar.js readPatron) and the colours of the next nest's pods (the next wave's
//                       drinks, sim/waves.js preview), so the brewer preps the right jars and batches the right colours.
//                       Keen sees farther (sim/levels.js)
// With nobody at the Bar, the Brewor prepares garnishes too (it picks what the road ahead wants), slower and with a
// chance to spoil the grind; a person stepping up to the Bar takes the mortar over (the Brewor's item goes back).
//
// Patrons who reach a walking cafe walk beside it in a line (sim/line.js) and lose patience at PREP.walkPatience
// speed (the patience hook into the core's wait step), so the Steer can pick a good spot to stop.
//
//   S.prep   { jars: [prepared garnishes left, per ingredient index], job: null | { k, by (player id, or 'brew' for the
//            Brewor), t (seconds since it went in), presses, hits, res: ['good' | 'bad' per ring, in order],
//            ease (the person's Hands), T (the Brewor's time) }, bt (the Brewor's think timer), d (its dice count),
//            shut (a tester keeps the shutters shut on a parked cafe: devShut) }
//
// Commands (at the Bar): prepGarnish { k } (pantry ingredient k into the mortar), prepTap (tap the mortar).
// Tester: devShut { on }.
// Events: prepStart { k, pid }, prepStep { good, kind ('ground' | 'early' | 'late'), presses, hits, pid },
//         prepDone { k, ok, hits, serves, pid }, prepDropped { k, pid } (walked off: the item goes back).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { barHash, garnishFits, readPatron } from './bar.js';
import { handsOf, statBonus } from './levels.js';
import { lineMoving } from './line.js';

const PREP = world => world.content.balance.prep;
const BOT = 'brew';   // the Brewor's id as a job's `by` (as sim/bar.js)
const atBar = p => p.mode === 'bar';
const people = S => Object.values(S.players).filter(atBar);
const dozing = (S, world) => !!S.rest?.on && S.rest.t >= (world.content.balance.rest?.settle ?? 0);

export const newPrep = world => ({ jars: (world.content.ingredients || []).map(() => 0), job: null, bt: 0, d: 0 });
// the Bar is a prep bench: its shutters are shut (the cafe walks, or isn't open yet)
export const onPrep = S => !!S.prep && !S.cafe.open;
// the garnishes of ingredient k there are: prepared ones in their jar at the front of the bar, and fresh ones on the
// pantry shelf. Everything that garnishes a drink (the Bar's bottles, a boss's special) asks this
export const garnishLeft = (S, k) => (S.prep?.jars?.[k] | 0) + (S.cafe.pantry?.[k] | 0);
export const preparedLeft = (S, k) => S.prep?.jars?.[k] | 0;
// use one garnish of ingredient k: from its prepared jar first, else fresh from the shelf. True if there was one
export function useGarnish(S, k) {
  if (!(k >= 0)) return false;
  if (S.prep?.jars?.[k] > 0) { S.prep.jars[k]--; return true; }
  if (S.cafe.pantry?.[k] > 0) { S.cafe.pantry[k]--; return true; }
  return false;
}
// jars on the bar now, and whether ingredient k can be prepared (it has a jar to top up, or there is room for one)
export const jarsOut = S => (S.prep?.jars || []).filter(n => n > 0).length;
export const jarRoom = (S, world, k) => preparedLeft(S, k) > 0 || jarsOut(S) < PREP(world).jars;
// player pid (or the Brewor) is preparing a garnish
export const prepBusy = (S, pid) => !!S.prep?.job && S.prep.job.by === pid;
// the prep game ingredient k is prepared with (content/prep.js games)
export function prepGame(world, k) { const P = PREP(world), id = world.content.ingredients[k]?.prep ?? P.game; return { id, ...P.games[id] }; }
// ring j of a grind: when it appears (seconds into the job) and when it meets the rim
export function grindRing(world, job, j) { const G = prepGame(world, job.k), born = G.first + j * G.every; return { born, at: born + G.close }; }
// the window either side of the rim a tap still counts in (wider with Hands)
const windowOf = (world, job) => prepGame(world, job.k).window * (job.ease || 1);

// ---------------------------------------------------------------- the road ahead (the window in the shutters)
const ROAD = new Set(['wander', 'crave', 'wait', 'impatient']);
// what the brewer can see coming: { tells: [{ mood, n }] (most first, at most ahead.tells), warm (patrons who'll want a
// warm garnish), cool, n (patrons in all), pods: [{ i (drink), n }] (the next wave's colours, or none) }. pid: the person
// looking (their Keen sees farther). A patron that already wants a drink shows its own mood; one still wandering ahead
// shows the mood it would have if it wanted one where it stands now (a guess: the plants round it pick it, as they will)
export function roadAhead(S, world, pid = null) {
  const P = PREP(world), A = P.ahead, B = S.beetle, BAR = world.content.balance.bar;
  const out = { tells: [], warm: 0, cool: 0, n: 0, pods: [] }; if (!BAR || !S.spirits) return out;
  const reach = A.reach * (1 + (pid ? statBonus(S, world, pid, 'keen') : 0)), count = new Map();
  for (const s of S.spirits) {
    if (s.decor || s.wave || s.kind === 'strider' || !ROAD.has(s.state)) continue;   // (a Strider never comes to the bar; a wave's spirits are the launcher's: their colours show as pods)
    const d = s.z - B.z; if (d > reach || d < -A.behind) continue;
    let mood = s.mood, temp = s.temp;
    if (!mood) { const c = { ...s }; readPatron(S, world, c); mood = c.mood; temp = c.temp; }
    count.set(mood, (count.get(mood) || 0) + 1); out.n++;
    if (temp === 'warm') out.warm++; else if (temp === 'cool') out.cool++;
  }
  const order = BAR.moods.map(m => m.id);
  out.tells = [...count].map(([mood, n]) => ({ mood, n })).sort((a, b) => b.n - a.n || order.indexOf(a.mood) - order.indexOf(b.mood)).slice(0, A.tells);
  const W = S.waves, wants = W?.armed && !W.active && W.preview?.wants;
  if (wants) { const by = new Map(); for (const i of wants) by.set(i, (by.get(i) || 0) + 1); out.pods = [...by].map(([i, n]) => ({ i, n })).sort((a, b) => b.n - a.n || a.i - b.i); }
  return out;
}
// which pantry ingredients answer the road ahead: index -> how many patrons ahead it would fix (fancy ones left out:
// they fit everyone, so they would always win)
export function aheadWants(S, world, road = roadAhead(S, world)) {
  const BAR = world.content.balance.bar, ING = world.content.ingredients, out = new Map();
  for (const { mood, n } of road.tells) ING.forEach((g, k) => { if (!BAR.fancy.includes(g.trait) && garnishFits(world, mood, k)) out.set(k, (out.get(k) || 0) + n); });
  return out;
}

// ---------------------------------------------------------------- preparing a garnish
function start(S, world, by, k, ev, ease = 1) {
  const X = S.prep;
  if (X.job || !(S.cafe.pantry?.[k] > 0) || !jarRoom(S, world, k)) return false;
  S.cafe.pantry[k]--;
  X.job = { k, by, t: 0, presses: 0, hits: 0, res: [] };
  if (by === BOT) X.job.T = PREP(world).brewor.time; else if (ease > 1) X.job.ease = ease;
  ev.push({ type: 'prepStart', k, pid: by });
  return true;
}
// a person taps pantry item k at the Bar with no order of theirs on: into the mortar it goes
function prepCommand(S, world, p, c, ev) {
  const k = c.k | 0, X = S.prep; if (!X || !atBar(p) || !(k >= 0 && k < X.jars.length)) return;
  if (S.bar?.order || (S.cafe.brew && S.cafe.brew.by === p.id)) return;   // making a drink: a tap on the shelf garnishes it (sim/bar.js)
  if (X.job?.by === BOT) dropJob(S, ev);   // the Brewor's grind gives the mortar up to a person
  if (!X.job && !jarRoom(S, world, k)) { ev.push({ type: 'prepFull', k, pid: p.id }); return; }
  start(S, world, p.id, k, ev, handsOf(S, world, p.id));
}
// one ring met (or missed); the third ends the job
function resolve(S, world, job, good, kind, ev) {
  job.presses++; if (good) job.hits++; job.res.push(good ? 'good' : 'bad');
  ev.push({ type: 'prepStep', good, kind, presses: job.presses, hits: job.hits, pid: job.by });
  if (job.presses >= prepGame(world, job.k).hitsOutOf) finish(S, world, job.hits >= PREP(world).need, ev);
}
function tapCommand(S, world, p, c, ev) {
  const job = S.prep?.job; if (!job || job.by !== p.id || !atBar(p)) return;
  const r = grindRing(world, job, job.presses); if (job.t < r.born) return;   // before the ring shows: nothing to meet
  const off = job.t - r.at, w = windowOf(world, job);
  resolve(S, world, job, Math.abs(off) <= w, Math.abs(off) <= w ? 'ground' : 'early', ev);
}
function finish(S, world, ok, ev) {
  const X = S.prep, job = X.job, P = PREP(world); X.job = null;
  if (ok) X.jars[job.k] += P.serves; else S.cafe.pantry[job.k]++;   // spoiled: back on the shelf, fresh, as it was
  ev.push({ type: 'prepDone', k: job.k, ok, hits: job.hits, serves: ok ? P.serves : 0, pid: job.by });
}
function dropJob(S, ev) { const X = S.prep, job = X.job; if (!job) return; X.job = null; S.cafe.pantry[job.k]++; ev.push({ type: 'prepDropped', k: job.k, pid: job.by }); }

// ---------------------------------------------------------------- the Brewor at the bench
const dice = (S, salt) => barHash((S.prep.d = (S.prep.d | 0) + 1), S.tick | 0, salt);
// the pantry item the Brewor prepares next: what the road ahead wants most, else what the shelf holds most of; -1 none
function breworPrep(S, world) {
  const want = aheadWants(S, world), pan = S.cafe.pantry || [];
  let best = -1, bs = -Infinity;
  pan.forEach((n, k) => { if (!(n > 0) || !jarRoom(S, world, k)) return; const v = (want.get(k) || 0) * 10 + n + (preparedLeft(S, k) > 0 ? 0.5 : 0); if (v > bs) { bs = v; best = k; } });
  return best;
}
function stepBrewor(S, world, dt, ev) {
  const X = S.prep, C = S.cafe, W = PREP(world).brewor, job = X.job;
  if (job?.by === BOT) {
    if (people(S).length) { dropJob(S, ev); return; }   // a person steps up: the mortar is theirs
    if (job.t >= job.T) finish(S, world, dice(S, 40) >= W.miss, ev);   // (stepPrep counts its time)
    return;
  }
  if (job) return;
  const awake = !!C.bots?.brew && !dozing(S, world) && !(C.stumble > 0) && onPrep(S);
  if (!awake || people(S).length) { X.bt = 0; return; }
  if ((X.bt = (X.bt || 0) - dt) > 0) return;
  X.bt = W.think;
  const k = breworPrep(S, world); if (k >= 0) start(S, world, BOT, k, ev);
}

export function stepPrep(S, world, dt, ev) {
  const X = S.prep; if (!X) return;
  const job = X.job;
  if (job) {
    job.t += dt;
    if (job.by !== BOT) {
      const p = S.players[job.by];
      if (!p || !atBar(p)) dropJob(S, ev);   // walked off: the item goes back on the shelf
      else {   // a ring that went past the rim untapped is a miss
        const r = grindRing(world, job, job.presses);
        if (job.t > r.at + windowOf(world, job)) resolve(S, world, job, false, 'late', ev);
      }
    }
  }
  stepBrewor(S, world, dt, ev);
}

// a tester shuts the shutters on a parked cafe (and keeps it parked) to try the bench without a Steer
function devShutCommand(S, world, p, c, ev) {
  if (!S.prep) return;
  const on = c.on === undefined ? !S.prep.shut : !!c.on;
  if (on) S.prep.shut = true; else delete S.prep.shut;
  ev.push({ type: 'devDone', what: on ? 'shutters shut: the Bar is a prep bench' : 'shutters open again', pid: p.id });
}

export const feature = {
  id: 'prep', version: 1, order: 73, live: true,   // after the Bar (72): the Bar sees a job started this tick next tick
  init: world => world.content.balance.prep && world.content.balance.bar ? newPrep(world) : null,
  step: (S, world, dt, ev) => stepPrep(S, world, dt, ev),
  commands: {
    prepGarnish: { doc: 'k: at the Bar with no order on, put pantry ingredient k into the mortar to prepare it (a prepared jar fills more garnishes; sim/prep.js)', run: prepCommand },
    prepTap: { doc: 'at the Bar, tap the mortar while preparing a garnish: on time as a ring meets the rim, it grinds', run: tapCommand },
    devShut: { doc: 'on: a tester shuts the shutters on a parked cafe (the Bar is a prep bench) or opens them (sim/prep.js)', frozen: true, run: devShutCommand },
  },
  // patrons walking beside a moving cafe lose patience slower
  patience: (S, world) => !S.cafe.open && lineMoving(S, world) ? PREP(world).walkPatience : 1,
  // a tester's shut shutters: held still and kept shut
  hold: S => (S.prep?.shut ? 'hide' : false),
};
