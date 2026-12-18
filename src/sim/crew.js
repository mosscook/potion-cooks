// The bots as a team (Moss, 2026-12-16: "improve the AI of each bot type to play more as a team and take advantage of
// the things we've added since they were created, like travelling to map markers, hiding out, and halting when
// foraging is needed"). The bots were written before the map, foraging, resting, growth and the order rail; this
// module is what lets them use those, and each other. Numbers: content/crew.js (balance.crew).
//
// Navigator  Thinks every half second about what the cafe needs next, in this order:
//              molt      an evolution is picked and the Growth bar is full: it stops so the molt can start
//              meta      the larva has its evolutions: it walks to a hollow and beds down there to change
//              rest      low on Glow: it walks to a hollow ahead (or just behind) and beds down until the sac is
//                        nearly full; with no hollow in reach and very low, it beds down where it is
//              hide      a swarm is on its way (or on) and the cafe is weak: it hides in a hollow close by until the
//                        swarm has passed (with none close by, it stays and opens up for the swarm as before)
//              wait      a family avatar is out far from the hatch (or the Overseer is out at all): it waits for them,
//                        for up to a minute, then says it is moving on
//              forage    with the Foragor, when the pantry runs low or a ticket wants a topping the shelf lacks, and
//                        scouted ripe plants are in its reach: it stops (on the path beside them) and waits while the
//                        Foragor picks them
//              mark      a marker set at the Map station (or a pin the Overseer dropped): it walks to it (round
//                        rocks), then on to the next; with no markers, along the Overseer's oldest trail, point by
//                        point (sim/waymarks.js)
//              path      otherwise, the safe path as before (and its stops to open the cafe for lines and crowds)
//            A goal it gets no closer to for a while is put aside for a few seconds (it goes back to the path); a
//            marker (or trail point) it fails to reach twice is taken off the map.
//            It leaves all of this to a person at Steer.
// Servor     Serves the patron who is closest to giving up first (the ones sipping on the shell before anyone), and
//            writes a ticket for a patron whose drink isn't on the rack, so the Brewor and Brew can see what's coming.
//            It leaves the whole window to a person at the Counter (Moss, 2026-12-18: a person supersedes the bot).
// Brewor     Brews for the tickets on the rail first, then for the line and the spirits craving nearby. Low on Glow,
//            it only brews a drink someone in line is waiting for (or the Counter or Launcher asked for: sim/asks.js,
//            which it also brews first). It leaves an ingredient on the shelf when a ticket needs it as a topping. It
//            brews in its own pot beside a person at Brew (the one station a person and its bot share; Moss,
//            2026-12-18), and counts the person's batch as on its way, so it brews something else.
// Launchor   Protects the family: a feral near an avatar outside or near a tower comes first. With the cafe open and
//            the window staffed, it leaves nearby craving patrons to walk up to the window (they tip more there) and
//            saves its drinks for the far ones, striders and ferals. With nothing on the rack for a feral, it lobs
//            white brew while the sac is healthy.
// Resting    While the cafe is bedded down (by anyone), the bots doze: they cost no Glow, and the Servor, Brewor and
//            Launchor start nothing new (a brew already on finishes).
// The Foragor's own choices (sim/foragor.js) favour toppings the rail asks for and keep away from ferals.
//
//   S.crew   { plan, t (seconds in this plan), think (seconds to the next rethink), goal: { x, z, kind } | null,
//              best (closest it has been to the goal), stuckT, skip: { kind: seconds } (goals put aside),
//              last (the goal it is trying for), fails (times it has got stuck on it),
//              waitT (seconds waited for the family), told (said it is moving on), forageT, forageCD }
//
// Events: crew { plan, prev } (the Navigator's plan changed; plan is one of the above), crewMovingOn (it waited for
//         the family as long as it will), crewStuck { kind, dropped } (it couldn't reach a goal and went back to the
//         path; dropped: it was a marker, now taken off the map).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp, angDiff } from './math.js';
import { rand } from './rng.js';
import { hollows, hollowAt, startRest, stopRest } from './rest.js';
import { metaNext } from './metamorph.js';
import { growthReady } from './growth.js';
import { hasForagor, foragorTarget } from './foragor.js';
import { pantryCount, ripe, matchingIngredient } from './forage.js';
import { isSeen } from './map.js';
import { inPatch } from './brambles.js';
import { ticketOf, takeOrder } from './orders.js';
import { refusesWhite, flying } from './patrons.js';
import { asked } from './asks.js';
import { trailGoal, dropTrailPoint } from './waymarks.js';

