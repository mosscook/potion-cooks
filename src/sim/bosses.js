// Bosses (Moss 2026-12-16: "Let's work on both towns and bosses"). Three big spirits, each once a run at its spot on
// the route, each asking the family for something different:
//
//   Thornback          a giant centipede of bramble segments. It crawls up and coils round the cafe, so the beetle
//                      can't walk, and squeezes Glow out of it. Each segment wants its own drink, thrown from the
//                      launcher (or three white hits); the head wants an Ember with Thornrose on it, and Thornrose
//                      grows only where it coils (sprigs sprout round it, and the Waiter's mace trims more off a
//                      segment while stunning the whole body). Left too long, its hungry segments split off feral.
//   Old Hollow         the walking stump (the core runs it: sim.js stepCrowds, stomp). This adds its rumour and reward.
//   Lantern Matriarch  a huge moth with a lantern hive, circled by Duskwing riders. She circles high, drinking from the
//                      cafe's lights (wider and slower to drink while it is shut or resting), and swoops down every few
//                      seconds: only then can a launched Dew reach her, and it must glimmer with Starmoth dust from the
//                      pantry. Her riders drop that dust when served full. Kept waiting, she settles on the shell and
//                      drinks hard until the Waiter or white shots shoo her off.
//
// Word of a boss comes first: a rumour as the cafe nears its spot, with what it will want, so there is time to forage
// and brew. A satisfied boss pays Glow, pebbles, Growth and an ingredient gift. Numbers in content/bosses.js.
// Thornback and the Matriarch need the launcher, so they stay away while a larva has none (patrons.js sim.needs).
//
//   S.bosses   { n (bosses made, for ids), said: { kind: 'rumour' | 'here' | 'won' | 'gone' | 'skip' },
//                list: [boss], sprigs: [{ x, z, t, ing }] }
//   boss       { id ('B' + n), kind, st, t, x, y, z, h, ... }   Waiter target ids are id + ':' + part (0 = the head)
//     thornback   st: come | coil | leave;  segs: [{ x, z, want, ok, wh (white hits), trim, cd }], head: { ok },
//                 stun, pat (patience left while coiled)
//     matriarch   st: come | circle | settle | leave;  a (angle round the cafe), r (radius now), dive (seconds left of a
//                 swoop, 0 = none), dt (seconds to the next swoop), got (servings), shoo (hits while settled), pat
//
// Events: bossRumour { kind, want, top, x, z }, boss { kind, bid } (it is here; the core's 'boss' for Old Hollow too),
//         bossCoil { bid }, bossServed { bid, kind, part, i, by, left }, bossNeeds { bid, ing, by }, bossRefused
//         { bid, part, by }, bossWhite { bid, part, hits, of, by }, bossTrim { bid, part, by, sprig }, sprigPicked
//         { pid, ing, n }, bossDive { bid }, bossSettle { bid }, bossShoo { bid, n, of, by }, riderDust { sid, n },
//         bossWon { kind, bid, glow, pebbles, growth, gift }, bossGone { kind, bid, why: split | shooed | lost }
// Commands: bossCall { kind } (dev pages only: brings that boss now, game/dev.js)
//
// Pure: plain data in, plain data out, no three.js or DOM. Randomness comes from the state's generator.
import { clamp, angDiff } from './math.js';
import { rand, range, pick } from './rng.js';
import { addGrowth, addPebbles, stationLocked } from './growth.js';
import { pantryCount, newPantry, forages, packSize } from './forage.js';
import { hasBar } from './bar.js';

