// Game rules, driven only through commands, the way a player (or a server) would.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit, withBots } from './helpers.js';
import { queue, right, tick, topSpeed, nearHatch, beetleToWorld } from '../../src/sim/index.js';

// put spirit s in front of the window, waiting for drink `want`
function atWindow(g, s, want, patience = 22) {
  const B = g.S.beetle, r = right(B); Object.assign(s, { state: 'wait', want, patience, since: g.S.time, x: B.x + r.x * 2.9, z: B.z + r.z * 2.9, need: 50 });
}

test('steering walks the beetle forward and burns Glow', () => {
  const g = setup();
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  const z0 = g.S.beetle.z, glow0 = g.S.cafe.glow;
  g.run(g.secs(4));
  assert.ok(g.S.beetle.z > z0 + 5, 'moved forward');
  assert.ok(g.S.cafe.glow < glow0, 'burned glow');
});

test('a stopped beetle opens the cafe; driving closes it', () => {
  const g = setup();
  g.run(g.secs(3));
  assert.equal(g.S.cafe.open, true);
  const ev = [...g.cmd('enter', { station: 'steer' }), ...g.cmd('stick', { x: 0, y: -1 }), ...g.run(g.secs(0.5))];
  assert.ok(types(ev).includes('cafeClosed'));
  assert.equal(g.S.cafe.open, false);
});

test('serving the right drink at the counter tips Glow', () => {
  const g = setup();
  g.cmd('enter', { station: 'counter' }); g.run(g.secs(1));   // the cafe opens a moment after the counter is manned
  assert.equal(g.S.cafe.open, true);
  const s = plainSpirit(g.S); atWindow(g, s, 1);
  const glow = g.S.cafe.glow, rack = g.S.cafe.rack.length;
  const ev = g.cmd('drink', { i: 1 }).find(e => e.type === 'served');
  const T = g.world.content.balance.tips;
  assert.ok(ev, 'served'); assert.equal(ev.how, 'quick'); assert.equal(ev.tip, T.quick);
  assert.ok(g.S.cafe.glow > glow + T.quick - 1);
  assert.equal(g.S.cafe.rack.length, rack - 1);
  assert.equal(s.state, 'content');
});

test('serving a drink nobody wants does nothing', () => {
  const g = setup(); g.cmd('enter', { station: 'counter' }); g.run(g.secs(1));
  assert.deepEqual(types(g.cmd('drink', { i: 0 })).filter(t => t !== 'cafeOpen'), ['nobodyWants']);
  assert.equal(g.S.cafe.rack.length, 3);
});

test('one player per station', () => {
  const g = setup({ players: ['a', 'b'] });
  g.cmd('enter', { station: 'steer' }, 'a');
  const ev = g.cmd('enter', { station: 'steer' }, 'b');
  assert.ok(types(ev).includes('stationBusy'));
  assert.equal(g.S.players.b.mode, 'deck');
  g.cmd('leave', {}, 'a'); g.cmd('enter', { station: 'steer' }, 'b');
  assert.equal(g.S.players.b.mode, 'steer');
});

test('Stir: three perfect stirs brew three Ember for 6 Glow', () => {
  const g = setup(); g.cmd('enter', { station: 'brew' });
  const glow = g.S.cafe.glow; g.cmd('drink', { i: 0 });
  assert.equal(g.S.cafe.brew.type, 0); assert.ok(Math.abs(g.S.cafe.glow - (glow - 6)) < 0.5);
  let brewed;
  for (let k = 0; k < 3; k++) { const b = g.S.cafe.brew; b.a = b.zone + 0.05; brewed = g.cmd('brewTap').find(e => e.type === 'brewed') || brewed; }
  assert.deepEqual({ i: brewed.i, kept: brewed.kept }, { i: 0, kept: 3 });
  assert.equal(g.S.cafe.rack.filter(r => r === 0).length, 4);
  assert.equal(g.S.cafe.brew, null);
});