const CW = world => world.content.balance.crew;
const AK = world => world.content.balance.asks?.brewor || 0;   // how much more the Brewor wants an asked drink
const HOLD = new Set(['molt', 'rest', 'hide', 'wait', 'forage']);
const URGENT = new Set(['molt', 'meta', 'rest', 'hide']);   // no stopping to open the cafe on the way
const rackCount = (S, i) => S.cafe.rack.filter(r => r === i).length;

export function newCrew() {
  return { plan: 'path', t: 0, think: 0, goal: null, best: 1e9, stuckT: 0, skip: {}, last: null, fails: 0, waitT: 0, told: false, forageT: 0, forageCD: 0 };
}

// the x of the Navigator's safe path at z
export function pathX(world, z) {
  const P = world.route.path; let i = 0;
  while (i < P.length - 2 && P[i + 1][1] < z) i++;
  const [x0, z0] = P[i], [x1, z1] = P[i + 1], u = clamp((z - z0) / ((z1 - z0) || 1), 0, 1);
  return x0 + (x1 - x0) * u;
}
// is the cafe bedded down (by anyone) long enough that the bots doze?
export const dozing = (S, world) => !!S.rest?.on && S.rest.t >= (world.content.balance.rest?.settle ?? 0);
// a swarm is coming or on
const swarm = S => !!(S.waves?.warn || S.waves?.active);

// the nearest hollow from the cafe within [z - behind, z + ahead], as { i, x, z } or null
function hollowNear(S, world, ahead, behind) {
  const B = S.beetle; let best = null, bd = Infinity;
  hollows(world).forEach((h, i) => {
    if (h.z > B.z + ahead || h.z < B.z - behind) return;
    const d = Math.hypot(h.x - B.x, h.z - B.z); if (d < bd) { bd = d; best = { i, x: h.x, z: h.z }; }
  });
  return best;
}
// family avatars outside that the Navigator should wait for (far from the hatch, or the Overseer out at all)
function strays(S, world, api, far) {
  const A = world.content.balance.avatar, h = api.beetleToWorld(S.beetle, ...A.out);
  return Object.values(S.players).filter(p => p.mode === 'exit' && p.av && (p.av.kind === 'overseer' || Math.hypot(p.av.x - h.x, p.av.z - h.z) > far));
}
// a stop spot on the path from which the Foragor can reach a scouted ripe plant ahead, or null
function forageSpot(S, world) {
  const B = S.beetle, N = CW(world).nav, reach = world.content.balance.foragor.reach * 0.8;
  let best = null, bz = Infinity;
  world.plants.forEach((p, k) => {
    if (p.z < B.z || p.z > B.z + N.forageAhead || p.z >= bz) return;
    if (p.y - world.hgt(p.x, p.z) > 0.8 || !ripe(S, world, k) || !isSeen(S, world, p.x, p.z)) return;
    if ((world.brambles || []).some(b => inPatch(b, p.x, p.z, 0.5))) return;
    const x = pathX(world, p.z); if (Math.abs(p.x - x) > reach) return;
    best = { x, z: p.z, kind: 'forage' }; bz = p.z;
  });
  return best;
}

