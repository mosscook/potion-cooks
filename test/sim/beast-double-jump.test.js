// The Beast's double jump (Moss, 2026-12-18: "Give beast a double jump upgrade"): a town upgrade, Spring paws at
// Auntie Loop's, lets the Beast jump once more in the air. Without it a second press in the air does nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newAvatar, stepAvatar, AVATAR_DT } from '../../src/sim/avatar.js';
import { avatarUpgrades, itemDef } from '../../src/sim/index.js';
import { setup } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';

const B = CONTENT.avatars.beast;

// jump, let go, press again `at` seconds later; the highest point reached and the air jumps used
function flight(cfg, { at = 0.35, stick = { x: 0, z: 0 } } = {}) {
  const s = newAvatar('beast'); let top = 0, t = 0, evs = [];
  for (; t < 3; t += AVATAR_DT) {
    const jump = t < 0.25 || (t >= at && t < at + 0.25);
    evs.push(...stepAvatar(s, cfg, { ...stick, jump }, AVATAR_DT));
    top = Math.max(top, s.y);
    if (t > 0.1 && s.ground) break;
  }
  return { top, s, jumps: evs.filter(e => e.type === 'jump') };
}

test('without Spring paws the Beast has no air jump', () => {
  const f = flight(B);
  assert.equal(f.jumps.length, 1);
  assert.ok(Math.abs(f.top - B.jumpHeight) < 0.1, `one jump, ${f.top.toFixed(2)} high`);
});

test('with one air jump the Beast jumps again in the air, once, and gets it back on landing', () => {
  const cfg = { ...B, airJumps: 1 };
  const f = flight(cfg);
  assert.equal(f.jumps.length, 2);
  assert.equal(f.jumps[1].n, 1, 'the second is an air jump');
  assert.ok(f.top > B.jumpHeight + 0.6, `higher than one jump: ${f.top.toFixed(2)}`);
  assert.equal(f.s.airJumps, 0, 'back on the ground, it has its air jump again');
  // a third press in the same flight does nothing
  const s = newAvatar('beast'); let n = 0;
  for (let t = 0; t < 2; t += AVATAR_DT) { const jump = [0, 0.3, 0.6].some(a => t >= a && t < a + 0.1); n += stepAvatar(s, cfg, { x: 0, z: 0, jump }, AVATAR_DT).filter(e => e.type === 'jump').length; if (t > 0.1 && s.ground) break; }
  assert.equal(n, 2, 'one air jump only');
});

test('an air jump turns toward the stick', () => {
  const cfg = { ...B, airJumps: 1 }, s = newAvatar('beast');
  // a running jump forward (+z), then an air jump with the stick pointing right (+x)
  for (let t = 0; t < 1.5; t += AVATAR_DT) stepAvatar(s, cfg, { x: 0, z: 1 }, AVATAR_DT);
  for (let t = 0; t < 0.2; t += AVATAR_DT) stepAvatar(s, cfg, { x: 0, z: 1, jump: true }, AVATAR_DT);
  for (let t = 0; t < 0.05; t += AVATAR_DT) stepAvatar(s, cfg, { x: 0, z: 1 }, AVATAR_DT);
  const before = Math.atan2(s.vx, s.vz);
  stepAvatar(s, cfg, { x: 1, z: 0, jump: true }, AVATAR_DT);
  const after = Math.atan2(s.vx, s.vz);
  assert.ok(after - before > 0.5, `turned ${(after - before).toFixed(2)} rad toward the stick`);
});

test('Spring paws is sold at Auntie Loop\'s; buying it gives the Beast (only) its air jump', () => {
  const g = setup();
  assert.ok(itemDef(g.world, 'springPaws'), 'in a shop');
  assert.equal(avatarUpgrades(g.S, g.world, 'beast', B).airJumps, 0, 'not bought yet');
  g.S.prog.town = { ...(g.S.prog.town || {}), springPaws: 1 };
  assert.equal(avatarUpgrades(g.S, g.world, 'beast', B).airJumps, 1);
  assert.equal(avatarUpgrades(g.S, g.world, 'waiter', CONTENT.avatars.waiter), CONTENT.avatars.waiter, 'the Waiter keeps its own');
  // out in the run: the second press in the air lifts it again
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1, y0 = p.av.y;
  p.avIn = { x: 0, z: 0, jump: true }; g.run(g.secs(0.25));
  p.avIn = { x: 0, z: 0, jump: false }; g.run(g.secs(0.1));
  p.avIn = { x: 0, z: 0, jump: true }; let top = 0;
  for (let i = 0; i < g.secs(1.2); i++) { g.run(1); top = Math.max(top, p.av.y - y0); }
  assert.ok(top > B.jumpHeight + 0.6, `double jumped ${top.toFixed(2)} up`);
});
