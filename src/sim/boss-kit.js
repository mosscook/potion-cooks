// The boss kit (Moss 2026-12-20; design: the "Boss framework" doc, https://claude.ai/artifact/Xpox81rGtHnnHDTuR2uBwK).
// One engine for every boss written as data (content/boss-kit.js) or rolled by the generator (sim/boss-gen.js). It
// knows verbs, not bosses:
//
//   A boss comes out of the trees with phases in order. Each phase puts focus points on its body (candles on the
//   antlers, roots in the ground, a lantern hidden in the chest, a thirsty maw...), and each focus point opens to its
//   keys: an air seat hovering by it, a ground avatar standing by it or hitting it, a drink or white shots landing
//   on it, a sleepy brew splash. While a phase lasts its pressures work on the cafe (siphon Glow, hold it still,
//   stomp rings that the Steer can dodge, which makes it stagger) and its ecosystem lives round it (brood: small
//   patrons that relight focus points while they are hungry and drop the boss's topping when served; sprouts: the
//   topping growing round its feet). All focus points open: the phase pays and the next begins; the last one pays
//   the gift too. Out of patience, the boss wanders off; cleared phases are already paid.
//
// Old Wickhorn (content/boss-kit.js bosses.wickhorn) is the first boss on it. Thornback, Old Hollow and the Lantern
// Matriarch still run on their own rules (sim/bosses.js).
//
//   S.bosskit  { n (bosses made, for ids), said: { [boss id]: 'rumour' | 'here' | 'won' | 'gone' | 'skip' }, list }
//   boss       { id ('K' + n), def (a named boss's id) | gen ({ seed, at } for a rolled one), np (people in the room
//                when it came), st: come | fight | leave, ph (phase), t, pt (seconds in this phase), x, y, z, h,
//                a (its angle round the cafe), f: [{ p (progress to need), seen }] (this phase's focus points),
//                stomp: null | { x, z, t, r }, stag (seconds of stagger left), next: { stomp, brood, relight }, far }
//   brood      spirits with s.kit = the boss's id (s.kitDrop once its drop has fallen)
//
// Events: bossRumour { kind, name, want, top, x, z }, boss { kind, name, bid, x, z }, kitPhase { bid, ph, id, name },
//         kitWork { bid, k, p, need, by } (a hit or a drink counted), kitOpen { bid, k, look, by }, kitSpotted { bid, k,
//         by }, kitRelit { bid, k }, kitStompWarn { bid, x, z, r, t }, kitStomp { bid, hit, x, z }, kitDrop { sid, ing,
//         x, z }, kitPaid { bid, ph, glow, pebbles, growth }, bossNeeds { bid, ing, by, bar }, bossRefused { bid, by },
//         bossWon { kind, name, bid, glow, pebbles, growth, gift, n }, bossGone { kind, name, bid, why: tired | lost }
// Waiter target ids: 'K<n>:<k>' (k = the focus point in this phase).
// Commands: devBossKit { id } (a named boss) or { seed, at } (a rolled one): bring it now (?dev panel).
//
// Pure: plain data in, plain data out, no three.js or DOM. Randomness comes from the state's generator.
import { clamp, angDiff } from './math.js';
import { rand, range, pick } from './rng.js';
import { addGrowth, addPebbles, stationLocked } from './growth.js';
import { pantryCount, newPantry } from './forage.js';
import { hasBar } from './bar.js';
import { camouflaged } from './beast.js';
import { towerUp } from './towers.js';
import { sprout } from './bosses.js';
import { rollBoss, seatsOf } from './boss-gen.js';

const K = world => world.content.balance.bosskit;
const TAU = Math.PI * 2;
const r2 = v => Math.round(v * 100) / 100;
const drinkIndex = (world, id) => world.content.drinks.findIndex(d => d.id === id);
const ingIndex = (world, id) => (world.content.ingredients || []).findIndex(g => g.id === id);
const progressZ = (world, at) => world.route.start.z + at * (world.route.town.z - world.route.start.z);