const K = world => world.content.balance.bosses;
const TAU = Math.PI * 2;
const drinkIndex = (world, id) => world.content.drinks.findIndex(d => d.id === id);
const ingIndex = (world, id) => (world.content.ingredients || []).findIndex(g => g.id === id);
const progressZ = (world, at) => world.route.start.z + at * (world.route.town.z - world.route.start.z);
// where on the route each boss turns up (Old Hollow's is its own, patrons.js sim.boss.at)
export function bossAt(world, e) { return e.kind === 'hollow' ? world.patrons.hollow?.sim?.boss?.at ?? e.at : e.at; }
// what a boss will want, for its rumour: a drink id and the ingredient on top
export function bossWants(world, kind) {
  const B = K(world);
  if (kind === 'thornback') return { want: B.thornback.head.want, top: B.thornback.head.topping };
  if (kind === 'matriarch') return { want: B.matriarch.want, top: B.matriarch.topping };
  const P = world.patrons[kind], fav = P ? Object.entries(P.tastes).reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
  return { want: fav, top: world.content.balance.orders?.special?.toppings?.[kind]?.[0] ?? null };
}
// a boss that needs a station the cafe has locked (the larva's launcher) stays away
const blocked = (S, world, kind) => { const n = world.patrons[kind]?.sim?.needs; return !!n && stationLocked(S, n); };
const pantryMax = (S, world) => S.cafe.stats?.pantry ?? world.content.balance.forage?.pantry ?? 24;
// put n of ingredient id on the pantry shelves (as far as they have room); returns how many went on
function toPantry(S, world, id, n) {
  const k = ingIndex(world, id); if (k < 0 || n <= 0) return 0;
  S.cafe.pantry ??= newPantry(world); let put = 0;
  while (put < n && pantryCount(S) < pantryMax(S, world)) { S.cafe.pantry[k]++; put++; }
  return put;
}
// the boss's topping: on a special brewed at the Bar and loaded in the launcher (sim/bar.js, Moss 2026-12-20), or with
// no Bar, from the pantry as the drink lands
const topped = (S, world, pr, id) => hasBar(world) ? pr.sp === ingIndex(world, id) : takeFromPantry(S, world, id);
function takeFromPantry(S, world, id) { const k = ingIndex(world, id), P = S.cafe.pantry; if (k < 0 || !P || !(P[k] > 0)) return false; P[k]--; return true; }

// a sprig of ingredient `ing` sprouts at (x, z) for `life` seconds: any foraging avatar picks it up by walking over it
// (the boss kit's sprouts and brood drops use these too: sim/boss-kit.js)
export function sprout(S, x, z, ing, life) { (S.bosses ??= newBosses()).sprigs.push({ x: +(+x).toFixed(2), z: +(+z).toFixed(2), t: life, ing }); }
export function newBosses() { return { n: 0, said: {}, list: [], sprigs: [] }; }
export const bossById = (S, id) => S.bosses?.list.find(b => b.id === id) || null;
// a Waiter target id ('B3:2') -> { b, part } or null
export function partOf(S, id) {
  if (typeof id !== 'string' || id[0] !== 'B') return null;
  const [bid, k] = id.split(':'), b = bossById(S, bid); return b ? { b, part: +k || 0 } : null;
}