test('Pour: letting go inside the band counts, overfilling does not', () => {
  const g = setup(); g.cmd('enter', { station: 'brew' }); g.cmd('drink', { i: 1 });
  const b = g.S.cafe.brew;
  g.cmd('brewHold', { on: true });
  while (b.level < (b.band[0] + b.band[1]) / 2) g.run(1);
  assert.ok(g.cmd('brewHold', { on: false }).find(e => e.type === 'brewStep').good);
  g.cmd('brewHold', { on: true });
  while (b.level <= b.band[1] + 0.02) g.run(1);
  const ev = g.cmd('brewHold', { on: false }).find(e => e.type === 'brewStep');
  assert.equal(ev.good, false); assert.equal(ev.kind, 'overfilled');
});

test('Pick: ignoring every bulb wilts them all and still brews one', () => {
  const g = setup(); g.cmd('enter', { station: 'brew' }); g.cmd('drink', { i: 2 });
  const ev = g.run(g.secs(8));
  assert.equal(ev.filter(e => e.type === 'brewStep' && e.kind === 'wilted').length, 3);
  assert.equal(ev.find(e => e.type === 'brewed').kept, 1);
});

test('Pick: picking a ripe bulb counts', () => {
  const g = setup(); g.cmd('enter', { station: 'brew' }); g.cmd('drink', { i: 2 });
  const b = g.S.cafe.brew, s = b.spores[0];
  while (b.t < s.born + s.grow + 0.1) g.run(1);
  assert.ok(g.cmd('pickSpore', { k: 0 }).find(e => e.type === 'brewStep').good);
});

test('leaving the brew station drops the batch', () => {
  const g = setup(); g.cmd('enter', { station: 'brew' }); g.cmd('drink', { i: 0 });
  g.cmd('leave'); assert.equal(g.S.cafe.brew, null);
});

test('a full rack cannot brew', () => {
  const g = setup(); g.S.cafe.rack = Array(18).fill(0);
  g.cmd('enter', { station: 'brew' });
  assert.ok(types(g.cmd('drink', { i: 1 })).includes('rackFull'));
});

test('ferals hit for 5, or 2 while the cafe is open', () => {
  const g = setup(); g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -0.01 });
  const f = plainSpirit(g.S); Object.assign(f, { state: 'feral', need: 0, x: g.S.beetle.x + 1, z: g.S.beetle.z, hitCD: 0 });
  let hit = g.run(1).find(e => e.type === 'feralHit');
  assert.deepEqual([hit.dmg, hit.braced], [5, false]);
  const g2 = setup(); g2.run(g2.secs(3)); assert.ok(g2.S.cafe.open);
  const f2 = plainSpirit(g2.S); Object.assign(f2, { state: 'feral', need: 0, x: g2.S.beetle.x + 1, z: g2.S.beetle.z, hitCD: 0 });
  hit = g2.run(1).find(e => e.type === 'feralHit');
  assert.deepEqual([hit.dmg, hit.braced], [2, true]);
});

test('a launched drink that lands on a spirit that wants it serves it', () => {
  const g = setup(); g.cmd('enter', { station: 'launch' });
  const s = plainSpirit(g.S), B = g.S.beetle;
  Object.assign(s, { state: 'wander', want: 2, x: B.x + 3, z: B.z + 15, need: 90, drain: 0, vx: 0, vz: 0 });
  g.S.cafe.rack = [2, 2]; g.cmd('drink', { i: 2 });
  g.cmd('fire', { x: s.x, z: s.z });
  assert.equal(g.S.projectiles.length, 1);
  const ev = g.run(g.secs(2));
  const served = ev.find(e => e.type === 'served');
  assert.ok(served, 'served'); assert.equal(served.how, 'bullseye'); assert.equal(served.sid, s.id);
});

test('reaching the town wins; running out of Glow loses; then commands stop', () => {
  const g = setup(); g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  g.S.beetle.z = g.world.route.town.z - 0.5; g.S.beetle.x = 0; g.S.beetle.h = 0;
  assert.ok(types(g.run(g.secs(2))).includes('won')); assert.equal(g.S.phase, 'won');
  g.cmd('leave'); assert.equal(g.S.players.p1.mode, 'steer', 'commands ignored after the run ends');
  const l = setup(); l.S.cafe.glow = 0.01; l.cmd('enter', { station: 'steer' }); l.cmd('stick', { x: 0, y: -1 });
  assert.ok(types(l.run(g.secs(1))).includes('lost'));
});

