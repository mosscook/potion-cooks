// The UFO's two forms (Moss 2026-12-18): it steps out as the tower UFO, morphs into the travel glider and back,
// the glider flies up and down between its floor and ceiling on the long leash, and only the UFO works towers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { newOverseer, stepOverseer, setOverseerForm } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const OV = CONTENT.avatars.overseer, G = OV.glide;
const quiet = { balance: { glow: { start: 500, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } }, route: { patrons: { count: 0 } } };
function out() {
  const g = setup({ over: quiet });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0;
  g.cmd('avatarKind', { kind: 'overseer' }); g.cmd('enter', { station: 'exit' });
  return { g, p: g.S.players.p1 };
}
const above = (g, av) => av.y - g.world.hgt(av.x, av.z);

test('the UFO is named UFO and steps out of the hatch as a UFO', () => {
  assert.equal(OV.name, 'UFO');
  const { p } = out();
  assert.equal(p.av.form, 'tower'); assert.equal(p.av.morph, 1);
});

test('the morph button turns it into the glider and back, smoothly over its morph time', () => {
  const { g, p } = out(); g.run(g.secs(2));
  const ev = g.cmd('ufoForm');
  assert.ok(ev.some(e => e.type === 'ufoForm' && e.form === 'glide' && e.pid === 'p1'));
  g.run(g.secs(OV.morph / 2));
  assert.ok(p.av.morph > 0.2 && p.av.morph < 0.8, `half way (${p.av.morph})`);
  g.run(g.secs(OV.morph));
  assert.equal(p.av.morph, 0);
  g.cmd('ufoForm', { form: 'glide' });   // already a glider: nothing
  assert.ok(!g.events.slice(-1).some(e => e.type === 'ufoForm'));
  g.cmd('ufoForm', { form: 'tower' }); g.run(g.secs(OV.morph + 0.2));
  assert.equal(p.av.form, 'tower'); assert.equal(p.av.morph, 1);
});

test('the glider climbs and dives where it is steered, between its floor and the ceiling, faster than the UFO', () => {
  const flat = () => 1, o = newOverseer({ x: 0, y: 1 + OV.altitude, z: 0 }), dt = 1 / 30;
  setOverseerForm(o, 'glide');
  for (let i = 0; i < 30 * 30; i++) stepOverseer(o, OV, { x: 0, y: 1, z: 1 }, dt, flat);
  assert.ok(Math.abs(o.y - (1 + G.ceiling)) < 1e-6, `stops at the ceiling (${o.y})`);
  assert.ok(o.speed > OV.maxSpeed * 1.2, `travels faster than the UFO (${o.speed.toFixed(2)})`);
  for (let i = 0; i < 30 * 30; i++) stepOverseer(o, OV, { x: 0, y: -1, z: 1 }, dt, flat);
  assert.ok(Math.abs(o.y - (1 + G.floor)) < 1e-6, `and never below its floor (${o.y})`);
  const y = o.y; for (let i = 0; i < 30; i++) stepOverseer(o, OV, { x: 0, y: 0, z: 0 }, dt, flat);
  assert.ok(Math.abs(o.y - y) < 0.2, 'let go, it holds its height');
  // back to a UFO: it settles at its altitude
  setOverseerForm(o, 'tower'); for (let i = 0; i < 30 * 8; i++) stepOverseer(o, OV, { x: 0, y: 1, z: 0 }, dt, flat);
  assert.ok(Math.abs(o.y - (1 + OV.altitude)) <= OV.bob + 0.05, `the UFO floats at altitude (${o.y})`);
});

test('the glider roams on the long leash; morphed back far out, the UFO drifts in without a jump', () => {
  const { g, p } = out();
  g.cmd('ufoForm'); g.cmd('avatar', { x: 0, z: 1 }); g.run(g.secs(16));
  const B = g.S.beetle, dist = () => Math.hypot(p.av.x - B.x, p.av.z - B.z);
  assert.ok(dist() > OV.leash + 10 && dist() <= G.leash + 1e-6, `out past the UFO's leash (${dist().toFixed(1)})`);
  g.cmd('avatar', { x: 0, z: 0 }); g.cmd('ufoForm');
  let last = dist(), most = 0;
  for (let i = 0; i < g.secs(14); i++) { g.run(1); const d = dist(); most = Math.max(most, last - d); last = d; }
  assert.ok(last <= OV.leash + 0.01, `back on its own leash (${last.toFixed(1)})`);
  assert.ok(most < (G.pull + OV.maxSpeed) / 30 + 0.05, `a drift, not a jump (${most.toFixed(3)} per tick)`);
});

test('only the UFO form drops towers', () => {
  const { g, p } = out(); g.run(g.secs(2));
  Object.assign(p.av, { x: g.S.beetle.x + 8, z: g.S.beetle.z + 2, vx: 0, vz: 0 });
  g.cmd('ufoForm');
  const ev = g.cmd('tower', { act: 'build', kind: 'snare' });
  assert.equal(g.S.towers.length, 0);
  assert.ok(ev.some(e => e.type === 'towerNo' && e.why === 'form'));
  g.cmd('ufoForm'); g.cmd('tower', { act: 'build', kind: 'snare' });
  assert.equal(g.S.towers.length, 1);
});

test('a UFO from before the forms (no form, no morph) flies as a UFO', () => {
  const o = newOverseer({ x: 0, y: 0, z: 0 }); delete o.form; delete o.morph;
  for (let i = 0; i < 30 * 6; i++) stepOverseer(o, OV, { x: 0, y: 1, z: 0 }, 1 / 30, () => 0);
  assert.equal(o.morph, 1);
  assert.ok(Math.abs(o.y - OV.altitude) <= OV.bob + 0.05);
});
