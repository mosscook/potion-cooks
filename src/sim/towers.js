// The Bird's towers (Moss, 2026-12-23). Each player who flies has one of each kind, no more; until they are dropped
// they are pupae: little winged seeds that fly along with the Bird. Dropped, a seed spins down like a maple key, takes
// root and opens into its tower. The claw picks a tower up again (sim/claw.js) and it is a seed once more.
//
//   kettle   squirts white brew at the nearest patrons that want something, a white-brew hit each, one shot of its tank
//   net      a fractal net on low posts: whoever walks in under it is held there until it is picked up (or chewed to
//            bits). They can be served, calmed and hit while they are held
//   beacon   a map marker: a beam of light everyone outside sees, on the Map too, where it clears the fog round it. The
//            Navigator walks toward it when the family has set no markers
//   scout    floats off ahead on its own for a while, picking its way to where the Map is still dark and clearing the
//            fog as it goes; then it hovers where it got to, in a soft halo, until someone fetches it
//
// Which kinds a player has, and how strong, are their level stats (content/levels.js: a rank is a level, 1 to 3). A run
// starts with a token for the first one, free (sim/levels.js towerToken).
//
// Ferals chew a kettle, a net or a beacon that is nearer than the cafe. A broken one stops working until the Bird's
// potion splashes it (which also mends and refills any tower: sim/sleepy.js), or the claw takes it home, where the seed
// needs a while to mend. When the cafe has gone on without a tower, it flies back to its Bird as a seed by itself.
//
// State (JSON-safe):
//   S.towers = [{ id, kind, by, lvl, x, y, z, h, fall, y0, open, hp, tank, cd, broken, ... }]   the ones that are out
//     by: whose; y: the ground (a scout: where it floats); h: which way it was heading; fall: seconds until it lands,
//     from height y0; open: seconds until it has opened up; tank, cd: a kettle's shots and seconds to the next;
//     met: a beacon the cafe has reached; left: seconds a scout still has to scout
//   S.seeds = { pid: { kind: seconds } }   seeds still mending
//   s.net on a patron: the net that holds it (sim.js holds it still)
// The api from sim.js (see sim/features.js): whiteHit(S, world, s, by, ev), addGlow.
// Pure: plain data in, plain data out, no three.js or DOM.
import { clamp, angDiff } from './math.js';
import { flying, refusesWhite } from './patrons.js';
import { rankOf } from './levels.js';
import { reveal, isSeen } from './map.js';
import { isBird } from './bird.js';
import { spotNear } from './traps.js';
import { spotMines } from './mines.js';

export const TOWER_KINDS = ['kettle', 'net', 'beacon', 'scout'];
const T = world => world.content.balance.towers;
export const towerStat = (world, t, key) => { const v = T(world).kinds[t.kind][key]; return Array.isArray(v) ? v[t.lvl - 1] : v; };
export const towerUp = t => !t.broken && !(t.fall > 0) && !(t.open > 0);   // standing, open and working

// a player's tower of one kind: { st: 'locked' (no rank yet) | 'ready' | 'mend' (t: seconds) | 'out' (tower), lvl }
export function seedOf(S, pid, kind) {
  const lvl = rankOf(S, pid, kind); if (!lvl) return { st: 'locked', lvl: 0 };
  const tower = (S.towers || []).find(t => t.by === pid && t.kind === kind); if (tower) return { st: 'out', lvl, tower };
  const t = S.seeds?.[pid]?.[kind] || 0; return t > 0 ? { st: 'mend', lvl, t } : { st: 'ready', lvl };
}

// why a tower can't take root at (x, z), or null when it can (a scout never lands)
export function spotProblem(S, world, x, z, kind = 'kettle') {
  const B = T(world), b = S.beetle;
  if (kind === 'scout') return null;
  if (Math.hypot(x - b.x, z - b.z) < B.minFromCafe) return 'spot';
  if (S.towers.some(t => t.kind !== 'scout' && Math.hypot(t.x - x, t.z - z) < B.spacing)) return 'spot';
  if ((world.colliders || []).some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) return 'spot';
  if (Math.abs(x) > world.route.halfWidth - 2) return 'spot';
  if (world.creekBand(z) > 0.3 && !world.onLog(x, z)) return 'spot';   // not in the creek
  return null;
}

