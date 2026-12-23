// Spirit levels (Moss, 2026-12-17): everything the team does in a run adds to one shared XP bar; each time it fills,
// every player gains a level and a point, and each player spends their own points on their own stats (Swift, Pockets,
// Keen, Spark, Hands: content/levels.js). Levels start fresh every run (Moss's pick): the cafe's evolutions
// (sim/growth.js) are the lasting growth, levels are this run's build. A player who joins mid-run is at the team's
// level at once, with all its points to spend.
//
//   S.levels  { xp (toward the next level), lvl (the team's level, from 1), by: { pid: { stat id: ranks } } }
//
// A registered feature (sim/features.js): it steps after Growth (order 91) and reads this tick's events for XP.
// Commands: train { stat }: spend one of your points on a rank of that stat (works while paused too); devLevel (testers).
// Events: levelUp { lvl, pts } (the whole team), trained { pid, stat, rank }.
//
// Where the stats bite (each asks this file, by player):
//   swift, keen, spark: levelCfg() below, on the avatar's numbers (sim.js stepOutside, sim/bird.js, sim/beast.js camo)
//   keen: the fog a Beast uncovers (sim/map.js) · pockets: pack slots (sim/forage.js packSize)
//   kettle, net, beacon, scout: the Bird's towers, a rank a level (sim/towers.js) · carry: its claw lifts players (sim/claw.js)
//   hands: the launcher's reload (sim.js fire) and the brewing windows (sim/brew.js newBrew ease)
//
// Pure: plain data in, plain data out, no three.js or DOM.

const L = world => world.content.balance.levels;
export const statDef = (world, id) => L(world)?.stats.find(s => s.id === id) || null;

export function newLevels() { return { xp: 0, lvl: 1, by: {} }; }
// XP from level n to n + 1
export function levelNeed(world, n) { const N = L(world).need; return N.first + N.step * Math.max(0, n - 1); }
// ranks a player owns in a stat, and the points they have left to spend
export const rankOf = (S, pid, id) => S.levels?.by?.[pid]?.[id] | 0;
export const pointsSpent = (S, pid) => Object.values(S.levels?.by?.[pid] || {}).reduce((a, v) => a + (v | 0), 0);
export const pointsLeft = (S, world, pid) => S.levels ? Math.max(0, (S.levels.lvl - 1) * L(world).perLevel - pointsSpent(S, pid) + (towerToken(S, world, pid) ? 0 : 1)) : 0;
// the Bird's first tower is free: a run starts with one token for it (Moss, 2026-12-23), spent on the first rank a
// player takes in any tower stat (kind: 'tower'). true while they still have it
export const towerToken = (S, world, pid) => !!S.levels && !L(world).stats.some(d => d.kind === 'tower' && rankOf(S, pid, d.id) > 0);
// may this player take a rank of stat id now? null, or why not: 'none' (no such stat), 'max', 'level' (the team's level
// is too low for it: needs), 'points'
export function trainProblem(S, world, pid, id) {
  const d = statDef(world, id); if (!S.levels || !d) return 'none';
  if (rankOf(S, pid, id) >= d.max) return 'max';
  if (S.levels.lvl < (d.needs || 0)) return 'level';
  return pointsLeft(S, world, pid) > 0 || (d.kind === 'tower' && towerToken(S, world, pid)) ? null : 'points';
}
// what a player's ranks in stat id add up to (ranks x per): a share for the x stats, slots for pockets
export const statBonus = (S, world, pid, id) => { const d = statDef(world, id); return d ? rankOf(S, pid, id) * d.per : 0; };