// what the Navigator should do now: { plan, goal }
function decide(S, world, api, ev) {
  const N = CW(world).nav, B = S.beetle, C = S.cafe, X = S.crew, max = C.max, r = S.rest;
  const skip = k => (X.skip[k] || 0) > 0;
  if (r?.on) return { plan: r.by === 'nav' ? X.plan : 'rest', goal: null };
  if (S.grow?.molt || (S.grow?.next && growthReady(S, world))) return { plan: 'molt', goal: null };
  if (metaNext(S, world) && !skip('meta')) {
    const h = hollowNear(S, world, world.route.length, 60);
    if (h) return { plan: 'meta', goal: { x: h.x, z: h.z, kind: 'meta' } };
  }
  // low on Glow, or weak with a swarm coming: off to a hollow. With a swarm coming or on, only a hollow close by:
  // walking far through a swarm costs more than staying open and serving it
  // (once on its way to a hollow it keeps going until the sac is well up again, so it doesn't dither at a threshold;
  // with a boss about, or a swarm already on, it only hides if it was already on its way)
  const sw = swarm(S), going = (X.plan === 'rest' || X.plan === 'hide') && C.glow < N.restUntil * max;
  const fight = !!S.waves?.active || !!S.bosses?.list?.length;
  const low = C.glow < N.restBelow * max, hide = !!S.waves?.warn && !fight && C.glow < N.hideBelow * max;
  if ((going || ((low || hide) && !(fight && sw))) && !skip('rest')) {
    const h = sw ? hollowNear(S, world, N.hideReach, N.hideReach) : hollowNear(S, world, N.hollowAhead, N.hollowBehind);
    const plan = X.plan === 'rest' || X.plan === 'hide' ? X.plan : sw ? 'hide' : 'rest';
    if (h && (!sw || Math.hypot(h.x - B.x, h.z - B.z) < N.hideReach)) return { plan, goal: { x: h.x, z: h.z, kind: 'rest' } };
    if (C.glow < N.restOpenBelow * max && !sw && !fight) return { plan: 'rest', goal: null, here: true };
  }
  // waiting for the family out in the forest (it lets go once they are back near the hatch)
  const out = strays(S, world, api, X.plan === 'wait' ? N.waitFar * 0.6 : N.waitFar);
  if (!out.length) { X.waitT = 0; X.told = false; }
  else if (X.waitT < N.waitMax) return { plan: 'wait', goal: null };
  else if (!X.told) { X.told = true; ev.push({ type: 'crewMovingOn' }); }
  // forage stops
  const max2 = C.stats?.pantry ?? world.content.balance.forage.pantry;
  const tops = (S.orders?.rail || []).some(t => t.top >= 0 && !t.topped && !(C.pantry?.[t.top] > 0));   // a ticket wants a topping the shelf lacks
  if (hasForagor(S) && X.forageCD <= 0 && pantryCount(S) < max2 && (X.plan === 'forage' || tops || pantryCount(S) < N.forageBelow)) {
    const fo = S.foragor, busy = fo && fo.st !== 'in';
    if (X.plan === 'forage' && X.forageT >= N.forageMax) { X.forageCD = N.forageCooldown; }
    else if (busy || foragorTarget(S, world, B.x, B.z) >= 0) return { plan: 'forage', goal: null };
    else if (X.plan === 'forage') X.forageCD = N.forageCooldown;   // picked everything in reach: move on
    else if (!skip('forage')) { const g = forageSpot(S, world); if (g) return { plan: 'forage', goal: g }; }
  }
  const m = S.map?.marks?.[0];
  if (m && !skip('mark')) return { plan: 'mark', goal: { x: m.x, z: m.z, kind: 'mark' } };
  const tr = trailGoal(S);   // then the Overseer's oldest trail, point by point (sim/waymarks.js)
  if (tr && !skip('trail')) return { plan: 'mark', goal: { x: tr.x, z: tr.z, kind: 'trail' } };
  return { plan: 'path', goal: null };
}