// the 'tower' command: p's Bird lets go of its seed of this kind
export function dropTower(S, world, p, kind, ev) {
  if (!isBird(p) || !TOWER_KINDS.includes(kind)) return null;
  const av = p.av, B = T(world), no = why => { ev.push({ type: 'towerNo', why, kind, pid: p.id }); return null; };
  const seed = seedOf(S, p.id, kind); if (seed.st !== 'ready') return no(seed.st);
  if (av.perch) return no('spot');
  const x = +(av.x + (av.vx || 0) * B.drift).toFixed(2), z = +(av.z + (av.vz || 0) * B.drift).toFixed(2), gy = world.hgt(x, z);
  const why = spotProblem(S, world, x, z, kind); if (why) return no(why);
  const t = { id: S.nextId++, kind, by: p.id, lvl: seed.lvl, x, y: +gy.toFixed(2), z, h: +av.heading.toFixed(3), fall: 0, y0: +av.y.toFixed(2), open: B.open, hp: 0, tank: 0, cd: 0, broken: false };
  t.hp = towerStat(world, t, 'hp'); if (kind === 'kettle') t.tank = towerStat(world, t, 'tank');
  if (kind === 'scout') { t.y = t.y0; t.left = towerStat(world, t, 'time'); t.h0 = t.h; }
  else t.fall = +clamp((av.y - gy) / B.sink, ...B.falls).toFixed(3);
  S.towers.push(t);
  ev.push({ type: 'towerDrop', id: t.id, kind, lvl: t.lvl, x, z, y0: t.y0, T: t.fall, pid: p.id });
  return t;
}

const letGo = (S, id) => { for (const s of S.spirits) if (s.net === id) delete s.net; };
// tower t goes back to being a seed. why: 'claw' (picked up, by pid), 'far' (the cafe went on without it), 'gone' (its player left)
export function pickUp(S, world, t, ev, pid = null, why = 'claw') {
  const i = S.towers.indexOf(t); if (i < 0) return false;
  S.towers.splice(i, 1); letGo(S, t.id);
  if (why !== 'gone') { const m = T(world).mend; (S.seeds[t.by] ||= {})[t.kind] = t.broken ? m.broken : why === 'claw' ? m.home : 0; }
  ev.push({ type: 'towerBack', id: t.id, kind: t.kind, lvl: t.lvl, x: t.x, y: t.y, z: t.z, why, broken: t.broken, pid: pid ?? t.by });
  return true;
}
// a potion splashed it: whole again, and full (sim/sleepy.js). true if that did anything
export function soakTower(S, world, t, ev, by = null) {
  if (t.fall > 0 || t.kind === 'scout') return false;
  const hp = towerStat(world, t, 'hp'), tank = t.kind === 'kettle' ? towerStat(world, t, 'tank') : 0;
  if (!t.broken && t.hp >= hp && t.tank >= tank) return false;
  if (t.broken) t.open = T(world).open;
  Object.assign(t, { hp, tank, broken: false });
  ev.push({ type: 'towerSoaked', id: t.id, kind: t.kind, x: t.x, z: t.z, by }); return true;
}

// the tower a feral spirit goes for: its nearest standing one that is closer than the cafe (dB) and within its chase
// range; or null (nobody reaches a scout)
export function feralTower(S, s, dB, chase) {
  let best = null, bd = Math.min(dB, chase);
  for (const t of S.towers) { if (t.broken || t.kind === 'scout' || t.fall > 0) continue; const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < bd) { bd = d; best = t; } }
  return best;
}
// a feral's bite on a tower
export function hitTower(S, world, t, s, dmg, ev) {
  t.hp = Math.max(0, t.hp - dmg);
  ev.push({ type: 'towerHit', id: t.id, sid: s.id, dmg, x: t.x, z: t.z });
  if (t.hp <= 0 && !t.broken) { t.broken = true; letGo(S, t.id); ev.push({ type: 'towerBroken', id: t.id, kind: t.kind, x: t.x, z: t.z, pid: t.by }); }
}