// ---------------------------------------------------------------- reading a boss
const rolled = new WeakMap();   // world -> Map(seed/at -> def): a rolled boss is made once per world
export function defOf(world, b) {
  if (b.def) return K(world).bosses[b.def] || null;
  if (!b.gen) return null;
  let m = rolled.get(world); if (!m) rolled.set(world, m = new Map());
  const key = b.gen.seed + '/' + b.gen.at; if (!m.has(key)) m.set(key, rollBoss(world, b.gen));
  return m.get(key);
}
export const phaseOf = (world, b) => defOf(world, b)?.phases[b.ph] || null;
export const kitById = (S, id) => S.bosskit?.list.find(b => b.id === id) || null;
// a focus point's look and keys (the look's defaults, then the focus point's own)
export function focusOf(world, f) { const L = K(world).looks[f.look] || {}; return { look: f.look, slot: L.slot, seat: f.seat || L.seat, hidden: !!L.hidden, relight: !!L.relight, need: f.need ?? 1, keys: { ...L.keys, ...f.keys } }; }
// how much harder the keys are for np people in the room (content: scale)
export const scaleFor = (world, np) => { const s = K(world).scale; return s[clamp((np | 0) - 1, 0, s.length - 1)]; };
// where focus point k of the phase sits in the world: { x, y, z }
export function focusAt(world, b, k, out = {}) {
  const def = defOf(world, b), ph = def?.phases[b.ph], f = ph?.foci[k]; if (!f) return null;
  const F = focusOf(world, f), body = K(world).bodies[def.body], at = body.slots[F.slot]?.[f.i] || [0, 2, 0], s = def.size || 1;
  const sink = ph.stance?.mode === 'kneel' && F.slot !== 'hooves' ? body.kneel : 0;
  const lx = at[0] * s, ly = at[1] * s - sink, lz = at[2] * s, c = Math.cos(b.h), sn = Math.sin(b.h);
  out.x = b.x + lx * c + lz * sn; out.y = b.y + ly; out.z = b.z - lx * sn + lz * c;
  return out;
}
// what a boss wants brewed: { bid, kind, name, i (drink), ing (topping index) }
function wantOf(world, b) { const d = defOf(world, b); return d && { bid: b.id, kind: b.def || 'wild', name: d.name, i: drinkIndex(world, d.drink), ing: ingIndex(world, d.topping) }; }
// does this boss still want a special (some phase to come, or this one, has a focus point that drinks one)?
const wantsSpecial = (world, b) => { const d = defOf(world, b); return !!d && b.st !== 'leave' && d.phases.slice(b.ph).some(ph => ph.foci.some(f => focusOf(world, f).keys.serve)); };
// the Bar's tickets for kit bosses (sim/bar.js, game/bar-ui.js): brew their special ahead of time
export function kitTickets(S, world) { return (S.bosskit?.list || []).filter(b => wantsSpecial(world, b)).map(b => wantOf(world, b)).filter(t => t.i >= 0 && t.ing >= 0); }
export function kitOrder(S, world, bid) { const b = kitById(S, bid); return b && wantsSpecial(world, b) ? kitTickets(S, world).find(t => t.bid === bid) || null : null; }
// which seats this phase gives a job (the coverage rule, boss-gen.js)
export const phaseSeats = (world, b) => { const ph = phaseOf(world, b); return ph ? seatsOf(world, ph) : new Set(); };

export const newBossKit = () => ({ n: 0, said: {}, list: [] });

// ---------------------------------------------------------------- making one
function makeKitBoss(S, world, src, ev) {
  const B = S.beetle, KK = K(world), X = S.bosskit, half = world.route.halfWidth, n = ++X.n, id = 'K' + n, side = rand(S) < 0.5 ? -1 : 1;
  const b = { id, ...(src.def ? { def: src.def } : { gen: { seed: src.seed | 0, at: r2(src.at ?? 0.5) } }), np: Math.max(1, Object.keys(S.players).length),
    st: 'come', ph: 0, t: 0, pt: 0, x: 0, y: 0, z: 0, h: 0, a: 0, f: [], stomp: null, stag: 0, next: { stomp: 0, brood: 0, relight: 0 }, far: 0 };
  const def = defOf(world, b); if (!def) { X.n--; return null; }
  b.x = r2(clamp(B.x + side * KK.side, -half + 4, half - 4)); b.z = r2(Math.min(B.z + KK.ahead, world.route.length - 4)); b.y = world.hgt(b.x, b.z);
  b.h = Math.atan2(B.x - b.x, B.z - b.z); b.a = Math.atan2(b.x - B.x, b.z - B.z);
  X.list.push(b); X.said[src.def || 'wild'] = 'here';
  ev.push({ type: 'boss', kind: src.def || 'wild', name: def.name, bid: id, x: b.x, z: b.z });
  return b;
}

