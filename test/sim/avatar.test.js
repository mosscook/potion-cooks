// Beast avatar movement: speed from the stick, gaits, momentum, steering and jumps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { newAvatar, stepAvatar, speedForStick, gaitFor, topSpeed, AVATAR_HZ, AVATAR_DT } from '../../src/sim/index.js';

// the feel tests are written at speed scale 1; the scale itself is tested at the end
const B = { ...CONTENT.avatars.beast, speedScale: 1 };
const secs = s => Math.round(s * AVATAR_HZ);
// run n steps with a fixed input (or a function of the step index); returns all events
function run(a, n, input = {}, cfg = B) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepAvatar(a, cfg, typeof input === 'function' ? input(i) : input, AVATAR_DT)); return ev; }
const fwd = m => ({ x: 0, z: m });

test('the stick sets the speed: dead zone, then every gait in order', () => {
  assert.equal(speedForStick(B, 0.05), 0);
  let last = 0;
  for (let m = 0.12; m <= 1; m += 0.01) { const v = speedForStick(B, m); assert.ok(v >= last, `speed never drops as the stick goes out (${m})`); last = v; }
  assert.equal(speedForStick(B, 1), B.maxSpeed);
  const seen = [];
  for (const m of [0.2, 0.4, 0.62, 0.82, 1]) { const a = newAvatar(); run(a, secs(4), fwd(m)); seen.push(a.gait); }
  assert.deepEqual(seen, ['stalk', 'walk', 'trot', 'lope', 'gallop']);
});

test('gait labels have hysteresis at a boundary', () => {
  const walkFrom = B.gaits.find(g => g.id === 'walk').from;
  assert.equal(gaitFor(B, walkFrom + 0.05, 'stalk'), 'stalk');
  assert.equal(gaitFor(B, walkFrom + 0.3, 'stalk'), 'walk');
  assert.equal(gaitFor(B, walkFrom - 0.05, 'walk'), 'walk');
});

test('a gallop builds up over about a second and carries momentum when let go', () => {
  const a = newAvatar();
  run(a, secs(0.25), fwd(1)); assert.ok(a.speed < B.maxSpeed * 0.6, `still building after 0.25 s (${a.speed.toFixed(2)})`);
  run(a, secs(1.5), fwd(1)); assert.ok(a.speed > B.maxSpeed * 0.97, 'full gallop after 1.75 s');
  const z0 = a.z; let n = 0;
  while (a.speed > 0.01 && n < 600) { stepAvatar(a, B, {}, AVATAR_DT); n++; }
  const stop = a.z - z0;
  assert.ok(stop > 2 && stop < 8, `skids ${stop.toFixed(2)} units before stopping`);
  const w = newAvatar(); run(w, secs(2), fwd(0.4)); const wz = w.z; run(w, secs(1), {});
  assert.ok(w.z - wz < 0.4, 'a walking beast stops almost at once');
});

test('steering: tight turns when slow, wide arcs at a gallop', () => {
  // time to turn 90 degrees: walk vs gallop
  const turnTime = m => { const a = newAvatar(); run(a, secs(3), fwd(m)); let n = 0; while (a.heading < Math.PI / 2 - 0.05 && n < 600) { stepAvatar(a, B, { x: m, z: 0 }); n++; } return n / AVATAR_HZ; };
  const tw = turnTime(0.4), tg = turnTime(1);
  assert.ok(tw < 0.4, `walk turns in ${tw.toFixed(2)} s`);
  assert.ok(tg > tw * 1.4, `gallop turns slower (${tg.toFixed(2)} s)`);
  // ...but not so wide that it can't be steered round the forest (Moss 2026-12-17: too hard to handle): a quarter turn
  // at a full gallop (in the game's speed scale) takes under 4 units
  const G = CONTENT.avatars.beast, a = newAvatar(); run(a, secs(3), fwd(1), G); const x0 = a.x, z0 = a.z; let n = 0;
  while (a.heading < Math.PI / 2 - 0.05 && n < 600) { stepAvatar(a, G, { x: 1, z: 0 }); n++; }
  assert.ok(Math.hypot(a.x - x0, a.z - z0) < 4, `quarter turn at a gallop in ${Math.hypot(a.x - x0, a.z - z0).toFixed(2)} units`);
  // pivots almost on the spot from a stand
  const p = newAvatar(); const ev = run(p, secs(0.5), { x: 0, z: -0.25 });
  assert.ok(Math.abs(Math.abs(p.heading) - Math.PI) < 0.2, 'turned round'); assert.ok(Math.hypot(p.x, p.z) < 0.5, 'without travelling far'); void ev;
});

