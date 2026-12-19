// The Beast's stealth potion pounce (Moss, 2026-12-19): "a stealth potion pounce ability that is activated when
// camouflaged, like the waiter potion bombs, but instead the beast pounces with a potion in their mouth which bursts
// upon impact". Numbers in content/avatars.js (AVATARS.beast.pounce). Pure like the rest of the sim; it is part of the
// Beast's own step (sim/beast.js stepBeast), so it is predicted like running, and its hits land like the tail's.
//
// Only while camouflaged: press Pounce and the Beast drops into a crouch with a white brew bottle in its mouth, rooted
// to the spot. Like the Waiter's bomb, holding it longer aims farther (minDist to maxDist over `charge` s), and a thumb
// slid on the held button aims it (input.pounceDist, a share of the range; input.pounceYaw, the world direction: the
// view's forward when it isn't slid). Let go (after at least `crouch` s, so a tap still pounces) and it leaps in an
// arc onto the spot. Where it lands the bottle bursts: every spirit within `splash` takes `hits` white-brew hits, and
// the burst breaks cracked stones as a bomb does (sim/caches.js). The burst gives the Beast away: its camouflage ends
// there (and starts recharging).
//
//   av.pounce = { ph: 'crouch' | 'leap', t (s in this phase), k (0..1 of the range), yaw, tx, tz (the leap's spot) }
//   input: pounce (held), pounceN (the client's count of Pounce presses: a new number is a press, so a tap that is over
//     before the room's next step still counts), pounceYaw, pounceDist. av.pounceN = the last count it has seen.
//   events (as the 'avatar' events: sim.js sends them out as 'av' with act = type): crouch | pounce { x, z } (it leaps)
//     | boom { x, y, z, by: 'pounce' } (the burst) | hit { id, by: 'pounce', power, hits, x, y, z } per spirit
import { clamp, lerp, angDiff } from './math.js';
import { stepAvatar } from './avatar.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = v => +v.toFixed(2);

// can this Beast start a pounce now? (camouflaged, on its feet, not swinging its tail or rolling in its orb)
export const canPounce = (av, cfg) => !!(cfg.pounce && av && av.camo > 0 && av.ground && !av.pounce && !av.ride && !av.climb && !av.tail?.on);
// how far a pounce with share k of the range goes
export const pounceDist = (P, k) => lerp(P.minDist, P.maxDist, clamp(k, 0, 1));
// where a pounce let go now would land (the aim ring the client draws while crouched): { x, z, d }
export function pounceSpot(av, cfg) {
  const P = cfg.pounce, c = av.pounce; if (!P || !c) return null;
  if (c.ph === 'leap') return { x: c.tx, z: c.tz, d: Math.hypot(c.tx - av.x, c.tz - av.z) };
  const d = pounceDist(P, c.k);
  return { x: av.x + Math.sin(c.yaw) * d, z: av.z + Math.cos(c.yaw) * d, d };
}

// was Pounce pressed since the last step? (the first count an avatar sees is where it starts, not a press)
export function pouncePressed(av, input) {
  const n = input.pounceN; if (n === undefined || n === null) return false;
  if (av.pounceN === undefined) { av.pounceN = n; return false; }
  if (n === av.pounceN) return false;
  av.pounceN = n; return true;
}
// a press of Pounce: start the crouch if it can (a press when it can't is spent). Returns the events.
export function startPounce(av, cfg, input) {
  if (!canPounce(av, cfg)) return [];
  const yaw = Number.isFinite(+input.pounceYaw) && input.pounceYaw !== null ? +input.pounceYaw : av.heading;
  av.pounce = { ph: 'crouch', t: 0, k: 0, yaw: wrap(yaw), tx: 0, tz: 0 };
  delete av.tail; av.jumpBuf = 0;
  return [{ type: 'crouch' }];
}