// ---------------------------------------------------------------- phases
function startPhase(S, world, b, ph, ev) {
  const def = defOf(world, b), P = def.phases[ph]; b.ph = ph; b.pt = 0; b.stomp = null;
  b.f = P.foci.map(f => ({ p: 0, seen: !focusOf(world, f).hidden }));
  b.next = { stomp: P.pressure?.stomp ? P.pressure.stomp.every * 0.6 : 0, brood: 1.5, relight: P.eco?.brood?.relight ?? 0 };
  const sp = P.eco?.sprouts;
  if (sp) for (let k = 0; k < sp.n; k++) { const a = rand(S) * TAU, r = Array.isArray(sp.r) ? range(S, ...sp.r) : sp.r * range(S, 0.75, 1.25); sprout(S, b.x + Math.sin(a) * r, b.z + Math.cos(a) * r, def.topping, sp.life); }
  ev.push({ type: 'kitPhase', bid: b.id, ph, id: P.id, name: P.name });
}
function pay(S, world, R, ev, api) {
  if (!R) return;
  if (R.glow) api.addGlow(S, R.glow, 'boss');
  if (R.pebbles) addPebbles(S, R.pebbles, 'boss', ev);
  if (R.growth) addGrowth(S, world, R.growth, 'boss', ev);
}
function clearPhase(S, world, b, ev, api) {
  const def = defOf(world, b), P = def.phases[b.ph];
  pay(S, world, P.reward, ev, api);
  ev.push({ type: 'kitPaid', bid: b.id, ph: b.ph, glow: P.reward?.glow || 0, pebbles: P.reward?.pebbles || 0, growth: P.reward?.growth || 0 });
  if (b.ph + 1 < def.phases.length) { startPhase(S, world, b, b.ph + 1, ev); return; }
  const gift = def.gift ? toPantry(S, world, def.gift[0], def.gift[1]) : 0, tot = k => def.phases.reduce((a, p) => a + (p.reward?.[k] || 0), 0);
  S.bosskit.said[b.def || 'wild'] = 'won'; b.st = 'leave'; b.t = 0; b.stomp = null;
  ev.push({ type: 'bossWon', kind: b.def || 'wild', name: def.name, bid: b.id, glow: tot('glow'), pebbles: tot('pebbles'), growth: tot('growth'), gift: gift ? def.gift[0] : null, n: gift });
}
function gone(S, world, b, why, ev) {
  if (b.st === 'leave') return;
  b.st = 'leave'; b.t = 0; b.stomp = null; S.bosskit.said[b.def || 'wild'] = 'gone';
  ev.push({ type: 'bossGone', kind: b.def || 'wild', name: defOf(world, b)?.name, bid: b.id, why });
}
const pantryMax = (S, world) => S.cafe.stats?.pantry ?? world.content.balance.forage?.pantry ?? 24;
function toPantry(S, world, id, n) {
  const k = ingIndex(world, id); if (k < 0 || n <= 0) return 0;
  S.cafe.pantry ??= newPantry(world); let put = 0;
  while (put < n && pantryCount(S) < pantryMax(S, world)) { S.cafe.pantry[k]++; put++; }
  return put;
}