// ---------------------------------------------------------------- making them
function makeBoss(S, world, kind, ev, api) {
  const B = S.beetle, half = world.route.halfWidth, X = S.bosses, n = ++X.n, id = 'B' + n, side = rand(S) < 0.5 ? -1 : 1;
  let b;
  if (kind === 'thornback') {
    const T = K(world).thornback, x = clamp(B.x + side * T.side, -half + 4, half - 4), z = Math.min(B.z + T.ahead, world.route.length - 4);
    const wants = []; for (let i = 0; i < T.segs; i++) wants.push(i % 3);   // each drink twice, shuffled
    for (let i = wants.length - 1; i > 0; i--) { const j = pick(S, i + 1); [wants[i], wants[j]] = [wants[j], wants[i]]; }
    const h = Math.atan2(B.x - x, B.z - z);
    const segs = wants.map((w, i) => ({ x: +(x - Math.sin(h) * T.gap * (i + 1)).toFixed(3), z: +(z - Math.cos(h) * T.gap * (i + 1)).toFixed(3), want: w, ok: false, wh: 0, trim: false, cd: 0 }));
    b = { id, kind, st: 'come', t: 0, x, y: world.hgt(x, z), z, h, segs, head: { ok: false }, stun: 0, pat: T.patience };
  } else if (kind === 'matriarch') {
    const M = K(world).matriarch, x = clamp(B.x + side * 10, -half + 4, half - 4), z = Math.min(B.z + M.ahead, world.route.length - 4);
    b = { id, kind, st: 'come', t: 0, x, y: M.alt, z, h: Math.PI, a: Math.atan2(x - B.x, z - B.z), r: M.circle[0], dive: 0, dt: M.dive.every, got: 0, shoo: 0, pat: M.patience };
    for (let i = 0; i < M.riders; i++) {   // her riders fan out round her, hungry
      const a = i / M.riders * TAU, s = api.spawn(S, world, x + Math.sin(a) * 5, z + Math.cos(a) * 5, { kind: 'duskwing', crowd: 'boss', need: range(S, 18, 34) });
      s.rider = n;
    }
  } else return null;
  X.list.push(b); X.said[kind] = 'here';
  ev.push({ type: 'boss', kind, bid: id, x: +b.x.toFixed(1), z: +b.z.toFixed(1) });
  return b;
}

// rumours and arrivals along the route
function schedule(S, world, ev, api) {
  const X = S.bosses, B = S.beetle, BK = K(world), nearTown = B.z > world.route.town.z - world.content.balance.crowds.notWithin;
  for (const e of BK.list) {
    const st = X.said[e.kind]; if (st && st !== 'rumour') continue;
    const z = progressZ(world, bossAt(world, e));
    if (!st && B.z >= z - BK.rumour && B.z < z) {
      if (blocked(S, world, e.kind)) continue;
      const w = bossWants(world, e.kind); X.said[e.kind] = 'rumour';
      ev.push({ type: 'bossRumour', kind: e.kind, want: w.want, top: w.top, x: 0, z: +z.toFixed(1) });
    }
    if (B.z < z) continue;
    if (e.kind === 'hollow') {   // the core walks Old Hollow in; just note it has come
      if (S.spirits.some(s => s.kind === 'hollow' && s.crowd === 'boss')) X.said.hollow = 'here';
      continue;
    }
    if (nearTown) continue;
    if (blocked(S, world, e.kind)) { X.said[e.kind] = 'skip'; continue; }
    makeBoss(S, world, e.kind, ev, api);
  }
}

// ---------------------------------------------------------------- paying out
function win(S, world, b, kind, ev, api) {
  const R = K(world).reward[kind] || {};
  if (R.glow) api.addGlow(S, R.glow, 'boss');
  if (R.pebbles) addPebbles(S, R.pebbles, 'boss', ev);
  if (R.growth) addGrowth(S, world, R.growth, 'boss', ev);
  const gift = R.gift ? toPantry(S, world, R.gift[0], R.gift[1]) : 0;
  S.bosses.said[kind] = 'won';
  ev.push({ type: 'bossWon', kind, bid: b?.id ?? null, glow: R.glow || 0, pebbles: R.pebbles || 0, growth: R.growth || 0, gift: gift ? R.gift[0] : null, n: gift });
}
function gone(S, b, why, ev) { b.st = 'leave'; b.t = 0; S.bosses.said[b.kind] = 'gone'; ev.push({ type: 'bossGone', kind: b.kind, bid: b.id, why }); }