test('jump: leaves the ground, lands, and a running leap goes higher and further', () => {
  const leap = m => {
    const a = newAvatar(); run(a, secs(3), fwd(m));
    const z0 = a.z; let top = 0, n = 0; const ev = run(a, 1, { ...fwd(m), jump: true });
    assert.equal(ev.filter(e => e.type === 'jump').length, 1);
    while (!a.ground && n < 300) { ev.push(...stepAvatar(a, B, { ...fwd(m), jump: true })); top = Math.max(top, a.y); n++; }
    assert.ok(ev.some(e => e.type === 'land'), 'landed');
    return { top, dist: a.z - z0, air: n / AVATAR_HZ };
  };
  const still = leap(0), run1 = leap(1);
  assert.ok(Math.abs(still.top - B.jumpHeight) < 0.1, `standing jump peaks at ${still.top.toFixed(2)}`);
  assert.ok(run1.top > still.top * 1.3, 'running leap goes higher');
  assert.ok(run1.dist > 5, `running leap covers ${run1.dist.toFixed(1)} units`);
  assert.ok(still.air < 0.7, `snappy arc: ${still.air.toFixed(2)} s in the air`);
});

test('jump: let go early for a short hop; a press just before landing still jumps', () => {
  const a = newAvatar(); run(a, 1, { jump: true }); let top = 0;
  for (let i = 0; i < 200 && !a.ground; i++) { stepAvatar(a, B, {}); top = Math.max(top, a.y); }
  assert.ok(top < B.jumpHeight * 0.7, `short hop peaks at ${top.toFixed(2)}`);
  assert.ok(top > B.jumpHeight * 0.45, `even a quick tap clears something (${top.toFixed(2)})`);
  const b = newAvatar(); run(b, 1, { jump: true }); run(b, 5, {});
  while (b.y > 0.15) stepAvatar(b, B, {});
  const ev = run(b, secs(0.15), { jump: true });
  assert.equal(ev.filter(e => e.type === 'jump').length, 1, 'buffered press fires on landing');
});

test('jump feel: exact apex heights, a hang at the top while held, a faster fall capped at maxFall', () => {
  // the apex is where the numbers say (perches and scrambles are built on it), standing and at a full gallop
  for (const m of [0, 1]) {
    const a = newAvatar(); run(a, secs(3), fwd(m)); run(a, 1, { ...fwd(m), jump: true }); let top = 0;
    while (!a.ground) { stepAvatar(a, B, { ...fwd(m), jump: true }); top = Math.max(top, a.y); }
    const want = m ? B.jumpHeightRun : B.jumpHeight;
    assert.ok(Math.abs(top - want) < 0.04, `peaks at ${top.toFixed(3)} (want ${want})`);
  }
  // falling is quicker than rising
  const a = newAvatar(); run(a, 1, { jump: true }); let up = 1;
  while (a.vy > 0) { stepAvatar(a, B, { jump: true }); up++; }
  let down = 0; while (!a.ground) { stepAvatar(a, B, { jump: true }); down++; }
  assert.ok(down < up, `rises in ${up} steps, falls in ${down}`);
  // the hang: near the top a held jump moves slower than it would under plain gravity
  const b = newAvatar(); run(b, 1, { jump: true }); while (b.vy > B.apexBand * 0.5) stepAvatar(b, B, { jump: true });
  const v0 = b.vy; stepAvatar(b, B, { jump: true }); assert.ok(v0 - b.vy < B.gravity * AVATAR_DT * 0.9, 'gravity eases at the apex');
  // a long fall tops out at maxFall
  const c = newAvatar('beast', { y: 40 }); c.ground = false; for (let i = 0; i < secs(3); i++) stepAvatar(c, B, {});
  assert.ok(c.ground || -c.vy <= B.maxFall + 1e-9);
  const d = newAvatar('beast', { y: 400 }); d.ground = false; let vmax = 0; for (let i = 0; i < secs(4); i++) { stepAvatar(d, B, {}); vmax = Math.max(vmax, -d.vy); }
  assert.equal(vmax, B.maxFall);
});

