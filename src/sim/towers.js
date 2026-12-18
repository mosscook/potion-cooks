// Towers: what the Overseer drops around the stopped cafe (Moss, 2026-12-16; numbers in balance.towers).
//
//   Sprinkler  a small stone golem with a spout: mists white brew at the nearest spirits that want something. Each mist
//              is a white-brew hit (3 satisfy a spirit, like the mace or the launcher) and uses one shot of its tank.
//   Snare      a spittlebug's foam patch: spirits wading through it slow right down.
//   Lure       a glowworm lantern on a bent stalk, the decoy: ferals within its pull go for it first, even when the
//              cafe or another tower is nearer, and each bite on it calms them a little (any tower bite does).
//   Glowcap    a mushroom that ripens Glow into the cafe's sac while the cafe stands in its light: an investment that
//              pays back over time (its payback arc fills with the Glow it has ripened).
//
// The Overseer works the ground straight under it: build drops a new tower there (or one from the kit), pour drops a
// dose of brew into the tower under it (repairs it, else refills its tank, else works toward the next level), salvage
// takes it apart for part of what went into it. Ferals chew a tower that is nearer than the cafe; a broken tower stops
// working but stays put until a pour repairs it. When the beetle drives on, towers left behind fold into the kit with
// their levels and drop again for free: building and pouring cost Glow, keeping does not.
//
// State (JSON-safe): S.towers = [{ id, kind, x, z, lvl, xp, hp, tank, cd, spent, earned, broken }], S.kit = [{ kind, lvl }].
// spent = Glow put in (build + pours), earned = tips from spirits it satisfied (a glowcap: the Glow it ripened): the
// payback ring in the view.
// hooks (the api from sim.js, see sim/features.js): addGlow(S, v, why), whiteHit(S, world, s, by, ev).
import { flying, refusesWhite } from './patrons.js';

export const TOWER_KINDS = ['sprinkler', 'snare', 'lure', 'glowcap'];
const T = world => world.content.balance.towers;
export const towerStat = (world, t, key) => { const v = T(world).kinds[t.kind][key]; return Array.isArray(v) ? v[t.lvl - 1] : v; };

// the tower under (x, z) within the Overseer's reach, or null
export function towerUnder(S, world, x, z) {
  let best = null, bd = T(world).reach;
  for (const t of S.towers) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } }
  return best;
}
// why a new tower can't stand at (x, z), or null when it can
export function spotProblem(S, world, x, z) {
  const B = T(world), b = S.beetle;
  if (S.towers.length >= B.max) return 'max';
  if (Math.hypot(x - b.x, z - b.z) < B.minFromCafe) return 'spot';
  if (S.towers.some(t => Math.hypot(t.x - x, t.z - z) < B.spacing)) return 'spot';
  if ((world.colliders || []).some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.6)) return 'spot';
  if (Math.abs(x) > world.route.halfWidth - 2) return 'spot';
  if (world.creekBand(z) > 0.3 && !world.onLog(x, z)) return 'spot';   // not in the creek
  return null;
}
// what building `kind` would cost right now: free from the kit, else its price
export const buildCost = (S, world, kind) => S.kit.some(k => k.kind === kind) ? 0 : T(world).kinds[kind].cost;

function newTower(S, world, kind, lvl, x, z) {
  const t = { id: S.nextId++, kind, x: +x.toFixed(2), z: +z.toFixed(2), lvl, xp: 0, hp: 0, tank: 0, cd: kind === 'glowcap' ? towerStat(world, { kind, lvl }, 'every') : 0, spent: 0, earned: 0, broken: false };
  t.hp = towerStat(world, t, 'hp'); if (kind === 'sprinkler') t.tank = towerStat(world, t, 'tank');
  return t;
}