test('Navigator alone walks the whole route without getting stuck', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 }, waves: { on: false }, frenzy: { on: false }, bosses: { list: [] } } } });   // the path alone (waves hold it open: test/sim/waves.test.js; Thornback coils round it: test/sim/bosses.test.js)
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 0 }); g.cmd('leave');
  g.run(g.secs(900));   // (about 800 s since the Fernwood made the route longer)
  assert.equal(g.S.phase, 'won', `stuck at z=${g.S.beetle.z.toFixed(1)}`);
});

test('Servor serves the queue from the rack', () => {
  const g = setup(); withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 1 });
  const s = plainSpirit(g.S); atWindow(g, s, 0);
  const ev = g.run(g.secs(4)).find(e => e.type === 'served');   // once the stopped cafe opens
  assert.equal(ev.how, 'servor'); assert.equal(ev.sid, s.id);
});

test('Brewor tops up a low rack', () => {
  const g = setup(); g.S.cafe.rack = [];
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 2 });
  const ev = g.run(g.secs(5)).find(e => e.type === 'brewed');
  assert.equal(ev.by, 'brew'); assert.equal(ev.kept, 2);
});

test('impatient spirits climb on the shell and sip Glow', () => {
  const g = setup(); g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -0.01 });
  const s = plainSpirit(g.S); atWindow(g, s, 0, 0.01);
  assert.ok(types(g.run(2)).includes('impatient'));
  const glow = g.S.cafe.glow; g.run(g.secs(1));
  assert.ok(g.S.cafe.glow < glow - 1);
  assert.ok(queue(g.S).includes(s));
});

test('two players can play the same run', () => {
  const g = withBots(setup({ players: ['a', 'b'] }));
  g.run(1, [{ pid: 'a', type: 'enter', station: 'steer' }, { pid: 'b', type: 'enter', station: 'automate' }]);
  g.run(1, [{ pid: 'a', type: 'stick', x: 0, y: -1 }, { pid: 'b', type: 'drink', i: 1 }]);
  g.run(g.secs(2));
  assert.equal(g.S.cafe.bots.serv, true);
  assert.ok(g.S.beetle.z > 9);
});

test('the counter only serves while the cafe is open', () => {
  const g = setup();
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(2));   // walking: the cafe is shut
  g.cmd('stick', { x: 0, y: 0 }); g.cmd('leave'); g.cmd('enter', { station: 'counter' });
  const s = plainSpirit(g.S); atWindow(g, s, 1);
  assert.equal(g.S.cafe.open, false);
  assert.ok(types(g.cmd('drink', { i: 1 })).includes('cafeNotOpen'));
  assert.equal(s.state, 'wait');
  g.run(g.secs(3)); assert.equal(g.S.cafe.open, true);
  assert.ok(g.cmd('drink', { i: 1 }).find(e => e.type === 'served'));
});

test('Servor waits for the cafe to open too', () => {
  const g = setup();
  g.S.cafe.bots.serv = true;
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  const s = plainSpirit(g.S);
  for (let k = 0; k < g.secs(3); k++) { atWindow(g, s, 1, 22); g.run(1); }
  assert.equal(s.state, 'wait', 'not served while walking');
  g.cmd('stick', { x: 0, y: 0 }); g.run(g.secs(6));
  assert.equal(s.state, 'content', 'served once open');
});