test('air control: a running leap can be nudged sideways, and letting go of the stick stops it shorter', () => {
  const leap = input => { const a = newAvatar(); run(a, secs(3), fwd(1)); const z0 = a.z; run(a, 1, { ...fwd(1), jump: true }); while (!a.ground) stepAvatar(a, B, input(a)); return { z: a.z - z0, x: a.x }; };
  const full = leap(() => ({ ...fwd(1), jump: true })), short = leap(() => ({ jump: true })), side = leap(() => ({ x: 0.7, z: 0.7, jump: true }));
  assert.ok(short.z < full.z - 0.4, `let go: ${short.z.toFixed(2)} of ${full.z.toFixed(2)} units`);
  assert.ok(short.z > full.z * 0.6, 'but it still carries its momentum');
  assert.ok(side.x > 0.2, `nudged ${side.x.toFixed(2)} units sideways`);
});

test('steering is weak in the air', () => {
  const a = newAvatar(); run(a, secs(3), fwd(1)); run(a, 1, { ...fwd(1), jump: true });
  const h0 = a.heading; run(a, secs(0.3), { x: 1, z: 0, jump: true });
  const g = newAvatar(); run(g, secs(3), fwd(1)); const g0 = g.heading; run(g, secs(0.3), { x: 1, z: 0 });
  assert.ok(Math.abs(a.heading - h0) < Math.abs(g.heading - g0) * 0.5);
});

test('avatar state is plain data and replays exactly', () => {
  const script = i => ({ x: Math.sin(i / 40), z: Math.cos(i / 55), jump: i % 97 < 20 });
  const a = newAvatar(), b = newAvatar(); run(a, 600, script); run(b, 600, script);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const c = JSON.parse(JSON.stringify(a)); for (let i = 600; i < 1200; i++) { stepAvatar(a, B, script(i)); stepAvatar(c, B, script(i)); }
  assert.equal(JSON.stringify(c), JSON.stringify(a));
});

test('speed scale slows every gait alike and keeps the gait order', () => {
  const S = CONTENT.avatars.beast, k = S.speedScale;
  assert.ok(k > 0 && k <= 1);
  assert.equal(topSpeed(S), S.maxSpeed * k);
  for (const m of [0.2, 0.5, 1]) assert.ok(Math.abs(speedForStick(S, m) - k * speedForStick(B, m)) < 1e-9);
  const seen = [];
  for (const m of [0.2, 0.4, 0.62, 0.82, 1]) { const a = newAvatar(); run(a, secs(4), fwd(m), S); seen.push(a.gait); }
  assert.deepEqual(seen, ['stalk', 'walk', 'trot', 'lope', 'gallop']);
  // build-up time is the same as at scale 1: a full gallop after about 1.75 s
  const a = newAvatar(); run(a, secs(1.75), fwd(1), S); assert.ok(a.speed > topSpeed(S) * 0.97, `full gallop (${a.speed.toFixed(3)})`);
});
