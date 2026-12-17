// Waiter avatar rules: a nimble stick frame that runs, double jumps, roll dashes, locks on to spirits and energizes
// them with white brew, up close with a mace and from range with a bow. Pure like the rest of the sim: the state is a
// plain JSON-safe object (arrows included), input is plain data, randomness comes from the state's own seed.
// It steps at AVATAR_HZ like the Beast.
//
//   const w = newWaiter({ seed: 7 });
//   const events = stepWaiter(w, CONTENT.avatars.waiter, input, AVATAR_DT, { targets, groundAt });
//
// input: x, z      wished direction in world space, length 0..1 (move stick turned by the camera)
//        jump      jump button held            roll    roll button held (a press starts a roll / air dash)
//        attack    mace button held (a press swings; pressing again during a swing queues the next hit of the combo)
//        bow       bow button held: archery mode. The arrow draws while held and looses on release.
//        bomb      bomb button held: lifts a white brew bomb overhead, throws farther the longer it is held, lobs it on
//                  release (onto the locked target if any). bombTap: a press that may already be over (it still lifts and throws)
//        bombYaw, bombDist  while the bomb is held, where it is aimed (Moss 2026-12-16: the held Bomb button is an aim
//                  stick, like the bow): a world yaw and a share 0..1 of minDist..maxDist. Once aimed, the throw goes
//                  there (not at the locked spirit, and holding no longer winds it farther) and the Waiter faces it
//        shotTap   a quick bow press while locked on that may already be over (it still shoots at the locked spirit)
//        aimYaw, aimPitch   where the bow points (world yaw like heading, pitch up +), from the first-person camera
//        lock      lock button held (a press locks the soft target, or lets go)
//        lockId    lock this target now (a tap on a spirit)       cycle  -1 / 1 switches the lock to the next target
//        squeeze   attack button held, with the bulb squeezer in hand (s.gear 'squeezer'): squirts again every rate s
// s.potion (null = white brew, else a drink index) and s.gear ('mace' | 'squeezer') are set by the caller (the game: the
// player's kit, sim/waiter-kit.js). Each hit event carries the potion it was made with (projectiles keep theirs).
// world: targets [{ id, x, y, z, r, h, nolock }] things that can be hit (h = height of their middle above y, r = radius;
//          nolock: never picked or locked, like the energy caches)
//        groundAt(x, z) ground height, flat 0 if left out
// Events: jump { n, power } (n 0 = from the ground, 1+ = air jumps) | land { impact } | roll { air, dx, dz } |
//   gait { gait } | swing { n, slam } | hit { id, by: 'mace' | 'arrow', power, x, y, z } | nock | loose { id, power, spread } |
//   thunk { id } (arrow in the ground) | lock { id } | unlock | mode { mode } | empty (no brew to nock or to bomb) |
//   lift (a bomb goes up overhead) | lob { id, x, z (where it will land) } | boom { id, x, y, z } (then a hit with by 'bomb',
//   hits n and bomb (its id), for everything in the splash) | squirt { id } (the squeezer; its hits have by 'squirt')
import { clamp, lerp, angDiff } from './math.js';
import { nextRandom } from './rng.js';
import { speedForStick, gaitFor, speedScale, AVATAR_DT } from './avatar.js';

export function newWaiter({ x = 0, y = 0, z = 0, heading = 0, seed = 1 } = {}) {
  return {
    kind: 'waiter', x, y, z, vx: 0, vy: 0, vz: 0, heading, yawRate: 0, speed: 0, accel: 0,
    ground: true, rising: false, sinceGround: 0, jumpBuf: 0, airJumps: 0, airDashes: 0, gait: 'stand', t: 0,
    held: { jump: false, roll: false, attack: false, lock: false, bow: false, cycle: 0 },
    roll: 0, rollT: 0, rollX: 0, rollZ: 1, rollCd: 0, rollAir: false,
    lock: null, soft: null, mode: 'mace',
    swing: { n: -1, t: 0, queued: false, hit: [] },
    bow: { phase: 'idle', t: 0, draw: 0, hold: 0, spread: 0, nocked: false },
    aimYaw: heading, aimPitch: 0,
    arrows: [], nextArrow: 1, brew: 1, rng: seed | 0,
    bomb: { phase: 'none', t: 0, charge: 0, cd: 0, seen: false, release: false, aimed: false, yaw: 0, dist: 0 }, bombs: [],
    potion: null, gear: 'mace', drops: [], sqCd: 0,
  };
}

