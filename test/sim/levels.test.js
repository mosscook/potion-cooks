// Spirit levels (sim/levels.js): the team's actions fill one XP bar, every player levels up together, and each player
// spends their own points on their own stats. Fresh every run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { addXp, levelNeed, pointsLeft, rankOf, statBonus, levelCfg, handsOf, packSize, xpOf, newGame, addPlayer, newBrew, seenShare, stepLevels } from '../../src/sim/index.js';

const lvlUp = (g, n) => { let v = 0; for (let k = 0; k < n; k++) v += levelNeed(g.world, g.S.levels.lvl + k); const ev = []; addXp(g.S, g.world, v, ev); return ev; };

test('a run starts at level 1 with no points, whatever the family save holds', () => {
  const g = setup({ players: ['p1', 'p2'], progress: { stage: 'beetle', evo: ['stride', 'bigsac'], pebbles: 40 } });
  assert.deepEqual(g.S.levels, { xp: 0, lvl: 1, by: {} });
  assert.equal(pointsLeft(g.S, g.world, 'p1'), 0);
});

test('the levels need 10, 15, 20... XP, and filling the bar levels up every player at once', () => {
  const g = setup({ players: ['p1', 'p2'] });
  assert.deepEqual([1, 2, 3, 4].map(n => levelNeed(g.world, n)), [10, 15, 20, 25]);
  const ev = []; addXp(g.S, g.world, 9, ev);
  assert.equal(g.S.levels.lvl, 1); assert.equal(ev.length, 0);
  addXp(g.S, g.world, 1 + 15 + 3, ev);   // two levels in one go
  assert.deepEqual(ev.map(e => [e.type, e.lvl]), [['levelUp', 2], ['levelUp', 3]]);
  assert.equal(g.S.levels.xp, 3);
  assert.equal(pointsLeft(g.S, g.world, 'p1'), 2); assert.equal(pointsLeft(g.S, g.world, 'p2'), 2);
});

test('team actions earn XP from the tick\'s events: serving full, waves, finds, harvests...', () => {
  const g = setup(), X = g.content.balance.levels.xp;
  assert.equal(xpOf(g.world, { type: 'served' }), X.served);
  assert.equal(xpOf(g.world, { type: 'served', left: 1 }), 0, 'a half-served patron is not yet a happy one');
  assert.equal(xpOf(g.world, { type: 'cache', act: 'rustle' }), 0);
  assert.equal(xpOf(g.world, { type: 'cache', act: 'energy' }), X.cache);
  assert.equal(xpOf(g.world, { type: 'waveCleared', n: 2 }), X.waveCleared);
  assert.equal(xpOf(g.world, { type: 'gait' }), 0);
});

test('the feature step adds up a tick\'s XP and levels up after the rest of the tick', () => {
  const g = setup(), X = g.content.balance.levels.xp;
  const ev = [{ type: 'served', left: 0 }, { type: 'served', left: 0 }, { type: 'waveCleared', n: 1 }, { type: 'harvested', pid: 'p1' }];
  stepLevels(g.S, g.world, 1 / 30, ev);
  const v = 2 * X.served + X.waveCleared + X.harvested;
  assert.equal(g.S.levels.lvl, 2); assert.equal(g.S.levels.xp, v - 10);
  assert.deepEqual(ev.at(-1), { type: 'levelUp', lvl: 2, pts: 1 });
});

test('each player spends their own points on their own stats', () => {
  const g = setup({ players: ['p1', 'p2'] }); lvlUp(g, 3);
  const out = g.cmd('train', { stat: 'swift' }, 'p1');
  assert.deepEqual(out.filter(e => e.type === 'trained'), [{ type: 'trained', pid: 'p1', stat: 'swift', rank: 1 }]);
  g.cmd('train', { stat: 'pockets' }, 'p2'); g.cmd('train', { stat: 'pockets' }, 'p2');
  assert.equal(rankOf(g.S, 'p1', 'swift'), 1); assert.equal(rankOf(g.S, 'p2', 'swift'), 0);
  assert.equal(pointsLeft(g.S, g.world, 'p1'), 2); assert.equal(pointsLeft(g.S, g.world, 'p2'), 1);
  assert.equal(packSize(g.S, g.world, 'p2'), packSize(g.S, g.world, 'p1') + 2, 'Pockets: two more slots, for p2 only');
});

