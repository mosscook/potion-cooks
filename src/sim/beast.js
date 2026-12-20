// The Beast's abilities (Moss, 2026-12-16): the rooted wrecking-ball tail and the camouflage burst. Numbers in
// content/avatars.js (AVATARS.beast.tail, AVATARS.beast.camo). Pure like the rest of the sim.
//
// Tail swing. While the 'avatar' command's tail flag is held (and the Beast is on the ground), the Beast roots to the
// spot: it skids to a stop, can't run or jump, and a big white brew applicator ball grows on its tail tip. The tail
// wish (tx, tz: world-space direction, length 0..1, the look stick turned by the camera) swings the ball round the
// hips like a wrecking ball: a spring pulls the ball toward the stick's direction, so a flick whips it across and
// stirring the stick spins it. The body swivels on the spot to keep the tail behind it. Let go and it runs again
// while the ball shrinks away. A ball moving fast enough is a white-brew hit on whatever it passes through (the same
// targets the Waiter's mace can hit); very fast counts twice; each target only once per `again` seconds.
//
//   av.tail = { on, g (grown 0..1), a (world angle of the ball round the hips; 0 = +z), w (spin, rad/s), cd: { id: s } }
//   stepBeast(av, cfg, input, dt, groundAt, targets) -> events: { type: 'tail', on } | { type: 'swing' }
//     | { type: 'hit', id, by: 'tail', power, hits, x, y, z }
//
// Camouflage. The 'camo' command starts a burst of cfg.camo.time seconds in which no spirit can see, hear or catch the
// Beast (camouflaged(av); the bramble shadows ask it). It recharges for cfg.camo.recharge seconds after it ends.
//   av.camo = seconds left, av.camoCD = recharge left. Events camo { pid } (on), camoOff { pid }, camoReady { pid }.
import { clamp, angDiff } from './math.js';
import { stepAvatar } from './avatar.js';
import { levelCfg } from './levels.js';
import { stepRide } from './orb.js';
import { pouncePressed, startPounce, stepPounce } from './pounce.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);

// where the tail ball is: { x, y, z, r (its radius now), R (hips to ball) }; null with no ball out
export function tailBall(av, cfg) {
  const t = av.tail, T = cfg.tail; if (!t || !T) return null;
  const R = T.reach * (0.35 + 0.65 * t.g);
  return { x: av.x + Math.sin(t.a) * R, y: av.y + T.height * (0.5 + 0.5 * t.g), z: av.z + Math.cos(t.a) * R, r: T.ball * t.g, R };
}
// true while the Beast is camouflaged: no spirit can see, hear or catch it
export const camouflaged = av => !!av && av.camo > 0;
// is the tail rooting the Beast right now (no running or jumping)?
export const rooted = av => !!av?.tail?.on;