test('White brew: always loaded, costs a little Glow, three hits fill any spirit', () => {
  const g = setup(), W = g.content.balance.launch.white;
  g.cmd('enter', { station: 'launch' });
  assert.equal(g.S.players.p1.ammo, g.content.whiteAmmo, 'white is the default ammo');
  const s = plainSpirit(g.S), B = g.S.beetle;
  const rack = g.S.cafe.rack.length;
  for (let k = 1; k <= 3; k++) {
    Object.assign(s, { state: 'wander', x: B.x + 4, z: B.z + 10, vx: 0, vz: 0, need: 50 });
    const glow = g.S.cafe.glow;
    g.cmd('fire', { x: s.x, z: s.z });
    assert.ok(g.S.cafe.glow <= glow - W.glow + 0.05, 'a white shot costs Glow');
    const ev = g.run(g.secs(2));
    if (k < 3) assert.equal(ev.find(e => e.type === 'whiteHit')?.hits, k);
    else assert.equal(ev.find(e => e.type === 'served')?.how, 'white');
  }
  assert.equal(g.S.cafe.rack.length, rack, 'no rack drinks used');
  assert.equal(s.state, 'content');
});

test('a coloured drink runs out back to white', () => {
  const g = setup(); g.cmd('enter', { station: 'launch' });
  g.cmd('drink', { i: 0 }); assert.equal(g.S.players.p1.ammo, 0);
  const B = g.S.beetle; g.cmd('fire', { x: B.x + 5, z: B.z + 12 });
  assert.equal(g.S.players.p1.ammo, g.content.whiteAmmo);
});

test('Exit: step out as the Beast, run outside, come back in through Leave', () => {
  const { S, run, cmd, secs, world } = setup({ players: ['p1', 'p2'] });
  const B = S.beetle;
  cmd('enter', { station: 'exit' });
  const p = S.players.p1;
  assert.equal(p.mode, 'exit');
  assert.ok(p.av && p.av.kind === 'beast', 'an avatar appears');
  const d0 = Math.hypot(p.av.x - B.x, p.av.z - B.z);
  assert.ok(d0 > 1.5 && d0 < 5, `steps out by the hatch (${d0.toFixed(2)})`);
  // run away from the cafe for two seconds
  const away = { x: p.av.x - B.x, z: p.av.z - B.z }, l = Math.hypot(away.x, away.z);
  cmd('avatar', { x: away.x / l, z: away.z / l });
  run(secs(2));
  const top = topSpeed(world.content.avatars.beast);   // ground speeds are scaled (AVATARS.beast.speedScale)
  assert.ok(Math.hypot(p.av.x - B.x, p.av.z - B.z) > d0 + top * 2 * 0.6, 'the avatar ran');
  assert.ok(Math.abs(p.av.y - world.hgt(p.av.x, p.av.z)) < 0.5, 'and stays on the ground');
  assert.equal(JSON.parse(JSON.stringify(S)).players.p1.av.kind, 'beast', 'avatar state is plain data');
  // the hatch holds more than one player
  cmd('enter', { station: 'exit' }, 'p2');
  assert.equal(S.players.p2.mode, 'exit');
  // out here, Leave (or any station) is refused: you climb back in only near the hatch (Moss, 2026-12-16)
  assert.equal(nearHatch(S, world, p), false);
  assert.ok(cmd('leave').some(e => e.type === 'tooFar' && e.pid === 'p1'), 'too far from the hatch');
  cmd('use'); cmd('enter', { station: 'steer' });
  assert.equal(p.mode, 'exit', 'still outside');
  cmd('avatar', { x: 0, z: 0 });
  const A = world.content.balance.avatar, h = beetleToWorld(B, ...A.out);
  Object.assign(p.av, { x: h.x + A.returnReach * 0.7, z: h.z, vx: 0, vz: 0 });
  assert.equal(nearHatch(S, world, p), true);
  cmd('leave');
  assert.equal(p.mode, 'deck'); assert.equal(p.av, undefined);
  // and the player who just stepped out is right by the hatch, so they can go straight back in
  cmd('leave', {}, 'p2'); assert.equal(S.players.p2.mode, 'deck');
});

test('Exit: the leash keeps an avatar near the cafe', () => {
  const { S, run, cmd, secs, world } = setup();
  cmd('enter', { station: 'exit' });
  cmd('avatar', { x: 1, z: 0 });
  run(secs(70));   // long enough to reach the leash at the scaled top speed
  const p = S.players.p1, d = Math.hypot(p.av.x - S.beetle.x, p.av.z - S.beetle.z);
  assert.ok(d <= world.content.balance.avatar.leash + 0.01, `stays within the leash (${d.toFixed(1)})`);
});