// the crew's step (before rest and the beetle): rethink now and then, bed down at hollows, get up when rested
export function stepCrew(S, world, dt, ev, api) {
  const X = S.crew, C = S.cafe; if (!X) return;
  const N = CW(world).nav, B = S.beetle, r = S.rest;
  for (const k in X.skip) if ((X.skip[k] -= dt) <= 0) delete X.skip[k];
  X.forageCD = Math.max(0, X.forageCD - dt); X.t += dt;
  if (X.plan === 'wait') X.waitT += dt;
  if (X.plan === 'forage') X.forageT += dt;
  const on = api.isLive(S) && C.bots.nav && !api.workerAt(S, 'steer');
  if (!on) { if (X.plan !== 'off') setPlan(X, 'off', ev, true); X.goal = null; return; }
  // in bed: get up when the job is done (a rest a person started is theirs to end)
  if (r?.on && r.by === 'nav') {
    const full = r.full || C.glow >= N.restUntil * C.max;
    const done = X.plan === 'meta' ? !metaNext(S, world) : X.plan === 'hide' ? !swarm(S) && (full || C.glow >= N.hideBelow * C.max) : full;
    if (done) { stopRest(S, 'nav', ev); X.think = 0; }
  }
  if ((X.think -= dt) <= 0) {
    X.think = CW(world).think;
    const d = decide(S, world, api, ev);
    if (d.plan !== X.plan) setPlan(X, d.plan, ev);
    if (d.goal && (d.goal.kind !== X.goal?.kind || Math.hypot(d.goal.x - X.goal.x, d.goal.z - X.goal.z) > 1)) { X.best = 1e9; X.stuckT = 0; }
    if (d.goal && (d.goal.kind !== X.last?.kind || Math.hypot(d.goal.x - X.last.x, d.goal.z - X.last.z) > 1)) { X.fails = 0; X.last = { kind: d.goal.kind, x: d.goal.x, z: d.goal.z }; }
    X.goal = d.goal;
    if (d.here && !r?.on) startRest(S, world, 'nav', ev);
    if (URGENT.has(X.plan)) C.navOpen = null;   // no stopping to open up on the way to a hollow
  }
  const g = X.goal; if (!g) return;
  const dist = Math.hypot(g.x - B.x, g.z - B.z);
  // bed down on arriving at the hollow
  if ((g.kind === 'rest' || g.kind === 'meta') && dist < N.arrive && Math.abs(B.speed) < 0.4 && hollowAt(world, B.x, B.z) >= 0 && !r?.on) {
    if (startRest(S, world, 'nav', ev)) { X.goal = null; return; }
  }
  if (g.kind === 'forage' && dist < N.arrive) { X.goal = null; return; }   // there: stop and let the Foragor work
  // getting nowhere? put the goal aside for a few seconds
  if (dist < X.best - N.stuckMove) { X.best = dist; X.stuckT = 0; }
  else if ((X.stuckT += dt) > N.stuck) {
    X.fails = (X.fails || 0) + 1; X.skip[g.kind] = N.detour; X.goal = null; X.think = 0;
    const drop = g.kind === 'mark' && X.fails >= N.markTries && S.map?.marks.length;   // a marker it can't reach: given up
    if (drop) { S.map.marks.shift(); X.fails = 0; }
    else if (g.kind === 'trail' && X.fails >= N.markTries) { dropTrailPoint(S); X.fails = 0; }   // the same for a trail point
    ev.push({ type: 'crewStuck', kind: g.kind, ...(drop && { dropped: true }) });
  }
}
function setPlan(X, plan, ev, quiet = false) {
  const prev = X.plan; X.plan = plan; X.t = 0;
  if (plan !== 'forage') X.forageT = 0;
  if (!quiet) ev.push({ type: 'crew', plan, prev });
}

// what the Navigator does this tick (sim.js stepBeetle calls it while the Navigator drives): null = follow the safe path,
// { hold } = stand still, { turn, speed (0..1 of its pace), urgent } = head for the goal
export function navigate(S, world) {
  const X = S.crew; if (!X) return null;
  const urgent = URGENT.has(X.plan);
  if (X.goal) return { ...steerTo(S, world, X.goal.x, X.goal.z), urgent };
  if (HOLD.has(X.plan)) return { hold: true, urgent };
  return urgent ? { urgent, path: true } : null;
}
// turn and pace toward (x, z), round the first rock in the way
export function steerTo(S, world, x, z) {
  const N = CW(world).nav, B = S.beetle, dist = Math.hypot(x - B.x, z - B.z);
  let a = Math.atan2(x - B.x, z - B.z), block = null, bd = Infinity;
  for (const c of world.colliders) {
    const d = Math.hypot(c.x - B.x, c.z - B.z), room = c.r + N.pad;
    if (d > N.look + room || d > dist + c.r || d < 1e-3 || d >= bd) continue;
    const ao = angDiff(a, Math.atan2(c.x - B.x, c.z - B.z)), half = Math.asin(Math.min(1, room / d));
    if (Math.abs(ao) < half) { block = { ao, half }; bd = d; }
  }
  if (block) a += block.ao > 0 ? block.ao - block.half : block.ao + block.half;   // pass it on the nearer side
  const d = angDiff(B.h, a);
  return { turn: clamp(d * 2, -1, 1), speed: (Math.abs(d) < 0.6 ? 1 : 0.35) * clamp(dist / 6, 0.3, 1) };
}