// ---------------------------------------------------------------- working a focus point
// add `amt` (a share of its need) to focus point k; a staggered boss takes double
function work(S, world, b, k, amt, by, ev, say = true) {
  const f = b.f[k], P = phaseOf(world, b); if (!f || !P || b.st !== 'fight') return;
  const F = focusOf(world, P.foci[k]); if (f.p >= F.need) return;
  f.p = Math.min(F.need, f.p + amt * (b.stag > 0 ? 2 : 1));
  if (f.p >= F.need - 1e-6) { f.p = F.need; ev.push({ type: 'kitOpen', bid: b.id, k, look: F.look, by }); }
  else { f.p = Math.round(f.p * 1000) / 1000; if (say) ev.push({ type: 'kitWork', bid: b.id, k, p: f.p, need: F.need, by }); }
}
const isOpen = (world, b, k) => { const P = phaseOf(world, b); return !P || b.f[k].p >= focusOf(world, P.foci[k]).need; };
// a key's amount for this family (seconds, hits, shots), scaled by the people in the room when it came
const keyN = (world, b, v) => Math.max(0.5, v * scaleFor(world, b.np));

// air seats (the Bird, a Kite flyer) and ground avatars (the Beast, the Waiter) out there now
function presences(S) {
  const air = [], ground = [];
  for (const p of Object.values(S.players)) {
    const av = p.av; if (!av) continue;
    if (p.mode === 'kite' || (p.mode === 'exit' && av.kind === 'overseer')) air.push({ p, av });
    else if (p.mode === 'exit' && (av.kind === 'beast' || av.kind === 'waiter')) ground.push({ p, av });
  }
  return { air, ground };
}
const at = {};
function stepVerbs(S, world, b, dt, ev) {
  const P = phaseOf(world, b), KK = K(world), { air, ground } = presences(S);
  const marks = (S.towers || []).filter(t => t.kind === 'beacon' && towerUp(t)), splashes = ev.filter(e => e.type === 'sleepySplash');
  P.foci.forEach((fd, k) => {
    const f = b.f[k]; if (isOpen(world, b, k)) return;
    const F = focusOf(world, fd); focusAt(world, b, k, at);
    const near = (o, r) => Math.hypot(o.x - at.x, o.z - at.z) <= r;
    if (!f.seen) {   // a hidden one: an air seat close by, a camouflaged Beast closer, or a beacon beside it shows it
      const by = air.find(o => near(o.av, KK.spot.air))?.p.id ?? ground.find(o => o.av.kind === 'beast' && camouflaged(o.av) && near(o.av, KK.spot.camo))?.p.id
        ?? (marks.some(m => near(m, KK.spot.mark)) ? 'mark' : null);
      if (by == null) return;
      f.seen = true; ev.push({ type: 'kitSpotted', bid: b.id, k, by });
    }
    if (F.keys.soothe) for (const e of splashes) if (near(e, KK.reach.soothe)) work(S, world, b, k, 1 / keyN(world, b, F.keys.soothe), e.by, ev);
  });
  // hovering and standing: each air seat or ground avatar works the one focus point nearest it (in reach)
  const work1 = (list, key, R) => { for (const o of list) {
    let best = -1, bd = R;
    P.foci.forEach((fd, k) => { if (isOpen(world, b, k) || !b.f[k].seen || !focusOf(world, fd).keys[key]) return; focusAt(world, b, k, at); const d = Math.hypot(o.av.x - at.x, o.av.z - at.z); if (d <= bd) { bd = d; best = k; } });
    if (best >= 0) work(S, world, b, best, dt / keyN(world, b, focusOf(world, P.foci[best]).keys[key]), o.p.id, ev, false);
  } };
  work1(air, 'hover', KK.reach.air); work1(ground, 'stand', KK.reach.ground);
}

