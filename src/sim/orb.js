// The Beast's rolling orb (Moss, 2026-12-17): "send a large white potion orb rolling in a straight line for a medium
// distance, hits all patrons in its path. Takes 10 seconds to reload." Then (2026-12-18): "instead of shooting the large
// potion, have it curl up and hurl with/inside the potion, zooming along with it" and "limit its distance a bit more".
// Numbers in content/avatars.js (AVATARS.beast.orb). Pure like the rest of the sim.
//
// The 'orb' command (a Beast outside, reloaded) curls the Beast up inside a big white brew orb that rolls off along
// (dx, dz): where the player looks (the camera's forward), else the way the Beast faces. The ride is part of the
// Beast's own step (stepRide, called from sim/beast.js stepBeast), so it is predicted like running: cfg.dist units over
// the ground at cfg.speed, easing off over the last cfg.ease share. The stick does nothing on the way; a fresh jump
// press pops out early. Anything that pushes the Beast off its line (a rock, a perch wall, a hedge, the leash, the
// valley's edge; sim.js stepOutside checks) ends it there. At the end the orb bursts and the Beast uncurls with a
// little hop, keeping some of its speed. Every patron the orb rolls through takes cfg.hits white-brew hits, each
// spirit once (a feature's own targets too, as the Waiter's hits: shrubs, hives, shadow spirits).
//
//   av.ride = { id (the orb's), dx, dz, d (rolled so far), vy (falling off a ledge) }   (on the avatar: predicted)
//   S.orb = { n, list: [{ id, pid, x, y, z, dx, dz, hit: [ids] }] }   (the orb follows its rider; hits are the room's)
//   player.orbCD = seconds until that player's Beast can roll again (kept on the player, so climbing in and out
//   doesn't reload it)
//   events: orb { pid, id, x, y, z, dx, dz } (curled up and rolling) | orbHit { pid, id, sid, x, y, z }
//     | orbEnd { pid, id, x, y, z, rock } (burst, the Beast is out) | orbReady { pid }; each hit also goes out as the
//     usual 'av' hit (by: 'orb')
import { levelCfg } from './levels.js';
import { launchSpeed } from './avatar.js';

const cfgOf = (S, world, p) => levelCfg(S, world, p, world.content.avatars.beast)?.orb;
const r3 = v => +v.toFixed(3);

// curl player p's Beast up in an orb and roll it off; dir = { x, z } world direction (length ignored), else its heading
export function rollOrb(S, world, p, dir, ev) {
  const av = p.av, O = cfgOf(S, world, p);
  if (!O || p.mode !== 'exit' || av?.kind !== 'beast' || av.climb || av.ride || p.orbCD > 0 || !S.orb) return false;
  let dx = +dir?.x || 0, dz = +dir?.z || 0, l = Math.hypot(dx, dz);
  if (!(l > 0.01) || !Number.isFinite(l)) { dx = Math.sin(av.heading); dz = Math.cos(av.heading); l = 1; }
  dx = r3(dx / l); dz = r3(dz / l);
  const o = { id: ++S.orb.n, pid: p.id, x: r3(av.x), y: r3(av.y + O.r), z: r3(av.z), dx, dz, hit: [] };
  S.orb.list.push(o); p.orbCD = O.reload;
  av.ride = { id: o.id, dx, dz, d: 0, vy: 0 };
  delete av.tail; av.jumpBuf = 0;
  ev.push({ type: 'orb', pid: p.id, id: o.id, x: o.x, y: o.y, z: o.z, dx, dz });
  return true;
}

// how fast an orb rolls with share u of its way rolled: full speed, easing off over the last `ease` share
export const orbSpeed = (O, u) => O.speed * (u < 1 - O.ease ? 1 : Math.max(0.3, (1 - u) / O.ease));

// one step of the Beast curled up in its orb (from sim/beast.js stepBeast). Returns events (an 'unroll' at the end).
export function stepRide(av, cfg, input, dt, groundAt) {
  const R = av.ride, O = cfg.orb;
  const held = !!input.jump, press = held && !av.held; av.held = held;
  if (!O) return [unroll(av, cfg, 'end')];
  const sp = orbSpeed(O, R.d / O.dist), step = Math.min(sp * dt, O.dist - R.d);
  av.x += R.dx * step; av.z += R.dz * step; R.d += step;
  av.vx = R.dx * sp; av.vz = R.dz * sp; av.speed = sp; av.accel = 0;
  av.heading = Math.atan2(R.dx, R.dz); av.yawRate = 0;
  // on the ground it rolls over every bump; off a ledge it drops
  const gy = groundAt ? groundAt(av.x, av.z) : 0;
  if (av.y - gy > 0.3 || R.vy < 0) { R.vy -= cfg.gravity * dt; av.y = Math.max(gy, av.y + R.vy * dt); if (av.y <= gy) R.vy = 0; }
  else av.y = gy;
  av.vy = R.vy; av.ground = av.y <= gy + 1e-6; av.t += dt; av.jumpBuf = 0;
  if (press) return [unroll(av, cfg, 'jump')];
  return R.d >= O.dist - 1e-6 ? [unroll(av, cfg, 'end')] : [];
}