// ---------------------------------------------------------------- the other bots (sim.js stepBots calls these)
// Servor: which patron in line to serve from `line` (patrons whose drink is on the rack and who will take one now)
export function servorPick(S, world, line) {
  let best = null, bs = Infinity;
  for (const s of line) {
    const sc = (s.state === 'impatient' ? -1000 : 0) + s.patience;
    if (sc < bs) { bs = sc; best = s; }
  }
  return best;
}
// Servor, nothing to serve: write a ticket for a patron whose drink isn't on the rack (true if it did)
export function servorOrder(S, world, line, ev) {
  if (!CW(world).serv.orders || !S.orders) return false;
  const s = line.find(o => !ticketOf(S, o.id) && !S.cafe.rack.includes(o.want));
  return !!s && takeOrder(S, world, { id: 'serv', mode: 'counter' }, s.id, ev);
}
// Brewor: which drink to brew (index), or -1 to wait
export function breworPick(S, world) {
  const C = S.cafe, B = S.beetle, brew = world.bot.brew, W = CW(world).brew, n = world.content.drinks.length;
  const score = new Array(n).fill(0), owed = new Array(n).fill(0), waiting = new Array(n).fill(false);
  for (const o of S.spirits) {
    if (brew.weights[o.state] && Math.abs(o.z - B.z) < brew.lookAhead) score[o.want] += brew.weights[o.state];
    if (o.state === 'wait' || o.state === 'impatient') waiting[o.want] = true;
  }
  for (const t of S.orders?.rail || []) for (let k = t.got; k < t.list.length; k++) owed[t.list[k]]++;
  const low = C.glow < W.lowGlow * C.max;
  let best = -1, bv = -1e9;
  for (let i = 0; i < n; i++) {
    const coming = C.brew && C.brew.type === i ? brew.batch : 0;   // a person's batch on the fire counts as coming
    const have = rackCount(S, i) + coming, ask = asked(S, i) && !coming;   // asked for at the Counter or the Launcher (sim/asks.js)
    if (low && !((waiting[i] || ask) && !have)) continue;
    const v = score[i] * 2 + Math.max(0, owed[i] - have) * W.ticket - have * 3 + (matchingIngredient(S, world, i) >= 0 ? 1 : 0) + (ask ? AK(world) : 0) - rand(S) * 0.5;
    if (v > bv) { bv = v; best = i; }
  }
  return best;
}
// Brewor: the pantry ingredient to brew drink i with, or -1 (it leaves one a ticket wants as a topping)
export function breworIngredient(S, world, i) {
  const k = matchingIngredient(S, world, i); if (k < 0) return -1;
  const tops = (S.orders?.rail || []).filter(t => t.top === k && !t.topped).length;
  return S.cafe.pantry[k] > tops ? k : -1;
}
// Launchor: what to lob at, { s, i (drink, or the white brew) }, or null
export function launchorPick(S, world, api) {
  const C = S.cafe, B = S.beetle, L = world.bot.lob, LC = CW(world).lob, LB = world.content.balance.launch, white = world.content.whiteAmmo;
  const atWindow = api.queue(S).map(s => s.want), staffed = C.open && (C.bots.serv || !!api.workerAt(S, 'counter'));
  const guards = [...Object.values(S.players).filter(p => p.mode === 'exit' && p.av).map(p => p.av), ...(S.towers || []).filter(t => !t.broken)];
  const whiteOk = C.glow > LC.whiteAbove * C.max && C.glow > LB.white.glow + LB.white.minGlowAfter;
  let best = null, bs = Infinity;
  for (const s of S.spirits) {
    if (s.decor || (s.state !== 'crave' && s.state !== 'feral') || (s.curl > 0 && s.state !== 'feral')) continue;   // not at a curled-up pillbug
    const d = Math.hypot(s.x - B.x, s.z - B.z); if (d < L.minRange || d > L.maxRange) continue;
    const feral = s.state === 'feral', far = s.kind === 'strider' || flying(s);   // striders and flying duskwings never come to the window
    if (!feral && !far && staffed && d < LC.skipNear) continue;                    // it will walk up to the window
    const have = rackCount(S, s.want); let i = s.want;
    if (!have || (atWindow.includes(s.want) && have < 2)) {                       // keep one back for the window
      if (feral && whiteOk && !refusesWhite(world, s)) i = white; else continue;
    }
    if (S.projectiles.some(p => Math.hypot(p.tx - s.x, p.tz - s.z) < LB.splash)) continue;   // one already on the way
    const guard = feral && guards.some(g => Math.hypot(g.x - s.x, g.z - s.z) < LC.guard);
    const sc = d - (feral ? 100 : 0) - (guard ? 100 : 0) - (far ? 20 : 0);
    if (sc < bs) { bs = sc; best = { s, i }; }
  }
  return best;
}

export const feature = {
  id: 'crew', version: 1, order: 17,   // before rest (18) and the beetle (20): a bed-down or a get-up applies this tick
  init: () => newCrew(),
  step: stepCrew,
};