const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const rnd = s => { const [n, r] = nextRandom(s.rng); s.rng = n; return r; };

// mace swing timing for combo hit n: [windup, active, recover]
export function swingTimes(M, n) {
  const k = n === M.combo - 1 ? M.slam : 1;
  return [M.windup * k, M.active * (n === M.combo - 1 ? 1.25 : 1), M.recover * k];
}

// the best target in front of the frame: near, and close to where it faces (or `yaw`); null if none in range
export function pickTarget(s, targets, L, yaw = s.heading) {
  let best = null, bs = Infinity;
  for (const t of targets) {
    if (t.nolock) continue;
    const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz);
    if (d > L.range) continue;
    const a = Math.abs(angDiff(yaw, Math.atan2(dx, dz)));
    if (a > L.cone && d > 1.2) continue;
    const score = d + a * L.anglePenalty;
    if (score < bs) { bs = score; best = t.id; }
  }
  return best;
}

// the next target to the right (dir 1) or left (dir -1) of the current one, as seen from behind the frame
export function cycleTarget(s, targets, cur, dir, L) {
  const base = Math.atan2(cur.x - s.x, cur.z - s.z);
  let best = null, ba = Infinity, far = null, fa = -Infinity;
  for (const t of targets) {
    if (t.nolock || t.id === cur.id || Math.hypot(t.x - s.x, t.z - s.z) > L.range) continue;
    // heading grows toward +x, which is screen left with the camera behind: right is a negative turn
    let a = -dir * angDiff(base, Math.atan2(t.x - s.x, t.z - s.z));
    if (a <= 0) a += Math.PI * 2;
    if (a < ba) { ba = a; best = t.id; }
    if (a > fa) { fa = a; far = t.id; }
  }
  return best ?? far ?? cur.id;
}