test('Exit: the valley edges hold an avatar in, whatever its leash', () => {
  const { S, run, cmd, secs, world } = setup({ over: { balance: { avatar: { leash: 500 } } } });
  const W = world.route.bounds, p = S.players.p1;
  cmd('enter', { station: 'exit' });
  cmd('avatar', { x: 1, z: 0 }); run(secs(25));   // east, up the bank behind the side rocks
  assert.ok(p.av.x <= W.x + 1e-6, `stops at the valley's side (${p.av.x.toFixed(1)})`);
  assert.ok(p.av.x > W.x - 8, `but it can go past the path's edge (${p.av.x.toFixed(1)})`);
  cmd('avatar', { x: 0, z: -1 }); run(secs(25));   // south, behind the glade
  assert.ok(p.av.z >= W.z[0] - 1e-6, `stops before the ground ends (${p.av.z.toFixed(1)})`);
});

test('Exit: pick the Waiter, no swapping outside, and energize a spirit with the mace and the bow', () => {
  const { S, run, cmd, secs, world } = setup({ players: ['p1', 'p2'] });
  cmd('avatarKind', { kind: 'nope' });
  assert.equal(S.players.p1.avKind, undefined, 'unknown kinds are ignored');
  cmd('enter', { station: 'exit', kind: 'nope' });
  assert.equal(S.players.p1.avKind, undefined, 'unknown kinds are ignored at the hatch too'); cmd('leave');
  cmd('enter', { station: 'exit', kind: 'waiter' });
  const p = S.players.p1;
  assert.equal(p.av.kind, 'waiter', 'steps out as the avatar picked at the hatch');
  cmd('enter', { station: 'exit' }, 'p2');
  assert.equal(S.players.p2.av.kind, 'beast', 'the choice is per player');
  // no swapping outside: you keep it until you are back in
  cmd('avatarKind', { kind: 'beast' });
  assert.equal(p.av.kind, 'waiter'); assert.equal(p.avKind, 'waiter');
  cmd('leave'); cmd('use');   // back in by the hatch, then out again from the Exit pad
  cmd('enter', { station: 'exit' });
  assert.equal(p.av.kind, 'waiter', 'the pick is remembered');
  cmd('leave'); cmd('avatarKind', { kind: 'beast' }); cmd('enter', { station: 'exit' });
  assert.equal(p.av.kind, 'beast', 'inside, avatarKind still sets the next pick');
  cmd('leave'); cmd('enter', { station: 'exit', kind: 'waiter' });
  // a plain spirit right in front: lock on with a tap, then three quick mace taps
  const s = plainSpirit(S); s.state = 'crave'; s.need = 10; s.whiteHits = 0;
  const put = () => { s.x = p.av.x + Math.sin(p.av.heading) * 0.6; s.z = p.av.z + Math.cos(p.av.heading) * 0.6; s.vx = s.vz = 0; };
  put(); run(2); put();
  cmd('avatarTap', { act: 'lock' }); put();
  assert.equal(p.av.lock, s.id, 'a Lock tap locks the spirit in front');
  let hits = [];
  for (let i = 0; i < 3; i++) { hits.push(...cmd('avatarTap', { act: 'attack' }).filter(e => e.type === 'whiteHit' || e.type === 'served')); put(); hits.push(...run(secs(0.12)).filter(e => e.type === 'whiteHit' || e.type === 'served')); put(); }
  hits.push(...run(secs(1.2)).filter(e => e.type === 'whiteHit' || e.type === 'served'));
  assert.ok(s.whiteHits >= 2 || s.state === 'content', `the mace energizes it (${s.whiteHits} hits, ${s.state})`);
  assert.ok(hits.length >= 1 && hits.every(e => e.by === 'p1'));
  assert.equal(JSON.parse(JSON.stringify(S)).players.p1.av.kind, 'waiter', 'Waiter state is plain data');
  // archery: hold the bow aimed at a second spirit a few steps away, let go, and the arrow lands a white hit
  const s2 = plainSpirit(S, o => !o.decor && o !== s); Object.assign(s2, { state: 'crave', need: 10, whiteHits: 0, vx: 0, vz: 0 });
  cmd('avatarTap', { act: 'lock' });   // let go of the first one
  const yaw = p.av.heading + 0.5, put2 = () => { s2.x = p.av.x + Math.sin(yaw) * 4; s2.z = p.av.z + Math.cos(yaw) * 4; s2.y = world.hgt(s2.x, s2.z); };
  put2();
  const dy = (s2.y + world.content.balance.avatar.targetH) - (p.av.y + world.content.avatars.waiter.eyeHeight * world.content.avatars.waiter.scale);
  const aim = { aimYaw: yaw, aimPitch: Math.atan2(dy, 4) + 0.015 };
  cmd('avatar', { x: 0, z: 0, bow: true, ...aim });
  for (let i = 0; i < secs(1.3); i++) { run(1); put2(); }
  const before = s2.whiteHits;
  cmd('avatar', { x: 0, z: 0, bow: false, ...aim });
  for (let i = 0; i < secs(0.8); i++) { run(1); put2(); }
  assert.ok(s2.whiteHits > before || s2.state === 'content', 'an arrow energizes the far spirit');
});