// a player's avatar numbers with their stats on (the content's cfg itself when they have none that touch it)
export function levelCfg(S, world, p, cfg) {
  if (!S.levels || !p) return cfg;
  const sw = statBonus(S, world, p.id, 'swift'), kn = statBonus(S, world, p.id, 'keen'), sp = statBonus(S, world, p.id, 'spark');
  if (!sw && !kn && !sp) return cfg;
  const out = { ...cfg };
  if (sw) {
    if (cfg.speedCurve) out.speedScale = (cfg.speedScale ?? 1) * (1 + sw);   // the Beast and the Waiter run faster
    else { out.maxSpeed = cfg.maxSpeed * (1 + sw); out.accel = cfg.accel * (1 + sw); }   // the Bird flies faster
  }
  if (kn && cfg.lock) out.lock = { ...cfg.lock, range: cfg.lock.range * (1 + kn), lose: cfg.lock.lose * (1 + kn) };
  if (sp && cfg.brew) out.brew = { ...cfg.brew, regen: cfg.brew.regen * (1 + sp) };
  if (sp && cfg.camo) out.camo = { ...cfg.camo, recharge: cfg.camo.recharge / (1 + sp) };
  if (sp && cfg.orb) out.orb = { ...cfg.orb, reload: cfg.orb.reload / (1 + sp) };   // the Beast's rolling orb reloads sooner (sim/orb.js)
  return out;
}
// how much easier a player's hands make the station games (1 = no change; sim/brew.js, the launcher's reload)
export const handsOf = (S, world, pid) => 1 + statBonus(S, world, pid, 'hands');

export function trainCommand(S, world, p, id, ev) {
  if (trainProblem(S, world, p.id, id)) return;
  const mine = S.levels.by[p.id] ??= {};
  mine[id] = (mine[id] | 0) + 1;
  ev.push({ type: 'trained', pid: p.id, stat: id, rank: mine[id] });
}

export function addXp(S, world, v, ev) {
  const X = S.levels; if (!X || !(v > 0)) return;
  const C = L(world);
  if (X.lvl >= C.maxLevel) return;
  X.xp += v;
  while (X.lvl < C.maxLevel && X.xp >= levelNeed(world, X.lvl)) {
    X.xp -= levelNeed(world, X.lvl); X.lvl++;
    ev.push({ type: 'levelUp', lvl: X.lvl, pts: C.perLevel });
  }
  if (X.lvl >= C.maxLevel) X.xp = 0;
}
// the XP in this tick's events: things the team did, whoever (or whichever bot) did them
export function xpOf(world, e) {
  const X = L(world).xp;
  switch (e.type) {
    case 'served': return e.left > 0 ? 0 : X.served;   // a patron served full
    case 'calmed': return X.calmed;
    case 'brewed': return X.brewed;
    case 'harvested': return X.harvested;
    case 'found': return X.found;
    case 'cache': return e.act === 'energy' ? X.cache : 0;
    case 'skyTreasure': return X.sky;
    case 'waveCleared': return X.waveCleared;
    case 'frenzyCalmed': return X.frenzyCalmed || 0;
    case 'bossWon': return X.bossWon;
    default: return 0;
  }
}
export function stepLevels(S, world, dt, ev) {
  if (!S.levels) return;
  let v = 0; const n = ev.length;
  for (let i = 0; i < n; i++) v += xpOf(world, ev[i]) || 0;
  if (v) addXp(S, world, v, ev);
}

export const feature = {
  id: 'levels', version: 1, order: 91, live: true,
  init: () => newLevels(),
  step: (S, world, dt, ev) => stepLevels(S, world, dt, ev),
  commands: {
    train: { doc: 'stat: spend one of your level points on a rank of that stat (content/levels.js; sim/levels.js)', frozen: true,
      run: (S, world, p, c, ev) => trainCommand(S, world, p, c.stat, ev) },
    // for testers (the ?dev panel's Level up, game/features/levels.js): fill the bar to the next level
    devLevel: { doc: 'tester: the team gains enough XP for the next level (sim/levels.js)',
      run: (S, world, p, c, ev) => { if (S.levels) addXp(S, world, levelNeed(world, S.levels.lvl) - S.levels.xp, ev); } },
  },
};