// does the segment a -> b pass within r of point c? returns the hit point or null
function segHit(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz;
  const u = l ? clamp(((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / l, 0, 1) : 0;
  const px = ax + dx * u, py = ay + dy * u, pz = az + dz * u;
  return (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2 <= r * r ? { x: px, y: py, z: pz } : null;
}

export function bowSpread(s, cfg) {
  const B = s.bow, bc = cfg.bow, d = B.draw, e = d * d * (3 - 2 * d);
  let sp = lerp(bc.spreadMax, bc.spreadMin, e);
  const top = cfg.maxSpeed * speedScale(cfg);
  return sp + bc.moveSpread * clamp(s.speed / top, 0, 1) + (s.ground ? 0 : bc.airSpread);
}

// where a bomb thrown now would go: leaves from overhead, lands `charge` of the way from minDist to maxDist ahead, or on
// the target tg ({ x, y, z, h }) if given. Returns the start point, velocity, landing point and flight time. Pure: the
// client draws the arc from it.
// Aimed (s.bomb.aimed), it lands at the aim's yaw and distance instead, whatever is locked.
export function bombThrow(s, cfg, tg = null, groundAt = null) {
  const C = cfg.bomb, K = cfg.scale ?? 1, h = s.heading, A = s.bomb?.aimed ? s.bomb : null;
  const x = s.x + Math.sin(h) * 0.06 * K, y = s.y + C.height * K, z = s.z + Math.cos(h) * 0.06 * K;
  let tx, ty, tz;
  if (A) { const d = lerp(C.minDist, C.maxDist, clamp(A.dist, 0, 1)); tx = s.x + Math.sin(A.yaw) * d; tz = s.z + Math.cos(A.yaw) * d; ty = groundAt ? groundAt(tx, tz) : 0; }
  else if (tg) { tx = tg.x; tz = tg.z; ty = tg.y + (tg.h || 0); }
  else { const d = lerp(C.minDist, C.maxDist, clamp(s.bomb?.charge || 0, 0, 1)); tx = s.x + Math.sin(h) * d; tz = s.z + Math.cos(h) * d; ty = groundAt ? groundAt(tx, tz) : 0; }
  const T = clamp(Math.hypot(tx - x, tz - z) * C.flightPerUnit, ...C.flight), g = C.gravity;
  return { x, y, z, vx: (tx - x) / T, vy: (ty - y + 0.5 * g * T * T) / T, vz: (tz - z) / T, tx, ty, tz, T };
}

export function stepWaiter(s, cfg, input = {}, dt = AVATAR_DT, world = {}) {
  const ev = [], targets = world.targets || [], H = s.held, K = cfg.scale ?? 1;   // K: body size (eyes, mace reach)
  const press = k => { const v = !!input[k], p = v && !H[k]; H[k] = v; return p; };
  const jumpP = press('jump'), rollP = press('roll'), atkP = press('attack'), lockP = press('lock');
  const bowHeld = !!input.bow, bowR = !bowHeld && H.bow; H.bow = bowHeld;
  const cyc = Math.sign(+input.cycle || 0), cycP = cyc !== 0 && cyc !== H.cycle; H.cycle = cyc;
  const bombHeld = !!input.bomb, bombP = (bombHeld && !H.bomb) || !!input.bombTap; H.bomb = bombHeld;
  s.bomb ??= { phase: 'none', t: 0, charge: 0, cd: 0, seen: false, release: false }; s.bombs ??= [];   // states from before bombs
  s.drops ??= []; s.sqCd ??= 0;   // ...and before the squeezer
  const potion = s.potion ?? null, squeezer = s.gear === 'squeezer' && !!cfg.squeezer;
  if (Number.isFinite(input.aimYaw)) s.aimYaw = wrapAngle(input.aimYaw);
  if (Number.isFinite(input.aimPitch)) s.aimPitch = clamp(input.aimPitch, -1.3, 1.3);
  const L = cfg.lock, M = cfg.mace, bc = cfg.bow, R = cfg.roll, B = s.bow, sw = s.swing, BM = cfg.bomb, bb = s.bomb;
  const k = speedScale(cfg), top = cfg.maxSpeed * k, sp01 = clamp(s.speed / top, 0, 1), prevSpeed = s.speed;
  const byId = id => targets.find(t => t.id === id) || null;

  // ---- targeting: the soft target is what the mind eye is watching; lock holds one
  s.soft = pickTarget(s, targets, L);
  if (input.lockId != null && byId(input.lockId)) { if (s.lock !== input.lockId) ev.push({ type: 'lock', id: input.lockId }); s.lock = input.lockId; }
  else if (lockP) {
    if (s.lock != null) { s.lock = null; ev.push({ type: 'unlock' }); }
    else if (s.soft != null) { s.lock = s.soft; ev.push({ type: 'lock', id: s.lock }); }
  }
  let tg = s.lock != null ? byId(s.lock) : null;
  if (s.lock != null && (!tg || Math.hypot(tg.x - s.x, tg.z - s.z) > L.lose)) { s.lock = null; tg = null; ev.push({ type: 'unlock' }); }
  if (tg && cycP) { const id = cycleTarget(s, targets, tg, cyc, L); if (id !== s.lock) { s.lock = id; tg = byId(id); ev.push({ type: 'lock', id }); } }

  // ---- input direction
  let wx = +input.x || 0, wz = +input.z || 0, m = Math.hypot(wx, wz);
  if (m > 1) { wx /= m; wz /= m; m = 1; }
  const dx = m > 1e-4 ? wx / m : 0, dz = m > 1e-4 ? wz / m : 0;

  // ---- roll dash
  s.rollCd = Math.max(0, s.rollCd - dt);
  if (rollP && s.roll <= 0 && s.rollCd <= 0 && (s.ground || s.airDashes < R.airDashes)) {
    const rx = m > 0.2 ? dx : Math.sin(s.heading), rz = m > 0.2 ? dz : Math.cos(s.heading);
    s.roll = R.time; s.rollT = 0; s.rollX = rx; s.rollZ = rz; s.rollAir = !s.ground;
    if (!s.ground) { s.airDashes++; s.vy = Math.max(0, s.vy) * 0.3; }
    if (!tg) s.heading = Math.atan2(rx, rz);
    sw.n = -1; sw.queued = false; bb.phase = 'none'; bb.charge = 0;   // a roll drops the bomb back into the tank (it costs nothing until thrown)
    if (s.mode === 'bow') { s.mode = 'mace'; B.draw = 0; B.hold = 0; if (B.phase === 'draw') B.phase = 'ready'; ev.push({ type: 'mode', mode: 'mace' }); }
    ev.push({ type: 'roll', air: s.rollAir, dx: rx, dz: rz });
  }

  // ---- bow (Moss 2026-12-16: on and off at once): bow mode lasts exactly as long as the button is held. An arrow
  // waits on the string, so raising the bow starts drawing at once; let go to loose (or, before minDraw, to lower it).
  // Locked on, any release looses straight at the locked spirit (at least lockPower), from behind the Waiter.
  // After a shot the next arrow reloads (recover, then nock) whichever mode the Waiter is in.
  const nockNow = () => {   // an arrow onto the string straight away
    if (s.brew < bc.cost) { if (B.phase !== 'empty') { B.phase = 'empty'; ev.push({ type: 'empty' }); } return; }
    s.brew -= bc.cost; B.nocked = true; B.phase = 'ready'; B.t = 0; ev.push({ type: 'nock' });
  };
  const reload = () => {
    if (s.brew < bc.cost) { B.phase = 'empty'; ev.push({ type: 'empty' }); return; }
    s.brew -= bc.cost; B.phase = 'nock'; B.t = 0; B.draw = 0; B.hold = 0; ev.push({ type: 'nock' });
  };
  // loose the arrow on the string: along the aim, thrown off by the current spread; locked on, lobbed onto the spirit
  const shoot = power => {
    const v = lerp(bc.speedMin, bc.speedMax, power ** 1.5), ex = s.x, ey = s.y + cfg.eyeHeight * K, ez = s.z;
    let yaw = s.aimYaw, pitch = s.aimPitch, spread = bowSpread(s, cfg);
    if (tg) {
      const ddx = tg.x - ex, ddz = tg.z - ez, d = Math.max(0.1, Math.hypot(ddx, ddz)), dy = tg.y + (tg.h || 0) - ey, g = bc.gravity, q = v ** 4 - g * (g * d * d + 2 * dy * v * v);
      yaw = Math.atan2(ddx, ddz); pitch = q >= 0 ? Math.atan((v * v - Math.sqrt(q)) / (g * d)) : Math.PI / 4;
      spread = bc.lockSpread; s.aimYaw = yaw; s.aimPitch = clamp(pitch, -1.3, 1.3); s.heading = yaw;
    }
    const a = spread * Math.sqrt(rnd(s)), th = rnd(s) * Math.PI * 2;
    yaw += a * Math.cos(th) / Math.max(0.3, Math.cos(pitch)); pitch += a * Math.sin(th);
    const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch), id = s.nextArrow++;
    s.arrows.push({ id, x: ex + fx * 0.3 * K, y: ey + (fy * 0.3 - 0.04) * K, z: ez + fz * 0.3 * K, vx: fx * v + s.vx * 0.5, vy: fy * v, vz: fz * v + s.vz * 0.5, t: 0, stuck: false, potion });
    ev.push({ type: 'loose', id, power, spread, locked: !!tg, potion });
    B.phase = 'loose'; B.t = 0; B.nocked = false; B.draw = 0; B.hold = 0;
  };
  if (B.phase === 'loose' || B.phase === 'nock') {
    B.t += dt;
    if (B.phase === 'loose' && B.t >= bc.recover) reload();
    if (B.phase === 'nock' && B.t >= bc.nock) { B.nocked = true; B.phase = 'ready'; B.t = 0; }
  }
  if (bowHeld && s.mode !== 'bow' && s.roll <= 0) { s.mode = 'bow'; bb.phase = 'none'; bb.charge = 0; sw.n = -1; sw.queued = false; ev.push({ type: 'mode', mode: 'bow' }); }
  if (s.mode === 'bow') {
    if ((B.phase === 'idle' || B.phase === 'empty' || (B.phase === 'ready' && !B.nocked)) && bowHeld) nockNow();
    if (B.phase === 'ready' && B.nocked && bowHeld) { B.phase = 'draw'; B.t = 0; B.draw = 0; B.hold = 0; }
    if (B.phase === 'draw') {
      if (bowHeld) { B.draw = Math.min(1, B.draw + dt / bc.draw); if (B.draw >= 1) B.hold += dt; }
      else if (B.draw >= bc.minDraw || tg) {
        shoot(tg ? Math.max(B.draw, bc.lockPower) : B.draw);
      } else { B.phase = 'ready'; B.draw = 0; B.hold = 0; }
    }
    B.spread = B.phase === 'draw' ? bowSpread(s, cfg) : bc.spreadMax;
    if (!bowHeld) { s.mode = 'mace'; ev.push({ type: 'mode', mode: 'mace' }); }   // let go: the mace is back at once
  }
  if (bowR && s.mode !== 'bow' && B.phase === 'draw') B.phase = 'ready';
  // a quick press of the bow while locked on that came and went between steps still shoots
  if (input.shotTap && tg && s.mode !== 'bow' && s.roll <= 0 && (B.phase === 'ready' || B.phase === 'idle' || B.phase === 'empty')) {
    if (!B.nocked) nockNow();
    if (B.nocked) shoot(bc.lockPower);
  }

  // ---- mace: three-hit combo, each press during a swing queues the next one
  const startSwing = n => {
    sw.n = n; sw.t = 0; sw.queued = false; sw.hit = [];
    if (tg) s.heading = Math.atan2(tg.x - s.x, tg.z - s.z);
    else if (m > 0.3) s.heading = Math.atan2(dx, dz);
    if (s.ground) { const l = M.lunge * (n === M.combo - 1 ? 1.2 : 1); s.vx += Math.sin(s.heading) * l; s.vz += Math.cos(s.heading) * l; }
    ev.push({ type: 'swing', n, slam: n === M.combo - 1 });
  };
  if (atkP && !squeezer && s.mode === 'mace' && s.roll <= 0 && bb.phase === 'none') {
    if (sw.n < 0) startSwing(0);
    else if (sw.n < M.combo - 1) sw.queued = true;   // buffered: the next hit starts when this one connects
  }
  if (sw.n >= 0) {
    sw.t += dt;
    const [wu, ac, rc] = swingTimes(M, sw.n), slam = sw.n === M.combo - 1;
    if (sw.t >= wu && sw.t <= wu + ac + dt) {
      const reach = (slam ? M.slamReach : M.reach) * K, arc = slam ? 1.2 : M.arc;
      for (const t of targets) {
        if (sw.hit.includes(t.id)) continue;
        const ox = t.x - s.x, oz = t.z - s.z, d = Math.hypot(ox, oz), r = (t.r || 0.3) + (M.hitPad || 0);
        if (d > reach + r || Math.abs(t.y + (t.h || 0) - s.y - 0.5 * K) > M.height) continue;
        if (d > r && Math.abs(angDiff(s.heading, Math.atan2(ox, oz))) > arc / 2) continue;
        sw.hit.push(t.id);
        const hd = Math.min(d, reach);
        ev.push({ type: 'hit', id: t.id, by: 'mace', power: slam ? 1.5 : 1, x: s.x + ox / (d || 1) * hd, y: t.y + (t.h || 0), z: s.z + oz / (d || 1) * hd, potion });
      }
    }
    if (sw.queued && sw.t >= wu + ac) startSwing(sw.n + 1);
    else if (sw.t >= wu + ac + rc) { sw.n = -1; sw.queued = false; }
  }

  // ---- bulb squeezer (in place of the mace when s.gear is 'squeezer'): a press, or the button held, squirts a short
  // jet of brew ahead (or arcing onto the locked spirit)
  const SQ = cfg.squeezer;
  if (SQ) s.sqCd = Math.max(0, s.sqCd - dt);
  if (squeezer && (atkP || input.squeeze) && s.sqCd <= 0 && s.mode === 'mace' && s.roll <= 0 && bb.phase === 'none') {
    if (s.brew < SQ.cost) { if (atkP) ev.push({ type: 'empty', squeezer: true }); }
    else {
      const ex = s.x, ey = s.y + SQ.height * K, ez = s.z, v = SQ.speed, g = SQ.gravity;
      let yaw = s.heading, pitch = SQ.pitch;
      if (tg) {
        const ddx = tg.x - ex, ddz = tg.z - ez, d = Math.max(0.1, Math.hypot(ddx, ddz)), dy = tg.y + (tg.h || 0) - ey, q = v ** 4 - g * (g * d * d + 2 * dy * v * v);
        yaw = Math.atan2(ddx, ddz); pitch = q >= 0 ? Math.atan((v * v - Math.sqrt(q)) / (g * d)) : Math.PI / 4; s.heading = yaw;
      } else if (m > 0.3) { yaw = Math.atan2(dx, dz); s.heading = yaw; }
      const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch), id = s.nextArrow++;
      s.drops.push({ id, x: ex + fx * 0.22 * K, y: ey + fy * 0.22 * K, z: ez + fz * 0.22 * K, vx: fx * v, vy: fy * v, vz: fz * v, t: 0, d: 0, potion });
      s.brew -= SQ.cost; s.sqCd = SQ.rate;
      ev.push({ type: 'squirt', id, potion });
    }
  }

  // ---- bomb: press to lift it overhead, hold to throw farther, let go to lob (at the locked spirit if there is one)
  if (BM) {
    bb.cd = Math.max(0, bb.cd - dt);
    if (bombP && bb.phase === 'none' && s.mode === 'mace' && s.roll <= 0 && bb.cd <= 0) {
      if (s.brew < BM.cost) ev.push({ type: 'empty', bomb: true });
      else { bb.phase = 'lift'; bb.t = 0; bb.charge = 0; bb.seen = false; bb.release = false; bb.aimed = false; sw.n = -1; sw.queued = false; ev.push({ type: 'lift' }); }
    }
    // aiming: the held button dragged like a stick. The last aim stays if the release arrives without one.
    if (bb.phase !== 'none' && input.bombDist != null && Number.isFinite(+input.bombDist) && Number.isFinite(+input.bombYaw)) {
      bb.aimed = true; bb.yaw = wrapAngle(+input.bombYaw); bb.dist = clamp(+input.bombDist, 0, 1);
    }
    if (bb.phase !== 'none') {
      // let go once it has been seen held; a press that came only as a tap (its held state never arrived during the lift)
      // throws as soon as the bomb is up
      bb.t += dt; if (bombHeld) bb.seen = true; else if (bb.seen) bb.release = true;
      if (bb.phase === 'lift' && bb.t >= BM.lift) { bb.phase = 'hold'; bb.t = 0; if (!bb.seen) bb.release = true; }
      if (bb.phase === 'hold') {
        if (!bb.release) bb.charge = bb.aimed ? bb.dist : Math.min(1, bb.charge + dt / BM.charge);
        else {
          if (bb.aimed) s.heading = bb.yaw;
          const b = bombThrow(s, cfg, tg, world.groundAt), id = s.nextArrow++;
          s.brew -= BM.cost; bb.phase = 'none'; bb.t = 0; bb.cd = BM.cooldown; bb.aimed = false;
          s.bombs.push({ id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, t: 0, potion });
          ev.push({ type: 'lob', id, x: b.tx, z: b.tz, charge: bb.charge, potion }); bb.charge = 0;
        }
      }
    }
  }

  // ---- facing: toward the stick, or the locked target (strafing), or the bow's aim
  const swinging = sw.n >= 0;
  let target = speedForStick(cfg, m);
  if (s.mode === 'bow') target *= bc.moveScale;
  else if (tg) target *= L.strafe;
  if (swinging) target *= M.moveScale;
  if (bb.phase !== 'none') target *= BM.moveScale;
  let face = null, turn = lerp(cfg.turnSlow, cfg.turnFast, sp01) * (s.ground ? 1 : cfg.airTurn);
  if (s.mode === 'bow') { face = s.aimYaw; turn = 40; }
  else if (bb.phase !== 'none' && bb.aimed) { face = bb.yaw; turn = 30; }
  else if (tg) { face = Math.atan2(tg.x - s.x, tg.z - s.z); turn = L.turn; }
  else if (target > 0 && !swinging) face = Math.atan2(dx, dz);
  const h0 = s.heading;
  if (face !== null && s.roll <= 0) { const d = angDiff(s.heading, face); s.heading = wrapAngle(s.heading + clamp(d * cfg.turnGain * dt, -turn * dt, turn * dt)); }
  s.yawRate = angDiff(h0, s.heading) / dt;

  // ---- velocity: straight toward the wished velocity (a nimble body); rolls drive it themselves
  if (s.roll > 0) {
    s.rollT += dt; const u = clamp(s.rollT / R.time, 0, 1), v = R.speed * (1 - 0.45 * u * u);
    s.vx = s.rollX * v; s.vz = s.rollZ * v;
    s.roll -= dt;
    if (s.roll <= 0) { s.roll = 0; s.vx *= R.keep; s.vz *= R.keep; s.rollCd = R.cooldown; }
  } else {
    const tvx = dx * target, tvz = dz * target, ex = tvx - s.vx, ez = tvz - s.vz, el = Math.hypot(ex, ez);
    const faster = target > s.speed + 1e-3;
    let rate = k * (faster ? lerp(cfg.accel, cfg.accelTop, sp01) : lerp(cfg.brake, cfg.brakeTop, sp01));
    if (!s.ground) rate *= cfg.airControl;
    const step = rate * dt;
    if (el > step) { s.vx += ex / el * step; s.vz += ez / el * step; } else { s.vx = tvx; s.vz = tvz; }
  }
  s.speed = Math.hypot(s.vx, s.vz);

  // ---- jumps: buffered, coyote time, one air jump (it can change direction); jumping out of a roll goes long
  if (jumpP) s.jumpBuf = cfg.jumpBuffer;
  s.sinceGround = s.ground ? 0 : s.sinceGround + dt;
  if (s.jumpBuf > 0 && !s.rising && (s.ground || s.sinceGround < cfg.coyote)) {
    const long = s.roll > 0 && !s.rollAir;
    s.vy = Math.sqrt(2 * cfg.gravity * lerp(cfg.jumpHeight, cfg.jumpHeightRun, sp01));
    if (long) { s.vx *= R.longJump; s.vz *= R.longJump; s.roll = 0; s.rollCd = R.cooldown; }
    s.ground = false; s.rising = true; s.jumpBuf = 0; s.sinceGround = cfg.coyote;
    ev.push({ type: 'jump', n: 0, power: sp01, long });
  } else if (jumpP && !s.ground && s.sinceGround >= cfg.coyote && s.airJumps < cfg.airJumps) {
    s.airJumps++; s.vy = Math.sqrt(2 * cfg.gravity * cfg.airJumpHeight); s.rising = true; s.jumpBuf = 0;
    if (m > 0.2 && s.roll <= 0) { const v = Math.max(s.speed * 0.85, speedForStick(cfg, m) * 0.8); s.vx = dx * v; s.vz = dz * v; s.speed = v; }
    ev.push({ type: 'jump', n: s.airJumps, power: sp01 });
  }
  s.jumpBuf = Math.max(0, s.jumpBuf - dt);
  if (!s.ground) {
    let g = cfg.gravity * (s.vy < 0 ? cfg.fallGravity : H.jump ? 1 : cfg.cutGravity);
    if (s.roll > 0 && s.rollAir) g *= R.airGravity;
    s.vy -= g * dt;
    if (s.vy <= 0) s.rising = false;
  }

  s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;
  const groundAt = world.groundAt, gy = groundAt ? groundAt(s.x, s.z) : 0;
  if (s.y <= gy) {
    if (!s.ground) {
      const impact = -s.vy, kk = 1 - cfg.landSlow * clamp(impact / 25, 0, 1);
      if (s.roll <= 0) { s.vx *= kk; s.vz *= kk; s.speed *= kk; }
      ev.push({ type: 'land', impact });
    }
    s.y = gy; s.vy = 0; s.ground = true; s.rising = false; s.airJumps = 0; s.airDashes = 0;
    if (s.rollAir) s.rollAir = false;
  } else if (s.ground) {
    if (s.y - gy < 0.25) s.y = gy; else s.ground = false;
  }

  // ---- arrows: fly with gravity, energize the first spirit they pass through, stick in the ground for a while
  for (let i = s.arrows.length - 1; i >= 0; i--) {
    const a = s.arrows[i];
    a.t += dt;
    if (a.stuck) { if (a.t > bc.stuck) s.arrows.splice(i, 1); continue; }
    a.vy -= bc.gravity * dt;
    const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt, nz = a.z + a.vz * dt;
    let hit = null;
    for (const t of targets) { const p = segHit(a.x, a.y, a.z, nx, ny, nz, t.x, t.y + (t.h || 0), t.z, (t.r || 0.3) + (bc.hitPad || 0)); if (p) { hit = { t, p }; break; } }
    if (hit) {
      const v = Math.hypot(a.vx, a.vy, a.vz);
      ev.push({ type: 'hit', id: hit.t.id, by: 'arrow', power: clamp(v / bc.speedMax, 0.3, 1), x: hit.p.x, y: hit.p.y, z: hit.p.z, arrow: a.id, potion: a.potion ?? null });
      s.arrows.splice(i, 1); continue;
    }
    const g2 = groundAt ? groundAt(nx, nz) : 0;
    if (ny <= g2) { a.x = nx; a.y = g2; a.z = nz; a.stuck = true; a.t = 0; ev.push({ type: 'thunk', id: a.id }); continue; }
    a.x = nx; a.y = ny; a.z = nz;
    if (a.t > bc.life) s.arrows.splice(i, 1);
  }

  // ---- bombs: fly with gravity and burst on the first thing they touch, or the ground; everything in the splash is hit
  for (let i = s.bombs.length - 1; i >= 0; i--) {
    const b = s.bombs[i];
    b.t += dt; b.vy -= BM.gravity * dt;
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, nz = b.z + b.vz * dt;
    let at = null;
    if (b.t > 0.06) for (const t of targets) { const p = segHit(b.x, b.y, b.z, nx, ny, nz, t.x, t.y + (t.h || 0), t.z, (t.r || 0.3) + 0.06); if (p) { at = p; break; } }
    const g2 = groundAt ? groundAt(nx, nz) : 0;
    if (!at && ny <= g2) at = { x: nx, y: g2, z: nz };
    if (at) {
      ev.push({ type: 'boom', id: b.id, x: at.x, y: at.y, z: at.z, potion: b.potion ?? null });
      for (const t of targets) {
        const cy = t.y + (t.h || 0);
        if (Math.hypot(t.x - at.x, cy - at.y, t.z - at.z) <= BM.splash + (t.r || 0.3)) ev.push({ type: 'hit', id: t.id, by: 'bomb', power: 1.5, hits: BM.hits, x: t.x, y: cy, z: t.z, bomb: b.id, potion: b.potion ?? null });
      }
    }
    if (at || b.t > BM.life) { s.bombs.splice(i, 1); continue; }
    b.x = nx; b.y = ny; b.z = nz;
  }

  // ---- squirts: a short jet that falls with gravity, gone past the squeezer's range; the first spirit it touches is hit
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const q = s.drops[i];
    q.t += dt; q.vy -= SQ.gravity * dt;
    const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt, nz = q.z + q.vz * dt;
    let hit = null;
    for (const t of targets) { const p = segHit(q.x, q.y, q.z, nx, ny, nz, t.x, t.y + (t.h || 0), t.z, (t.r || 0.3) + SQ.hitPad); if (p) { hit = { t, p }; break; } }
    if (hit) { ev.push({ type: 'hit', id: hit.t.id, by: 'squirt', power: 1, x: hit.p.x, y: hit.p.y, z: hit.p.z, drop: q.id, potion: q.potion ?? null }); s.drops.splice(i, 1); continue; }
    q.d += Math.hypot(nx - q.x, nz - q.z); q.x = nx; q.y = ny; q.z = nz;
    if (q.d > SQ.range || q.t > SQ.life || ny <= (groundAt ? groundAt(nx, nz) : 0)) s.drops.splice(i, 1);
  }

  s.brew = Math.min(cfg.brew.max, s.brew + cfg.brew.regen * dt);
  s.accel = (s.speed - prevSpeed) / dt;
  const gait = gaitFor(cfg, s.speed, s.gait);
  if (gait !== s.gait) { s.gait = gait; ev.push({ type: 'gait', gait }); }
  s.t += dt;
  return ev;
}