// ---------------------------------------------------------------- Thornback
const moveTo = (o, tx, tz, step) => { const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz); if (d > 1e-4) { const m = Math.min(d, step); o.x += dx / d * m; o.z += dz / d * m; } return d; };
// where each part sits wrapped round the cafe: the head in front of it, the body down its left flank (the window,
// on the right, stays clear)
export function coilSpot(S, world, i) {
  const T = K(world).thornback, B = S.beetle, a = B.h + i * T.gap / T.coil.r;
  return { x: B.x + Math.sin(a) * T.coil.r, z: B.z + Math.cos(a) * T.coil.r };
}
function stepThornback(S, world, b, dt, ev, api) {
  const T = K(world).thornback, B = S.beetle;
  b.stun = Math.max(0, b.stun - dt);
  for (const s of b.segs) s.cd = Math.max(0, s.cd - dt);
  const sp = T.speed * (b.stun > 0 ? 0.15 : 1);
  if (b.st === 'come') {
    const tx = B.x, tz = B.z, hx = b.x, hz = b.z;
    const d = moveTo(b, tx, tz, sp * dt); if (d > 0.01) b.h = Math.atan2(b.x - hx, b.z - hz) || b.h;
    follow(b, T.gap);
    if (d < T.coil.at) {
      b.st = 'coil'; b.t = 0; ev.push({ type: 'bossCoil', bid: b.id });
      for (let k = 0; k < T.sprigs.n; k++) {   // Thornrose sprouts where it coils
        const a = rand(S) * TAU, r = range(S, ...T.sprigs.r);
        S.bosses.sprigs.push({ x: +(B.x + Math.sin(a) * r).toFixed(2), z: +(B.z + Math.cos(a) * r).toFixed(2), t: T.sprigs.life, ing: T.head.topping });
      }
    } else if (b.t > T.chase) gone(S, b, 'lost', ev);
    return;
  }
  if (b.st === 'coil') {
    const c0 = coilSpot(S, world, 0); moveTo(b, c0.x, c0.z, sp * 2 * dt); b.h += angDiff(b.h, B.h + Math.PI / 2) * Math.min(1, dt * 3);
    b.segs.forEach((s, i) => { const c = coilSpot(S, world, i + 1); moveTo(s, c.x, c.z, sp * 2 * dt); });
    const hungry = b.segs.filter(s => !s.ok).length;
    if (b.stun <= 0 && hungry) api.addGlow(S, -T.squeeze * hungry * dt, 'losses');
    if (hungry === 0 && b.head.ok) { win(S, world, b, 'thornback', ev, api); b.st = 'leave'; b.t = 0; return; }
    b.pat -= dt;
    if (b.pat <= 0) {   // it gives up: the hungry segments split off as feral thornlings
      for (const s of b.segs) if (!s.ok) { const o = api.spawn(S, world, s.x, s.z, { kind: 'spirit', crowd: 'boss', need: 5, want: s.want }); o.state = 'feral'; o.thornling = 1; s.ok = true; s.split = true; }
      gone(S, b, 'split', ev);
    }
    return;
  }
  // leaving: it crawls off away from the cafe and is gone after a while
  const ax = b.x - B.x, az = b.z - B.z, d = Math.hypot(ax, az) || 1;
  const hx = b.x, hz = b.z; moveTo(b, b.x + ax / d * 5, b.z + az / d * 5, T.speed * dt); b.h = Math.atan2(b.x - hx, b.z - hz) || b.h;
  follow(b, T.gap);
  if (b.t > 14) S.bosses.list.splice(S.bosses.list.indexOf(b), 1);
}
// each segment trails the one before it at `gap`
function follow(b, gap) {
  let px = b.x, pz = b.z;
  for (const s of b.segs) { const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz) || 1; if (d > gap) { s.x = px + dx / d * gap; s.z = pz + dz / d * gap; } px = s.x; pz = s.z; }
}
// a drink lands at (x, z): the nearest part in reach that wants it drinks it
function thornLanded(S, world, b, pr, ev) {
  if (b.st === 'leave') return false;
  const T = K(world).thornback, white = pr.i === world.content.whiteAmmo, parts = [{ x: b.x, z: b.z, head: true }, ...b.segs];
  let best = null, bd = T.hitR, any = false;
  parts.forEach((o, k) => {
    const d = Math.hypot(o.x - pr.tx, o.z - pr.tz); if (d > T.hitR) return; any = true;
    const takes = k === 0 ? !b.head.ok && !white && pr.i === drinkIndex(world, T.head.want) : !o.ok && (white || o.want === pr.i);
    if (takes && d <= bd) { bd = d; best = k; }
  });
  if (!any) return false;
  if (best === null) { ev.push({ type: 'bossRefused', bid: b.id, by: pr.by }); return true; }
  if (best === 0) {
    if (!topped(S, world, pr, T.head.topping)) { ev.push({ type: 'bossNeeds', bid: b.id, ing: T.head.topping, by: pr.by, bar: hasBar(world) }); return true; }
    b.head.ok = true; ev.push({ type: 'bossServed', bid: b.id, kind: b.kind, part: 0, i: pr.i, by: pr.by, left: left(b) });
    return true;
  }
  const s = b.segs[best - 1];
  if (white) whiteSeg(world, b, best, pr.by, ev); else { s.ok = true; ev.push({ type: 'bossServed', bid: b.id, kind: b.kind, part: best, i: pr.i, by: pr.by, left: left(b) }); }
  return true;
}
const left = b => b.kind === 'thornback' ? b.segs.filter(s => !s.ok).length + (b.head.ok ? 0 : 1) : 0;
function whiteSeg(world, b, part, by, ev) {
  const s = b.segs[part - 1], T = K(world).thornback; if (!s || s.ok) return;
  s.wh++;
  if (s.wh >= T.whiteHits) { s.ok = true; ev.push({ type: 'bossServed', bid: b.id, kind: b.kind, part, i: world.content.whiteAmmo, by, left: left(b) }); }
  else ev.push({ type: 'bossWhite', bid: b.id, part, hits: s.wh, of: T.whiteHits, by });
}