test('groups turn up together, already craving: one kind that comes in groups, one drink, one group', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 }, crowds: { group: { first: 1 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } } });
  const ev = g.run(g.secs(1.2)).find(e => e.type === 'group');
  assert.ok(ev, 'a group arrived');
  const grp = g.S.spirits.filter(o => o.crowd === 'group');
  assert.equal(grp.length, ev.n); assert.ok(ev.n >= 3 && ev.n <= 5);
  assert.ok(grp.every(o => o.state === 'crave' && o.want === ev.want && o.kind === ev.kind && o.grp === ev.grp && o.z > g.S.beetle.z));
  const comes = ev.kind === 'spirit' ? g.content.plainPatron.comes : g.content.patrons.find(p => p.id === ev.kind).comes;
  assert.ok(comes.includes('group'), `${ev.kind} comes in groups`);
});

test('rush hour brings a swarm over several seconds, then thins out', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 }, crowds: { group: { first: 9999 }, rush: { first: 1 } }, waves: { on: false }, frenzy: { on: false } } } });
  const start = g.run(g.secs(1.2)).find(e => e.type === 'rush');
  assert.ok(start, 'the rush started'); assert.ok(g.S.crowd.rush);
  const early = g.S.spirits.filter(o => o.crowd === 'rush').length;
  g.run(g.secs(g.content.balance.crowds.rush.over));
  const made = g.S.spirits.filter(o => o.crowd === 'rush' || o.state === 'content').length;
  assert.ok(early < start.n && made >= start.n - 1, `spawned gradually: ${early} then ${made} of ${start.n}`);
  const over = g.run(g.secs(g.content.balance.crowds.rush.linger + 1)).find(e => e.type === 'rushOver');
  assert.ok(over); assert.equal(g.S.crowd.rush, null);
});

test('Navigator stops to open the cafe for a rush and holds it while the rush arrives', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 }, crowds: { group: { first: 9999 }, rush: { first: 3 } }, waves: { on: false }, frenzy: { on: false } } } });
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 0 }); g.cmd('leave');
  const ev = g.run(g.secs(3.5)).find(e => e.type === 'navStop');
  assert.equal(ev?.crowd, 'rush');
  g.run(g.secs(g.content.balance.crowds.rush.over));   // longer than its usual minimum hold
  assert.ok(g.S.cafe.navOpen && g.S.cafe.open, 'still open while the rush arrives');
  assert.ok(Math.abs(g.S.beetle.speed) < 0.2);
});

test('Navigator opens the cafe for a group', () => {
  const g = setup({ over: { balance: { glow: { start: 5000, max: 5000 }, crowds: { group: { first: 3 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } } });
  g.world.bot.nav.open.groupChance = 1;   // content is a copy here, so this does not leak into other tests
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 0 }); g.cmd('leave');
  const ev = g.run(g.secs(3.5)).find(e => e.type === 'navStop');
  assert.equal(ev?.crowd, 'group');
});