// ---------------------------------------------------------------- moving
const moveTo = (o, tx, tz, step) => { const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz); if (d > 1e-4) { const m = Math.min(d, step); o.x += dx / d * m; o.z += dz / d * m; } return d; };
function stance(S, world, b, dt) {
  const B = S.beetle, def = defOf(world, b), body = K(world).bodies[def.body], P = phaseOf(world, b), st = P?.stance || { mode: 'stand', r: 12 }, half = world.route.halfWidth;
  if (st.mode === 'circle') b.a += (st.turn || 0.05) * dt;
  else b.a += angDiff(b.a, Math.atan2(b.x - B.x, b.z - B.z));   // keep its bearing from the cafe
  const r = st.mode === 'kneel' ? null : (st.r ?? 12);
  if (r !== null) {
    const tx = clamp(B.x + Math.sin(b.a) * r, -half + 3, half - 3), tz = B.z + Math.cos(b.a) * r;
    moveTo(b, tx, tz, body.speed * (b.stag > 0 ? 0.3 : 1) * dt);
  }
  b.x = r2(b.x); b.z = r2(b.z); b.y = world.hgt(b.x, b.z);
  b.h += angDiff(b.h, Math.atan2(B.x - b.x, B.z - b.z)) * Math.min(1, dt * 2);
}

// ---------------------------------------------------------------- pressures and ecosystem
function pressures(S, world, b, dt, ev, api) {
  const P = phaseOf(world, b), B = S.beetle, Q = P.pressure || {};
  const closed = b.f.filter((_, k) => !isOpen(world, b, k)).length;
  if (Q.siphon && closed) api.addGlow(S, -Q.siphon * closed * dt, 'losses');
  const st = Q.stomp; if (!st) return;
  if (b.stomp) {
    b.stomp.t -= dt; if (b.stomp.t > 0) return;
    const hit = Math.hypot(B.x - b.stomp.x, B.z - b.stomp.z) < b.stomp.r;
    if (hit) { api.addGlow(S, -st.hit, 'losses'); if (S.cafe.rack?.length) S.cafe.rack.splice(pick(S, S.cafe.rack.length), 1); }
    else b.stag = K(world).dodge.stagger;
    ev.push({ type: 'kitStomp', bid: b.id, hit, x: b.stomp.x, z: b.stomp.z });
    b.stomp = null; b.next.stomp = st.every;
    return;
  }
  if ((b.next.stomp -= dt) <= 0) {
    b.stomp = { x: r2(B.x), z: r2(B.z), t: st.warn, r: st.r };
    ev.push({ type: 'kitStompWarn', bid: b.id, x: b.stomp.x, z: b.stomp.z, r: st.r, t: st.warn });
  }
}
const hungry = s => s.state !== 'content' && s.state !== 'leave' && !s.decor;
function ecosystem(S, world, b, dt, ev, api) {
  const P = phaseOf(world, b), br = P.eco?.brood; if (!br) return;
  const mine = S.spirits.filter(s => s.kit === b.id && hungry(s));
  if ((b.next.brood -= dt) <= 0) {
    b.next.brood = br.every;
    if (mine.length < br.max) {
      const B = S.beetle, d = Math.hypot(B.x - b.x, B.z - b.z) || 1, k = 2.5 + rand(S) * 1.5;
      const s = api.spawn(S, world, b.x + (B.x - b.x) / d * k + range(S, -1, 1), b.z + (B.z - b.z) / d * k + range(S, -1, 1), { kind: br.kind, crowd: 'boss', need: br.need });
      s.kit = b.id;
    }
  }
  if (!mine.length) { b.next.relight = br.relight; return; }
  if ((b.next.relight -= dt) > 0) return;
  b.next.relight = br.relight;
  const k = P.foci.findIndex((f, i) => focusOf(world, f).relight && isOpen(world, b, i));
  if (k >= 0) { b.f[k].p = 0; ev.push({ type: 'kitRelit', bid: b.id, k }); }
}
// brood served full drop the boss's topping where they stand (even after the boss has gone)
function drops(S, world, ev) {
  for (const s of S.spirits) {
    if (!s.kit || s.kitDrop || s.state !== 'content') continue;
    s.kitDrop = 1;
    const b = kitById(S, s.kit), def = b && defOf(world, b), br = def?.phases.find(p => p.eco?.brood)?.eco.brood;
    const ing = br?.drop || def?.topping; if (!ing) continue;
    sprout(S, s.x, s.z, ing, 60); ev.push({ type: 'kitDrop', sid: s.id, ing, x: r2(s.x), z: r2(s.z) });
  }
}