// the 'tower' command: { act: 'build', kind } | { act: 'pour' } | { act: 'salvage' }, at the ground under p's Overseer
export function towerCommand(S, world, p, c, ev, hooks) {
  const av = p.av; if (p.mode !== 'exit' || !av || av.kind !== 'overseer') return;
  const B = T(world), x = av.x, z = av.z, no = why => ev.push({ type: 'towerNo', why, pid: p.id });
  if (av.form === 'glide') { no('form'); return; }   // only the UFO form works the ground (sim/overseer.js)
  if (c.act === 'build') {
    if (!TOWER_KINDS.includes(c.kind) || !B.kinds[c.kind]) return;
    const why = spotProblem(S, world, x, z); if (why) { no(why); return; }
    const k = S.kit.reduce((best, it, i) => it.kind === c.kind && (best < 0 || it.lvl > S.kit[best].lvl) ? i : best, -1);
    let t;
    if (k >= 0) { t = newTower(S, world, c.kind, S.kit[k].lvl, x, z); t.spent = S.kit[k].spent || 0; t.earned = S.kit[k].earned || 0; S.kit.splice(k, 1); }
    else {
      const cost = B.kinds[c.kind].cost; if (S.cafe.glow < cost + B.minGlowAfter) { no('glow'); return; }
      hooks.addGlow(S, -cost, 'towers'); t = newTower(S, world, c.kind, 1, x, z); t.spent = cost;
    }
    S.towers.push(t);
    ev.push({ type: 'towerBuilt', id: t.id, kind: t.kind, lvl: t.lvl, x: t.x, z: t.z, kit: k >= 0, pid: p.id });
    return;
  }
  const t = towerUnder(S, world, x, z); if (!t) { no('none'); return; }
  if (c.act === 'salvage') {
    const back = Math.floor(t.spent * B.salvage); hooks.addGlow(S, back, 'salvage');
    S.towers.splice(S.towers.indexOf(t), 1);
    ev.push({ type: 'towerSalvaged', id: t.id, kind: t.kind, x: t.x, z: t.z, back, pid: p.id });
    return;
  }
  if (c.act === 'pour') {
    const hpMax = towerStat(world, t, 'hp'), tankMax = t.kind === 'sprinkler' ? towerStat(world, t, 'tank') : 0;
    let what;
    if (t.broken || t.hp < hpMax) what = 'repair';
    else if (t.tank < tankMax) what = 'refill';
    else if (t.lvl < 3) what = 'xp';
    else { no('full'); return; }
    if (S.cafe.glow < B.pour.glow + B.minGlowAfter) { no('glow'); return; }
    hooks.addGlow(S, -B.pour.glow, 'towers'); t.spent += B.pour.glow;
    if (what === 'repair') { t.hp = Math.min(hpMax, t.hp + B.pour.repair); if (t.hp > 0) t.broken = false; }
    else if (what === 'refill') t.tank = tankMax;
    else if (++t.xp >= B.ups[t.lvl - 1]) {   // the next level: tougher, and full again
      t.lvl++; t.xp = 0; what = 'up'; t.hp = towerStat(world, t, 'hp'); if (t.kind === 'sprinkler') t.tank = towerStat(world, t, 'tank');
    }
    ev.push({ type: 'towerPour', id: t.id, kind: t.kind, what, lvl: t.lvl, xp: t.xp, x: t.x, z: t.z, pid: p.id });
  }
}

// the tower a feral spirit goes for: the nearest standing lure whose pull reaches it, else its nearest standing tower
// that is closer than the cafe (dB) and within its chase range; or null
export function feralTower(S, s, dB, chase, world) {
  let best = null, bd = Infinity;
  if (world) for (const t of S.towers) {
    if (t.broken || t.kind !== 'lure') continue;
    const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < towerStat(world, t, 'pull') && d < bd) { bd = d; best = t; }
  }
  if (best) return best;
  bd = Math.min(dB, chase);
  for (const t of S.towers) { if (t.broken) continue; const d = Math.hypot(t.x - s.x, t.z - s.z); if (d < bd) { bd = d; best = t; } }
  return best;
}
// a feral's bite on a tower
export function hitTower(S, world, t, s, dmg, ev) {
  t.hp = Math.max(0, t.hp - dmg);
  ev.push({ type: 'towerHit', id: t.id, sid: s.id, dmg, x: t.x, z: t.z });
  if (t.hp <= 0 && !t.broken) { t.broken = true; ev.push({ type: 'towerBroken', id: t.id, kind: t.kind, x: t.x, z: t.z }); }
}