// out of the orb: it bursts and the Beast uncurls with a little hop. why: 'end' (rolled its way), 'jump' (popped out),
// 'rock' (something stopped it: it bounces back off). Returns the event.
export function unroll(av, cfg, why) {
  const R = av.ride, O = cfg.orb || {}; delete av.ride;
  const keep = why === 'rock' ? -0.25 : O.keep ?? 0.5;
  av.vx *= keep; av.vz *= keep; av.speed = Math.max(0, av.speed * keep);
  av.vy = launchSpeed(cfg, why === 'jump' ? O.hop * 1.6 : O.hop ?? 0.3);
  av.ground = false; av.rising = true; av.air = 0; av.sinceGround = cfg.coyote ?? 0; av.jumpBuf = 0;
  return { type: 'unroll', why, id: R?.id };
}

// the reloads, and orbs whose rider is gone (back inside, or left the game): they burst where they were
export function stepOrbs(S, world, dt, ev) {
  const O = world.content.avatars.beast?.orb; if (!O || !S.orb) return;
  for (const p of Object.values(S.players)) if (p.orbCD > 0) { p.orbCD = Math.max(0, p.orbCD - dt); if (!p.orbCD) { delete p.orbCD; ev.push({ type: 'orbReady', pid: p.id }); } }
  for (let i = S.orb.list.length - 1; i >= 0; i--) { const o = S.orb.list[i], p = S.players[o.pid]; if (p?.mode !== 'exit' || p.av?.ride?.id !== o.id) burst(S, i, ev); }
}
function burst(S, i, ev) {
  const o = S.orb.list[i]; S.orb.list.splice(i, 1);
  ev.push({ type: 'orbEnd', pid: o.pid, id: o.id, x: o.x, y: o.y, z: o.z, rock: !!o.rock });
}
// after player p's avatar has stepped: its orb is where it is now, and hits every spirit it rolls through, once each;
// once the Beast is out, the orb bursts
export function followOrbs(S, world, p, ev, api) {
  if (!S.orb?.list.length) return;
  const av = p.av, C = cfgOf(S, world, p) || world.content.avatars.beast.orb;
  for (let i = S.orb.list.length - 1; i >= 0; i--) {
    const o = S.orb.list[i]; if (o.pid !== p.id) continue;
    if (av?.ride?.id !== o.id) { burst(S, i, ev); continue; }
    o.x = r3(av.x); o.z = r3(av.z); o.y = r3(av.y + C.r);
    if (api.targets) for (const t of api.targets(S, world, o)) {
      if (o.hit.includes(t.id) || Math.hypot(t.x - o.x, t.z - o.z) > C.r + t.r || Math.abs(t.y + t.h - o.y) > C.r + t.h + 0.3) continue;
      o.hit.push(t.id);
      const cy = r3(t.y + t.h);
      ev.push({ type: 'orbHit', pid: p.id, id: o.id, sid: t.id, x: r3(t.x), y: cy, z: r3(t.z) });
      api.avatarHits(S, world, p, [{ type: 'hit', id: t.id, by: 'orb', power: 1.5, hits: C.hits, x: r3(t.x), y: cy, z: r3(t.z) }], ev);
    }
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
const forward = c => Math.min(1, Math.hypot(+c.dx || 0, +c.dz || 0)) > 0.01 ? { x: +c.dx, z: +c.dz } : null;
export const feature = {
  id: 'orb', version: 2, order: 51, live: true,
  init: () => ({ n: 0, list: [] }),
  step: (S, world, dt, ev) => stepOrbs(S, world, dt, ev),
  avatarStepped: (S, world, p, ev, api) => followOrbs(S, world, p, ev, api),
  commands: {
    orb: { doc: 'dx, dz: the way to roll it (the view\'s forward; the Beast\'s heading if left out). The Beast curls up inside a big white brew orb and rolls off in it (AVATARS.beast.orb), then reloads', run(S, world, p, c, ev) {
      rollOrb(S, world, p, forward(c), ev);
    } },
  },
};