test('no point, no rank; a maxed stat takes no more; an unknown stat is ignored', () => {
  const g = setup();
  assert.ok(!types(g.cmd('train', { stat: 'swift' })).includes('trained'));
  lvlUp(g, 8);
  for (let k = 0; k < 5; k++) g.cmd('train', { stat: 'pockets' });
  assert.equal(rankOf(g.S, 'p1', 'pockets'), 4, 'Pockets tops out at 4');
  assert.ok(!types(g.cmd('train', { stat: 'wings' })).includes('trained'));
  assert.equal(pointsLeft(g.S, g.world, 'p1'), 4);
});

test('a player who joins mid-run is at the team\'s level, with every point to spend', () => {
  const g = setup(); lvlUp(g, 4);
  addPlayer(g.S, g.world, 'late');
  assert.equal(pointsLeft(g.S, g.world, 'late'), 4);
});

test('the level stops at maxLevel', () => {
  const g = setup({ over: { balance: { levels: { maxLevel: 3 } } } });
  const ev = []; addXp(g.S, g.world, 1000, ev);
  assert.equal(g.S.levels.lvl, 3); assert.equal(g.S.levels.xp, 0); assert.equal(ev.length, 2);
});

test('points can be spent while the game is paused', () => {
  const g = setup({ players: ['p1', 'p2'] }); lvlUp(g, 1);
  g.cmd('pause', { on: true }, 'p2');
  g.cmd('train', { stat: 'keen' });
  assert.equal(rankOf(g.S, 'p1', 'keen'), 1);
});

test('Swift: a Beast with ranks runs farther in the same time', () => {
  const dist = ranks => {
    const g = setup(); lvlUp(g, 5); for (let k = 0; k < ranks; k++) g.cmd('train', { stat: 'swift' });
    g.cmd('enter', { station: 'exit', kind: 'beast' });
    const a = g.S.players.p1.av, x0 = a.x, z0 = a.z;
    for (let i = 0; i < g.secs(1.5); i++) g.cmd('avatar', { x: 0, z: 0.6 });
    return Math.hypot(a.x - x0, a.z - z0);
  };
  const slow = dist(0), fast = dist(3);
  assert.ok(fast > slow * 1.12, `${fast} vs ${slow}`);
});

test('Swift, Keen and Spark change only that player\'s avatar numbers', () => {
  const g = setup({ players: ['p1', 'p2'] }); lvlUp(g, 3);
  for (const s of ['swift', 'keen', 'spark']) g.cmd('train', { stat: s });
  const A = g.content.avatars, p1 = g.S.players.p1, p2 = g.S.players.p2;
  assert.equal(levelCfg(g.S, g.world, p2, A.waiter), A.waiter, 'no ranks: the content itself');
  const w = levelCfg(g.S, g.world, p1, A.waiter), b = levelCfg(g.S, g.world, p1, A.beast), o = levelCfg(g.S, g.world, p1, A.overseer);
  assert.ok(Math.abs(w.speedScale - A.waiter.speedScale * 1.08) < 1e-9);
  assert.ok(w.lock.range > A.waiter.lock.range && w.brew.regen > A.waiter.brew.regen);
  assert.ok(b.camo.recharge < A.beast.camo.recharge);
  assert.ok(o.maxSpeed > A.overseer.maxSpeed);
  assert.equal(A.waiter.lock.range, 9, 'the content is left alone');
});

test('Keen: a scouting Beast uncovers more of the map', () => {
  const seen = ranks => {
    const g = setup(); lvlUp(g, 5); for (let k = 0; k < ranks; k++) g.cmd('train', { stat: 'keen' });
    g.cmd('enter', { station: 'exit', kind: 'beast' });
    g.run(2);
    return seenShare(g.S, g.world);
  };
  assert.ok(seen(5) > seen(0));
});

test('Hands: the launcher reloads sooner and brewing windows are wider', () => {
  const g = setup(); lvlUp(g, 2); g.cmd('train', { stat: 'hands' }); g.cmd('train', { stat: 'hands' });
  assert.ok(Math.abs(handsOf(g.S, g.world, 'p1') - 1.24) < 1e-9);
  assert.equal(handsOf(g.S, g.world, 'nobody'), 1);
  const B = g.content.balance.brew, S2 = newGame(g.world, { seed: 3 }), S3 = newGame(g.world, { seed: 3 });
  const plain = newBrew(S2, 0, 'p1', B), easy = newBrew(S3, 0, 'p1', B, 1.24);
  assert.ok(Math.abs(easy.w - plain.w * 1.24) < 1e-9);
  assert.equal(statBonus(g.S, g.world, 'p1', 'hands'), 0.24);
});