// ---------------------------------------------------------------- the road: rumours and arrivals
function schedule(S, world, ev) {
  const X = S.bosskit, B = S.beetle, KK = K(world), nearTown = B.z > world.route.town.z - world.content.balance.crowds.notWithin;
  const entries = [...KK.list.map(e => ({ key: e.id, def: e.id, at: e.at })), ...(KK.wild?.on ? [{ key: 'wild', wild: true, at: KK.wild.at }] : [])];
  for (const e of entries) {
    const st = X.said[e.key]; if (st && st !== 'rumour') continue;
    const z = progressZ(world, e.at), locked = stationLocked(S, 'launch');
    if (!st && B.z >= z - KK.rumour && B.z < z && !locked) {
      X.said[e.key] = 'rumour';
      const def = e.def ? KK.bosses[e.def] : null;
      ev.push({ type: 'bossRumour', kind: e.key, name: def?.name || 'Something wild', want: def?.drink ?? null, top: def?.topping ?? null, x: 0, z: r2(z) });
    }
    if (B.z < z || nearTown) continue;
    if (locked) { X.said[e.key] = 'skip'; continue; }
    makeKitBoss(S, world, e.def ? { def: e.def } : { seed: 1 + pick(S, 1e6), at: e.at }, ev);
  }
}

// ---------------------------------------------------------------- each tick
export function stepBossKit(S, world, dt, ev, api) {
  const X = S.bosskit; if (!X || !K(world)) return;
  schedule(S, world, ev);
  const B = S.beetle;
  for (const b of [...X.list]) {
    b.t += dt;
    if (b.st === 'leave') {   // it walks off away from the cafe
      const ax = b.x - B.x, az = b.z - B.z, d = Math.hypot(ax, az) || 1, body = K(world).bodies[defOf(world, b)?.body] || { speed: 2 };
      moveTo(b, b.x + ax / d * 5, b.z + az / d * 5, body.speed * dt); b.x = r2(b.x); b.z = r2(b.z); b.y = world.hgt(b.x, b.z);
      b.h += angDiff(b.h, Math.atan2(ax, az)) * Math.min(1, dt * 2);
      if (b.t > K(world).leave) X.list.splice(X.list.indexOf(b), 1);
      continue;
    }
    stance(S, world, b, dt);
    const d = Math.hypot(B.x - b.x, B.z - b.z);
    if (b.st === 'come') {
      if (d < (phaseOf(world, b)?.stance?.r ?? 12) + 3 || b.t > 25) { b.st = 'fight'; startPhase(S, world, b, 0, ev); }
      continue;
    }
    b.stag = Math.max(0, b.stag - dt); b.pt += dt;
    b.far = d > K(world).chase ? b.far + dt : 0;
    if (b.far > K(world).lost) { gone(S, world, b, 'lost', ev); continue; }
    if (b.pt > phaseOf(world, b).patience) { gone(S, world, b, 'tired', ev); continue; }
    stepVerbs(S, world, b, dt, ev);
    if (b.f.every((_, k) => isOpen(world, b, k))) { clearPhase(S, world, b, ev, api); continue; }
    pressures(S, world, b, dt, ev, api);
    ecosystem(S, world, b, dt, ev, api);
  }
  drops(S, world, ev);
}