// one step of a Beast in its pounce (from sim/beast.js stepBeast)
export function stepPounce(av, cfg, input, dt, groundAt = null, targets = null) {
  const P = cfg.pounce, c = av.pounce, ev = [];
  if (!P) { delete av.pounce; return ev; }
  c.t += dt;
  if (c.ph === 'crouch') {
    // rooted, as in the tail swing: it skids to a stop and turns to face its aim
    stepAvatar(av, cfg, { x: 0, z: 0, jump: false }, dt, groundAt);
    const k = Math.exp(-P.root * dt); av.vx *= k; av.vz *= k; av.speed *= k; av.jumpBuf = 0;
    if (Number.isFinite(+input.pounceYaw) && input.pounceYaw !== null) c.yaw = wrap(+input.pounceYaw);
    if (input.pounceDist != null && Number.isFinite(+input.pounceDist)) c.k = clamp(+input.pounceDist, 0, 1);   // aimed with the thumb
    else if (input.pounce) c.k = Math.min(1, c.k + dt / P.charge);                                          // held: farther with time
    const d0 = angDiff(av.heading, c.yaw), turn = clamp(d0 * 12, -P.turn, P.turn);
    av.heading = wrap(av.heading + turn * dt); av.yawRate = turn;
    if (!av.ground) { delete av.pounce; return ev; }   // knocked off its feet (it can't be, today): no pounce
    if (input.pounce || c.t < P.crouch) return ev;
    // let go: leap in an arc onto the spot
    const s = pounceSpot(av, cfg), T = clamp(s.d * P.flightPerUnit, P.flight[0], P.flight[1]), ty = groundAt ? groundAt(s.x, s.z) : 0;
    c.ph = 'leap'; c.t = 0; c.tx = r2(s.x); c.tz = r2(s.z);
    av.heading = c.yaw; av.yawRate = 0;
    av.vx = (s.x - av.x) / T; av.vz = (s.z - av.z) / T; av.speed = Math.hypot(av.vx, av.vz);
    av.vy = (ty - av.y + 0.5 * P.gravity * T * T) / T;
    av.ground = false; av.rising = true; av.air = 0; av.sinceGround = cfg.coyote ?? 0;
    ev.push({ type: 'pounce', x: c.tx, z: c.tz });
    return ev;
  }
  // the leap: a plain ballistic arc (rocks and perch walls can still push it aside, sim.js)
  const y0 = av.y;
  av.x += av.vx * dt; av.z += av.vz * dt; av.y += av.vy * dt - 0.5 * P.gravity * dt * dt; av.vy -= P.gravity * dt; av.t += dt;   // (exact for an arc)
  av.accel = 0; av.jumpBuf = 0; av.yawRate = 0;
  const gy = groundAt ? groundAt(av.x, av.z) : 0;
  if (av.vy > 0 || av.y > gy) return ev;
  // down: back to where it met the ground within this step; the bottle bursts, and the Beast is seen again
  const back = y0 > av.y ? clamp((gy - av.y) / (y0 - av.y), 0, 1) * dt : 0;
  av.x -= av.vx * back; av.z -= av.vz * back;
  av.y = groundAt ? groundAt(av.x, av.z) : 0; av.ground = true; av.rising = false; av.air = 0; av.sinceGround = 0; av.held = !!input.jump;
  av.vx *= P.keep; av.vz *= P.keep; av.speed = Math.hypot(av.vx, av.vz); av.vy = 0;
  delete av.pounce;
  if (av.camo > 0) av.camo = 1e-6;   // (sim/beast.js stepCamo ends it on the room's next step: camoOff, then the recharge)
  const y = av.y + P.height;
  ev.push({ type: 'boom', by: 'pounce', x: r2(av.x), y: r2(y), z: r2(av.z) });
  if (targets) for (const o of targets) {
    const cy = o.y + o.h;
    if (Math.hypot(o.x - av.x, o.z - av.z) > P.splash + o.r || Math.abs(cy - y) > P.splash + o.h) continue;
    ev.push({ type: 'hit', id: o.id, by: 'pounce', power: 1.5, hits: P.hits, x: r2(o.x), y: r2(cy), z: r2(o.z) });
  }
  return ev;
}