// ---------------------------------------------------------------- Lantern Matriarch
// how lit the cafe is: 0 open, 1 shut, 2 resting (dark)
const lightOf = S => (S.rest?.on ? 2 : S.cafe.open ? 0 : 1);
export const matriarchLow = (world, b) => b.st === 'settle' || (b.st === 'circle' && b.y < K(world).matriarch.alt * 0.45);
function stepMatriarch(S, world, b, dt, ev, api) {
  const M = K(world).matriarch, B = S.beetle, L = lightOf(S);
  const fly = (tx, ty, tz, k = 1) => { const hx = b.x, hz = b.z; moveTo(b, tx, tz, M.speed * k * dt); b.y += (ty - b.y) * Math.min(1, dt * 2.5); if (Math.hypot(b.x - hx, b.z - hz) > 1e-3) b.h = Math.atan2(b.x - hx, b.z - hz); };
  if (b.st === 'come' || b.st === 'circle') {
    b.r += (M.circle[L] - b.r) * Math.min(1, dt * 0.6);
    let r = b.r, y = M.alt;
    if (b.st === 'circle') {
      b.a += M.turn * dt * (L === 2 ? 0.6 : 1);
      if (b.dive > 0) { b.dive = Math.max(0, b.dive - dt); const low = Math.sin(Math.PI * (1 - b.dive / M.dive.time)); r = b.r - (b.r - M.dive.r) * low; y = M.alt - (M.alt - M.dive.alt) * low; }
      else if ((b.dt -= dt) <= 0) { b.dt = M.dive.every; b.dive = M.dive.time; ev.push({ type: 'bossDive', bid: b.id }); }
      if (M.siphon[L] > 0) api.addGlow(S, -M.siphon[L] * dt, 'losses');
      b.pat -= dt;
      if (b.pat <= 0) { b.st = 'settle'; b.t = 0; ev.push({ type: 'bossSettle', bid: b.id }); return; }
    }
    const tx = B.x + Math.sin(b.a) * r, tz = B.z + Math.cos(b.a) * r;
    fly(tx, y, tz, b.st === 'come' ? 1 : 2.5);
    if (b.st === 'come' && Math.hypot(tx - b.x, tz - b.z) < 2) { b.st = 'circle'; b.t = 0; }
    return;
  }
  if (b.st === 'settle') {   // on the shell, drinking hard
    fly(B.x, B.y + (S.cafe.stats?.shellTop ?? world.cafe?.shellTop ?? 2.4) + 0.4, B.z, 2);
    api.addGlow(S, -M.settle.siphon * dt, 'losses');
    return;
  }
  // leaving: up and away
  fly(b.x + Math.sin(b.h) * 10, M.alt * 2, b.z + Math.cos(b.h) * 10);
  if (b.t > 8) S.bosses.list.splice(S.bosses.list.indexOf(b), 1);
}
function mothLanded(S, world, b, pr, ev, api) {
  const M = K(world).matriarch;
  if (!matriarchLow(world, b) || Math.hypot(b.x - pr.tx, b.z - pr.tz) > M.catchR) return false;
  if (pr.i === world.content.whiteAmmo) { if (b.st === 'settle') shoo(S, world, b, pr.by, ev); else ev.push({ type: 'bossRefused', bid: b.id, by: pr.by }); return true; }
  if (pr.i !== drinkIndex(world, M.want)) { ev.push({ type: 'bossRefused', bid: b.id, by: pr.by }); return true; }
  if (!topped(S, world, pr, M.topping)) { ev.push({ type: 'bossNeeds', bid: b.id, ing: M.topping, by: pr.by, bar: hasBar(world) }); return true; }
  b.got++; ev.push({ type: 'bossServed', bid: b.id, kind: b.kind, part: 0, i: pr.i, by: pr.by, left: M.servings - b.got });
  if (b.got >= M.servings) { win(S, world, b, 'matriarch', ev, api); b.st = 'leave'; b.t = 0; }
  return true;
}
function shoo(S, world, b, by, ev) {
  const M = K(world).matriarch; b.shoo++;
  ev.push({ type: 'bossShoo', bid: b.id, n: b.shoo, of: M.settle.shoo, by });
  if (b.shoo >= M.settle.shoo) gone(S, b, 'shooed', ev);
}