// ---------------------------------------------------------------- hooks
// the focus point a Waiter target id names ('K2:3') -> { b, k } or null
export function kitPart(S, id) {
  if (typeof id !== 'string' || id[0] !== 'K') return null;
  const [bid, k] = id.split(':'), b = kitById(S, bid); return b && b.f[+k] ? { b, k: +k } : null;
}
// a launched drink landing near a focus point that drinks or takes white
function landed(S, world, pr, ev) {
  let any = false;
  for (const b of S.bosskit?.list || []) {
    if (b.st !== 'fight') continue;
    const P = phaseOf(world, b), def = defOf(world, b), white = pr.i === world.content.whiteAmmo, mine = pr.i === drinkIndex(world, def.drink);
    let best = -1, bd = K(world).reach.land, near = false;
    P.foci.forEach((fd, k) => {
      if (isOpen(world, b, k) || !b.f[k].seen) return;
      const F = focusOf(world, fd); if (!F.keys.white && !F.keys.serve) return;
      focusAt(world, b, k, at); const dd = Math.hypot(at.x - pr.tx, at.z - pr.tz); if (dd > K(world).reach.land) return;
      near = true;
      if (((white && F.keys.white) || (!white && mine && F.keys.serve)) && dd <= bd) { bd = dd; best = k; }
    });
    if (!near) continue;
    any = true;
    if (best < 0) { ev.push({ type: 'bossRefused', bid: b.id, by: pr.by }); continue; }
    const F = focusOf(world, P.foci[best]);
    if (white) { work(S, world, b, best, 1 / keyN(world, b, F.keys.white), pr.by, ev); continue; }
    const topped = hasBar(world) ? pr.sp === ingIndex(world, def.topping) : takeFromPantry(S, world, def.topping);
    const amt = topped ? F.keys.serve.special : F.keys.serve.plain;
    if (!amt) { ev.push({ type: 'bossNeeds', bid: b.id, ing: def.topping, by: pr.by, bar: hasBar(world) }); continue; }
    work(S, world, b, best, amt, pr.by, ev);
  }
  return any;
}
function takeFromPantry(S, world, id) { const k = ingIndex(world, id), P = S.cafe.pantry; if (k < 0 || !P || !(P[k] > 0)) return false; P[k]--; return true; }

export const feature = {
  id: 'bosskit', version: 1, order: 58.2, live: true,   // after the old bosses (58) and the sleepy brew drops (32), before traps (59)
  init: () => newBossKit(),
  step: stepBossKit,
  commands: {
    devBossKit: { doc: "id: a named kit boss (content/boss-kit.js bosses), or seed (+ at 0..1): a rolled one: bring it now (?dev panel, sim/boss-kit.js)", frozen: true,
      run(S, world, p, c, ev) {
        if (!S.bosskit) return;
        const src = typeof c.id === 'string' ? (K(world).bosses[c.id] ? { def: c.id } : null) : Number.isFinite(c.seed) ? { seed: c.seed | 0, at: clamp(+c.at || 0.7, 0, 1) } : null;
        if (!src || S.bosskit.list.some(b => b.st !== 'leave')) return;
        const b = makeKitBoss(S, world, src, ev);
        if (b) ev.push({ type: 'devDone', what: 'boss', name: defOf(world, b).name });
      } },
  },
  // roots in the ground hold the cafe still
  hold(S, world) {
    return (S.bosskit?.list || []).some(b => { if (b.st !== 'fight') return false; const P = phaseOf(world, b), look = P?.pressure?.hold; return !!look && P.foci.some((f, k) => f.look === look && !isOpen(world, b, k)); });
  },
  landed: (S, world, pr, ev) => landed(S, world, pr, ev),
  // every closed, seen focus point the Waiter (or the Beast's tail) can hit
  targets(S, world, av, R, A, out) {
    for (const b of S.bosskit?.list || []) {
      if (b.st !== 'fight') continue;
      const P = phaseOf(world, b);
      P.foci.forEach((fd, k) => {
        if (isOpen(world, b, k) || !b.f[k].seen || !focusOf(world, fd).keys.hit) return;
        focusAt(world, b, k, at); if (Math.abs(at.x - av.x) > R || Math.abs(at.z - av.z) > R) return;
        out.push({ id: b.id + ':' + k, x: at.x, y: at.y - 0.35, z: at.z, r: 0.6, h: 0.7 });
      });
    }
  },
  hit(S, world, e, p, ev) {
    const q = kitPart(S, e.id); if (!q) return false;
    const { b, k } = q; if (b.st !== 'fight' || isOpen(world, b, k)) return 'silent';
    const F = focusOf(world, phaseOf(world, b).foci[k]), H = F.keys.hit;
    if (!H || !H.by.includes(e.by)) { ev.push({ type: 'bossRefused', bid: b.id, by: p.id }); return true; }
    const n = e.hits ?? (e.power >= 1.4 ? 2 : 1);
    work(S, world, b, k, n / keyN(world, b, H.n), p.id, ev);
    return true;
  },
};