// one Beast step: curled up in its rolling orb (sim/orb.js), crouched or leaping in its pounce (sim/pounce.js), the tail
// swing when its flag is held, otherwise the ordinary run (sim/avatar.js)
export function stepBeast(av, cfg, input = {}, dt, groundAt = null, targets = null) {
  if (av.ride) return stepRide(av, cfg, input, dt, groundAt);
  // the potion pounce (sim/pounce.js): a press (any time it's on its feet) drops it into a crouch, then it leaps
  const pv = pouncePressed(av, input) ? startPounce(av, cfg, input) : null;
  if (av.pounce) { const e = stepPounce(av, cfg, input, dt, groundAt, targets); return pv ? pv.concat(e) : e; }
  const T = cfg.tail, ev = [];
  const want = !!(T && input.tail && (av.ground || av.tail?.on));
  if (want && !av.tail) av.tail = { on: false, g: 0, a: wrap(av.heading + Math.PI), w: 0, cd: {} };
  const t = av.tail;
  if (t) {
    if (want !== t.on) { t.on = want; ev.push({ type: 'tail', on: want }); }
    t.g = approach(t.g, want ? 1 : 0, dt / (want ? T.grow : T.shrink));
    for (const k in t.cd) if ((t.cd[k] -= dt) <= 0) delete t.cd[k];
  }
  if (!t?.on) {
    stepAvatar(av, cfg, input, dt, groundAt);   // (its jump, land and gait events stay client-side, as before)
    if (t) { t.w *= Math.exp(-T.drag * dt); t.a = wrap(t.a + t.w * dt); if (t.g <= 0) delete av.tail; }
    return ev;
  }
  // rooted: no running and no jumping; it skids to a stop
  const heading = av.heading;
  stepAvatar(av, cfg, { x: 0, z: 0, jump: false }, dt, groundAt);
  const k = Math.exp(-T.root * dt); av.vx *= k; av.vz *= k; av.speed *= k; av.jumpBuf = 0;
  // the swing: a spring toward the stick's direction, with drag; a flick whips it across, stirring spins it
  let tx = +input.tx || 0, tz = +input.tz || 0; const m = Math.min(1, Math.hypot(tx, tz));
  const pull = m > T.dead ? T.pull * angDiff(t.a, Math.atan2(tx, tz)) * m : 0;
  t.w = clamp(t.w + (pull - T.drag * t.w) * dt, -T.spin, T.spin);
  t.a = wrap(t.a + t.w * dt);
  // the body swivels on the spot to keep the tail behind it
  const turn = clamp(angDiff(heading, t.a + Math.PI) * T.swivel, -T.swivelMax, T.swivelMax);
  av.heading = wrap(heading + turn * dt); av.yawRate = turn;
  // hits: a grown ball moving fast enough, through a target's hit cylinder
  const b = tailBall(av, cfg), v = Math.abs(t.w) * b.R;
  if (v > T.whoosh && !t.loud) { t.loud = true; ev.push({ type: 'swing' }); } else if (v < T.whoosh * 0.6) delete t.loud;
  if (t.g >= T.ready && v >= T.hitSpeed && targets) {
    for (const o of targets) {
      if (t.cd[o.id] > 0) continue;
      const cy = o.y + o.h;
      if (Math.hypot(o.x - b.x, o.z - b.z) > b.r + o.r || Math.abs(cy - b.y) > b.r + o.h) continue;
      const hard = v >= T.hardSpeed;
      t.cd[o.id] = T.again;
      ev.push({ type: 'hit', id: o.id, by: 'tail', power: hard ? 1.5 : 1, hits: hard ? 2 : 1, x: +o.x.toFixed(2), y: +cy.toFixed(2), z: +o.z.toFixed(2) });
    }
  }
  return ev;
}

// ---------------------------------------------------------------- camouflage
export function startCamo(av, cfg) {
  const C = cfg.camo; if (!C || av.camo > 0 || av.camoCD > 0) return false;
  av.camo = C.time; return true;
}
// count the burst and its recharge down; returns 'off' when the burst ends, 'ready' when it can be used again
export function stepCamo(av, cfg, dt) {
  if (av.camo > 0) { av.camo = Math.max(0, av.camo - dt); if (av.camo <= 0) { av.camoCD = cfg.camo.recharge; delete av.camo; return 'off'; } }
  else if (av.camoCD > 0) { av.camoCD = Math.max(0, av.camoCD - dt); if (av.camoCD <= 0) { delete av.camoCD; return 'ready'; } }
  return null;
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// (the tail swing itself runs inside the avatar step in sim.js, through stepBeast, so it is predicted like running)
const beastsOut = S => Object.values(S.players).filter(p => p.mode === 'exit' && p.av?.kind === 'beast');
export const feature = {
  id: 'beast', order: 61, live: true,
  step(S, world, dt, ev) {
    if (!world.content.avatars.beast?.camo) return;
    for (const p of beastsOut(S)) {
      const r = stepCamo(p.av, levelCfg(S, world, p, world.content.avatars.beast), dt);   // Spark recharges it sooner (sim/levels.js)
      if (r === 'off') ev.push({ type: 'camoOff', pid: p.id });
      else if (r === 'ready') ev.push({ type: 'camoReady', pid: p.id });
    }
  },
  commands: {
    camo: { doc: 'the Beast vanishes from every spirit for a few seconds (AVATARS.beast.camo), then recharges', run(S, world, p, c, ev) {
      if (p.mode !== 'exit' || p.av?.kind !== 'beast') return;
      if (startCamo(p.av, world.content.avatars.beast)) ev.push({ type: 'camo', pid: p.id });
    } },
  },
};