// the beacon the Navigator should walk to: the nearest the cafe hasn't reached, or null
export function beaconGoal(S) {
  let best = null, bd = Infinity;
  for (const t of S.towers || []) if (t.kind === 'beacon' && !t.met && towerUp(t)) { const d = Math.hypot(t.x - S.beetle.x, t.z - S.beetle.z); if (d < bd) { bd = d; best = t; } }
  return best ? { x: best.x, z: best.z, id: best.id } : null;
}

const WANTS = new Set(['crave', 'feral', 'wait', 'impatient']), LOOSE = new Set(['wander', 'crave', 'feral']);
// each tick, before the spirits move
export function stepTowers(S, world, dt, ev, api) {
  const B = T(world), b = S.beetle;
  for (const mine of Object.values(S.seeds)) for (const k in mine) if ((mine[k] -= dt) <= 0) delete mine[k];
  for (let i = S.towers.length - 1; i >= 0; i--) {   // left behind by the cafe, or by its player
    const t = S.towers[i], behind = b.z - t.z, far = Math.hypot(t.x - b.x, t.z - b.z);
    if (!S.players[t.by]) pickUp(S, world, t, ev, null, 'gone');
    else if (t.kind === 'kettle' || t.kind === 'net' ? far > B.packDist : behind > B.packDist || far > B.farDist) pickUp(S, world, t, ev, null, 'far');
  }
  for (const s of S.spirits) if (s.net && (s.state === 'content' || s.state === 'leave' || !S.towers.some(t => t.id === s.net && !t.broken))) delete s.net;
  if (S.phase !== 'play') return;
  for (const t of S.towers) {
    const lvl = rankOf(S, t.by, t.kind);   // an upgrade reaches a tower that is already out
    if (lvl > t.lvl) { const hp = towerStat(world, t, 'hp'); t.lvl = lvl; t.hp += towerStat(world, t, 'hp') - hp; if (t.kind === 'beacon') t.lit = 0; }
    if (t.kind === 'scout') { stepScout(S, world, t, dt, ev); continue; }
    if (t.fall > 0) { t.fall = Math.max(0, t.fall - dt); if (!t.fall) ev.push({ type: 'towerRooted', id: t.id, kind: t.kind, x: t.x, z: t.z }); continue; }
    if (t.broken) continue;
    if (t.open > 0) { t.open = Math.max(0, t.open - dt); continue; }
    STEP[t.kind](S, world, t, dt, ev, api);
  }
}
const STEP = {
  // a squirt every `every` seconds at its `targets` nearest wanting patrons in range, one shot of the tank each time
  kettle(S, world, t, dt, ev, api) {
    t.cd -= dt; if (t.cd > 0 || t.tank <= 0) return;
    const range = towerStat(world, t, 'range'), near = [];
    for (const s of S.spirits) {
      if (s.decor || !WANTS.has(s.state) || refusesWhite(world, s) || flying(s)) continue;
      const d = Math.hypot(s.x - t.x, s.z - t.z); if (d < range) near.push([d, s]);
    }
    if (!near.length) return;
    near.sort((a, c) => a[0] - c[0] || a[1].id - c[1].id);
    const hit = near.slice(0, towerStat(world, t, 'targets')).map(([, s]) => s);
    t.tank--; t.cd = towerStat(world, t, 'every');
    ev.push({ type: 'towerMist', id: t.id, x: t.x, z: t.z, sids: hit.map(s => s.id) });
    for (const s of hit) api.whiteHit(S, world, s, 'tower', ev);
  },
  // whoever is in under it is held (as many as it has room for)
  net(S, world, t, dt, ev) {
    const r = towerStat(world, t, 'radius'), room = towerStat(world, t, 'holds'), skip = T(world).kinds.net.skip || [];
    let n = 0; for (const s of S.spirits) if (s.net === t.id) n++;
    for (const s of S.spirits) {
      if (n >= room) break;
      if (s.net || s.decor || !LOOSE.has(s.state) || flying(s) || skip.includes(s.kind) || Math.hypot(s.x - t.x, s.z - t.z) > r) continue;
      s.net = t.id; s.cling = 0; s.vx = s.vz = 0; n++;
      ev.push({ type: 'netCaught', id: t.id, sid: s.id, x: s.x, z: s.z, n, room });
    }
  },
  // the fog round it lifts, with the traps and mines there; the cafe reaching it, it has done its job (it stays lit)
  beacon(S, world, t, dt, ev) {
    if (!t.lit) { t.lit = 1; const r = towerStat(world, t, 'sight'); if (S.map) reveal(S, world, t.x, t.z, r); spotNear(S, world, t.x, t.z, r, t.by, ev); spotMines(S, world, t.x, t.z, r, t.by, ev); }
    if (!t.met && Math.hypot(t.x - S.beetle.x, t.z - S.beetle.z) < T(world).kinds.beacon.met) { t.met = 1; ev.push({ type: 'beaconMet', id: t.id, x: t.x, z: t.z }); }
  },
};