const WANTS = new Set(['crave', 'feral', 'wait', 'impatient']);
// each tick, before the spirits move: towers left behind fold into the kit, snares mark who wades in them, glowcaps
// ripen, sprinklers mist
export function stepTowers(S, world, dt, ev, hooks) {
  const B = T(world), b = S.beetle, live = S.phase === 'play';
  for (let i = S.towers.length - 1; i >= 0; i--) {
    const t = S.towers[i];
    if (Math.hypot(t.x - b.x, t.z - b.z) > B.packDist) {
      S.kit.push({ kind: t.kind, lvl: t.lvl, spent: t.spent, earned: t.earned }); S.towers.splice(i, 1);
      ev.push({ type: 'towerPacked', id: t.id, kind: t.kind, lvl: t.lvl, x: t.x, z: t.z });
    }
  }
  for (const s of S.spirits) if (s.snared) s.snared = 0;
  if (!live || !S.towers.length) return;
  for (const t of S.towers) {
    if (t.broken) continue;
    if (t.kind === 'snare') {
      const r = towerStat(world, t, 'radius'), k = towerStat(world, t, 'slow');
      for (const s of S.spirits) if (!s.decor && !flying(s) && s.state !== 'content' && s.state !== 'leave' && Math.hypot(s.x - t.x, s.z - t.z) < r) s.snared = k;
      continue;
    }
    if (t.kind === 'lure') continue;   // it just stands there glowing: the ferals come to it (feralTower)
    if (t.kind === 'glowcap') {        // ripens while the cafe stands in its light (not in the Lantern Glade, where the night waits)
      if (S.glade?.in || Math.hypot(t.x - b.x, t.z - b.z) > towerStat(world, t, 'light')) continue;
      t.cd -= dt; if (t.cd > 0) continue;
      t.cd = towerStat(world, t, 'every');
      const before = S.cafe.glow; hooks.addGlow(S, towerStat(world, t, 'glow'), 'glowcap');
      const got = S.cafe.glow - before; t.earned = +(t.earned + got).toFixed(2);
      if (got > 0) ev.push({ type: 'glowcapRipe', id: t.id, x: t.x, z: t.z, glow: +got.toFixed(2) });
      continue;
    }
    // sprinkler: a mist every `every` seconds at its `targets` nearest wanting spirits in range, one tank shot a mist
    t.cd -= dt;
    if (t.cd > 0 || t.tank <= 0) continue;
    const range = towerStat(world, t, 'range'), n = towerStat(world, t, 'targets'), near = [];
    for (const s of S.spirits) {
      if (s.decor || !WANTS.has(s.state) || refusesWhite(world, s) || (s.kind === 'duskwing' && s.alt > 0.5)) continue;
      const d = Math.hypot(s.x - t.x, s.z - t.z); if (d < range) near.push([d, s]);
    }
    if (!near.length) continue;
    near.sort((a, c) => a[0] - c[0] || a[1].id - c[1].id);
    const hit = near.slice(0, n).map(([, s]) => s);
    t.tank--; t.cd = towerStat(world, t, 'every');
    ev.push({ type: 'towerMist', id: t.id, x: t.x, z: t.z, sids: hit.map(s => s.id) });
    const tip = world.content.balance.launch.white.tip;
    for (const s of hit) { const was = s.state; hooks.whiteHit(S, world, s, 'tower', ev); if (was !== 'content' && s.state === 'content') t.earned += tip; }
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (ferals going for a tower, feralTower / hitTower, are part of the spirits' step in sim.js)
export const feature = {
  id: 'towers', version: 1, order: 25,
  init(world, S) { S.kit = []; return []; },
  step: (S, world, dt, ev, api) => stepTowers(S, world, dt, ev, api),
  commands: {
    tower: { doc: "act: 'build' (kind: 'sprinkler' | 'snare' | 'lure' | 'glowcap') | 'pour' | 'salvage': the Overseer works the ground straight under it (sim/towers.js)",
      run: (S, world, p, c, ev, api) => towerCommand(S, world, p, c, ev, api) },
  },
};