// ---------------------------------------------------------------- each tick
export function stepBosses(S, world, dt, ev, api) {
  const X = S.bosses; if (!X || !K(world)) return;
  schedule(S, world, ev, api);
  for (const b of [...X.list]) { b.t += dt; if (b.kind === 'thornback') stepThornback(S, world, b, dt, ev, api); else stepMatriarch(S, world, b, dt, ev, api); }
  for (let i = X.sprigs.length - 1; i >= 0; i--) if ((X.sprigs[i].t -= dt) <= 0) X.sprigs.splice(i, 1);
  // Old Hollow served full pays its boss reward; a Matriarch rider served full drops Starmoth dust
  for (const s of S.spirits) {
    if (s.state !== 'content') continue;
    if (s.kind === 'hollow' && s.crowd === 'boss' && !s.bossPaid) { s.bossPaid = 1; win(S, world, null, 'hollow', ev, api); }
    if (s.rider && !s.dusted) { s.dusted = 1; const n = toPantry(S, world, K(world).matriarch.topping, K(world).matriarch.riderDust); ev.push({ type: 'riderDust', sid: s.id, n }); }
  }
}
// a foraging avatar walking over a sprig picks it up into its pack
function pickSprigs(S, world, p, ev) {
  const X = S.bosses; if (!X?.sprigs.length || !p.av || !forages(world, p.av.kind)) return;
  const F = world.content.balance.forage;
  for (let i = X.sprigs.length - 1; i >= 0; i--) {
    const sp = X.sprigs[i]; if (Math.hypot(sp.x - p.av.x, sp.z - p.av.z) > F.pickReach) continue;
    p.pack ??= []; if (p.pack.length >= packSize(S, world, p.id)) { if (!p.sprigFullSaid) { ev.push({ type: 'packFull', pid: p.id }); p.sprigFullSaid = 1; } return; }
    const g = ingIndex(world, sp.ing); if (g < 0) continue;
    p.pack.push(g); X.sprigs.splice(i, 1); delete p.sprigFullSaid;
    ev.push({ type: 'sprigPicked', pid: p.id, ing: g, n: p.pack.length, x: sp.x, z: sp.z });
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'bosses', version: 1, order: 58, live: true,
  init: () => newBosses(),
  step: stepBosses,
  commands: {
    bossCall: { doc: "kind: 'thornback' | 'matriarch': bring that boss now (a tester's button on ?dev pages, sim/bosses.js)",
      run(S, world, p, c, ev, api) { if (!S.bosses || !['thornback', 'matriarch'].includes(c.kind) || S.bosses.list.some(b => b.kind === c.kind && b.st !== 'leave')) return; makeBoss(S, world, c.kind, ev, api); } },
  },
  // Thornback coiled round the cafe holds it still
  hold: S => !!S.bosses?.list.some(b => b.kind === 'thornback' && b.st === 'coil'),
  // a drink landing on a boss (sim.js land)
  landed(S, world, pr, ev, api) {
    let hit = false;
    for (const b of S.bosses?.list || []) hit = (b.kind === 'thornback' ? thornLanded(S, world, b, pr, ev) : mothLanded(S, world, b, pr, ev, api)) || hit;
    return hit;
  },
  targets(S, world, av, R, A, out) {   // Thornback's head and segments; the Matriarch while she is down low
    for (const b of S.bosses?.list || []) {
      if (b.st === 'leave') continue;
      if (b.kind === 'thornback') {
        const parts = [{ x: b.x, z: b.z, ok: b.head.ok }, ...b.segs];
        parts.forEach((o, k) => { if (o.ok && k) return; if (Math.abs(o.x - av.x) > R || Math.abs(o.z - av.z) > R) return; out.push({ id: b.id + ':' + k, x: o.x, y: world.hgt(o.x, o.z), z: o.z, r: k ? 0.55 : 0.7, h: k ? 0.5 : 0.7 }); });
      } else if (matriarchLow(world, b) && Math.abs(b.x - av.x) <= R && Math.abs(b.z - av.z) <= R) out.push({ id: b.id + ':0', x: b.x, y: b.y - 0.6, z: b.z, r: 1.1, h: 0.6 });
    }
  },
  // a Waiter hit on a boss part: on Thornback's body a white hit, and the mace trims (stun, and a sprig the first
  // time); the settled Matriarch is shooed
  hit(S, world, e, p, ev) {
    const q = partOf(S, e.id); if (!q) return false;
    const { b, part } = q;
    if (b.st === 'leave') return 'silent';
    if (b.kind === 'matriarch') { if (b.st === 'settle') shoo(S, world, b, p.id, ev); else ev.push({ type: 'bossRefused', bid: b.id, by: p.id }); return true; }
    const T = K(world).thornback, s = part ? b.segs[part - 1] : null;
    if ((e.by === 'mace' || e.by === 'tail') && (!s || s.cd <= 0)) {   // the Beast's tail ball trims like the mace
      b.stun = Math.max(b.stun, T.trim.stun); let sprig = false;
      if (s) { s.cd = T.trim.cd; if (!s.trim) { s.trim = true; sprig = true; S.bosses.sprigs.push({ x: +(s.x + (s.x - S.beetle.x) * 0.5).toFixed(2), z: +(s.z + (s.z - S.beetle.z) * 0.5).toFixed(2), t: T.sprigs.life, ing: T.head.topping }); } }
      ev.push({ type: 'bossTrim', bid: b.id, part, by: p.id, sprig });
    }
    if (s) for (let k = e.power >= 1.4 ? 2 : 1; k > 0 && !s.ok; k--) whiteSeg(world, b, part, p.id, ev);
    return true;
  },
  avatarStepped: (S, world, p, ev) => pickSprigs(S, world, p, ev),
};