// A scout's wayfinding: every so often it looks a few ways ahead of it, scores each by how much of the Map is still
// dark along it (and by keeping to the way it was sent), and swings toward the best.
export function scoutHeading(S, world, t) {
  const C = T(world).kinds.scout, R = world.route, sight = towerStat(world, t, 'sight'); let best = t.h, bs = -Infinity;
  for (let k = 0; k < C.looks; k++) {
    const a = t.h + (k - (C.looks - 1) / 2) * C.fan / (C.looks - 1) * 2, sx = Math.sin(a), sz = Math.cos(a), px = -sz, pz = sx;
    let sc = Math.cos(angDiff(t.h0 ?? t.h, a)) * C.straight + Math.cos(angDiff(t.h, a)) * 0.6;
    for (let d = 4; d <= C.ahead; d += 3) for (let w = -1; w <= 1; w++) {
      const x = t.x + sx * d + px * w * sight * 0.55, z = t.z + sz * d + pz * w * sight * 0.55;
      if (Math.abs(x) > R.halfWidth || z < 0 || z > R.length) sc -= w ? 0.6 : 2;   // (off the map: no way through there)
      else if (S.map && !isSeen(S, world, x, z)) sc += 1;
    }
    if (sc > bs + 1e-9) { bs = sc; best = a; }
  }
  return best;
}
function stepScout(S, world, t, dt, ev) {
  const C = T(world).kinds.scout, B = S.beetle;
  t.open = Math.max(0, t.open - dt);
  const want = world.hgt(t.x, t.z) + C.height; t.y += (want - t.y) * (1 - Math.exp(-1.6 * dt));
  if (!(t.left > 0)) return;
  t.left = Math.max(0, t.left - dt);
  if ((t.cd -= dt) <= 0) { t.cd = C.think; t.to = +scoutHeading(S, world, t).toFixed(3); }
  t.h += clamp(angDiff(t.h, t.to ?? t.h), -C.turn * dt, C.turn * dt);
  const sp = towerStat(world, t, 'speed') * Math.min(1, t.left / 1.5), L = world.content.avatars.overseer.leash;
  let x = t.x + Math.sin(t.h) * sp * dt, z = t.z + Math.cos(t.h) * sp * dt; const d = Math.hypot(x - B.x, z - B.z);
  if (d > L) { x = B.x + (x - B.x) / d * L; z = B.z + (z - B.z) / d * L; }   // never past where its Bird could fetch it
  t.x = clamp(x, 2 - world.route.halfWidth, world.route.halfWidth - 2); t.z = clamp(z, 2, world.route.length - 2);
  const r = towerStat(world, t, 'sight'); if (S.map) reveal(S, world, t.x, t.z, r); spotNear(S, world, t.x, t.z, r * 0.7, t.by, ev); spotMines(S, world, t.x, t.z, r * 0.7, t.by, ev);
  if (!t.left) ev.push({ type: 'scoutDone', id: t.id, x: t.x, z: t.z, pid: t.by });
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (ferals going for a tower, feralTower / hitTower, are part of the spirits' step in sim.js)
export const feature = {
  id: 'towers', version: 2, order: 25,
  init(world, S) { S.seeds = {}; return []; },
  step: (S, world, dt, ev, api) => stepTowers(S, world, dt, ev, api),
  commands: {
    tower: { doc: "kind: 'kettle' | 'net' | 'beacon' | 'scout': the Bird drops that tower's seed, if it has it with it (sim/towers.js)",
      run: (S, world, p, c, ev) => dropTower(S, world, p, c.kind, ev) },
  },
};
