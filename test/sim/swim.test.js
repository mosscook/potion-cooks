// Swimming (Moss, 2026-12-17): the Waiter wades the shallows of the creek and floats where it is deep. It dog-paddles
// slowly until a player spends a level point on Swim, then it swims a front crawl faster than it runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { addXp, levelNeed, waterDepth, topSpeed } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const SW = CONTENT.balance.swim, W = CONTENT.avatars.waiter, CZ = CONTENT.route.creek.z;
const acts = ev => ev.filter(e => e.type === 'av').map(e => e.act);
// the Waiter out on the bank south of the creek, the cafe parked beside it
function onBank(g, z = CZ - 12, x = 5) {
  g.cmd('avatarKind', { kind: 'waiter' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, vy: 0, heading: 0, ground: true });
  g.S.beetle.x = x - 6; g.S.beetle.z = CZ;
  return p;
}
const levelUp = (g, n = 1) => { let v = 0; for (let k = 0; k < n; k++) v += levelNeed(g.world, g.S.levels.lvl + k); addXp(g.S, g.world, v, []); };
// swim north into the middle of the creek; returns the events on the way and the speed it settles at there
function swimIn(g, p) {
  const ev = g.cmd('avatar', { x: 0, z: 1 });
  for (let n = 0; n < g.secs(12) && p.av.z < CZ - 1; n++) ev.push(...g.run(1));
  g.run(g.secs(0.6));
  return { ev, speed: p.av.speed };
}

test('the Waiter floats in deep water, its feet under the surface, and paddles slowly', () => {
  const g = setup(), p = onBank(g);
  const { ev, speed } = swimIn(g, p);
  assert.equal(p.av.swim, 'paddle');
  assert.ok(waterDepth(g.world, p.av.x, p.av.z, g.world.hgt(p.av.x, p.av.z)) > SW.deep, 'deep here');
  assert.ok(Math.abs(p.av.y - (g.world.WATER_Y - SW.deep)) < 1e-6 && p.av.ground, 'floating at the surface, not on the bed');
  assert.ok(acts(ev).includes('splash'), 'a splash going in');
  assert.ok(Math.abs(speed - topSpeed(W) * SW.paddle) < 0.05, `paddles at ${speed.toFixed(2)}`);
  // and wades out the far side, dry again
  g.run(g.secs(10));
  assert.ok(p.av.z > CZ + 8 && !p.av.swim, 'out on the far bank');
});

test('the shallows slow a wade; the bank is dry', () => {
  const g = setup(), p = onBank(g);
  assert.equal(p.av.swim, undefined);
  // a line across the creek's shallow edge, walked along (east)
  let z = CZ - 9; const d = z => waterDepth(g.world, 5, z, g.world.hgt(5, z));
  while (d(z) < (SW.wade + SW.deep) / 2) z += 0.05;
  Object.assign(p.av, { z, y: g.world.hgt(5, z) });
  g.cmd('avatar', { x: 1, z: 0 }); g.run(g.secs(0.8));
  assert.equal(p.av.swim, 'wade');
  assert.ok(Math.abs(p.av.speed - topSpeed(W) * SW.wadeSpeed) < 0.05, `waded at ${p.av.speed.toFixed(2)}`);
});

test('a point in Swim teaches the crawl: faster than running, and more with each rank', () => {
  const speeds = [];
  for (const ranks of [1, 2]) {
    const g = setup(), p = onBank(g);
    levelUp(g, ranks); for (let k = 0; k < ranks; k++) g.cmd('train', { stat: 'swim' });
    assert.equal(g.S.levels.by.p1.swim, ranks);
    swimIn(g, p);
    assert.equal(p.av.swim, 'crawl');
    speeds.push(p.av.speed);
  }
  assert.ok(Math.abs(speeds[0] - topSpeed(W) * SW.crawl) < 0.05 && speeds[0] > topSpeed(W), `crawl ${speeds[0].toFixed(2)}`);
  assert.ok(Math.abs(speeds[1] - topSpeed(W) * (SW.crawl + SW.perRank)) < 0.05, `second rank ${speeds[1].toFixed(2)}`);
});

test('in deep water the hands are busy: no mace, bow or bomb; Jump hops up out of the water', () => {
  const g = setup(), p = onBank(g);
  swimIn(g, p); g.cmd('avatar', { x: 0, z: 0 });
  const ev = [...g.cmd('avatarTap', { act: 'attack' }), ...g.cmd('avatar', { x: 0, z: 0, bow: true }), ...g.cmd('avatarTap', { act: 'bomb' })];
  ev.push(...g.run(g.secs(0.6)));
  assert.ok(!acts(ev).some(a => ['swing', 'mode', 'lift', 'lob'].includes(a)), acts(ev).join());
  assert.equal(p.av.mode, 'mace');
  g.cmd('avatar', { x: 0, z: 0 });
  const y0 = p.av.y, jv = g.cmd('avatar', { x: 0, z: 0, jump: true }); let top = y0;
  for (let n = 0; n < g.secs(1); n++) { jv.push(...g.run(1)); top = Math.max(top, p.av.y); }
  assert.ok(acts(jv).includes('jump') && top - y0 > SW.hop * 0.8 && top - y0 < W.jumpHeight, `hopped ${(top - y0).toFixed(2)}`);
  assert.ok(acts(jv).includes('splash'), 'and splashed back down');
});

test('the Beast keeps to the creek bed as before', () => {
  const g = setup(); g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; Object.assign(p.av, { x: 5, z: CZ, y: g.world.hgt(5, CZ) }); g.S.beetle.x = -1; g.S.beetle.z = CZ;
  g.run(g.secs(0.5));
  assert.ok(Math.abs(p.av.y - g.world.hgt(p.av.x, p.av.z)) < 1e-6 && !p.av.swim);
});
