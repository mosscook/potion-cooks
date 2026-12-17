// The Beast's rolling orb (Moss, 2026-12-17): "send a large white potion orb rolling in a straight line for a medium
// distance, hits all patrons in its path. Takes 10 seconds to reload." Numbers in content/avatars.js
// (AVATARS.beast.orb). Pure like the rest of the sim.
//
// The 'orb' command (a Beast outside, reloaded) sets a big white brew orb rolling from just in front of the Beast
// along (dx, dz): where the player looks (the camera's forward), else the way the Beast faces. It rolls cfg.dist
// units over the ground at cfg.speed, easing off over the last cfg.ease share, and bursts at the end, or early on a
// rock or a perch wall. Every patron it rolls through takes cfg.hits white-brew hits, each spirit once (a feature's
// own targets too, as the Waiter's hits: shrubs, hives, shadow spirits). Nothing stops it but rocks: it rolls on
// through the crowd.
//
//   S.orb = { n, list: [{ id, pid, x, y, z, dx, dz, d (rolled so far), hit: [ids] }] }
//   player.orbCD = seconds until that player's Beast can roll another (kept on the player, so climbing in and out
//   doesn't reload it)
//   events: orb { pid, id, x, y, z, dx, dz } (rolled) | orbHit { pid, id, sid, x, y, z } | orbEnd { pid, id, x, y, z, rock }
//     | orbReady { pid }; each hit also goes out as the usual 'av' hit (by: 'orb')
import { clamp } from './math.js';
import { levelCfg } from './levels.js';

const cfgOf = (S, world, p) => levelCfg(S, world, p, world.content.avatars.beast)?.orb;
const r3 = v => +v.toFixed(3);

// set an orb rolling for player p; dir = { x, z } world direction (length ignored), else the Beast's heading
export function rollOrb(S, world, p, dir, ev) {
  const av = p.av, O = cfgOf(S, world, p);
  if (!O || p.mode !== 'exit' || av?.kind !== 'beast' || av.climb || p.orbCD > 0 || !S.orb) return false;
  let dx = +dir?.x || 0, dz = +dir?.z || 0, l = Math.hypot(dx, dz);
  if (!(l > 0.01) || !Number.isFinite(l)) { dx = Math.sin(av.heading); dz = Math.cos(av.heading); l = 1; }
  dx /= l; dz /= l;
  const x = av.x + dx * O.front, z = av.z + dz * O.front, o = { id: ++S.orb.n, pid: p.id, x: r3(x), y: r3(world.hgt(x, z) + O.r), z: r3(z), dx: r3(dx), dz: r3(dz), d: 0, hit: [] };
  S.orb.list.push(o); p.orbCD = O.reload;
  ev.push({ type: 'orb', pid: p.id, id: o.id, x: o.x, y: o.y, z: o.z, dx: o.dx, dz: o.dz });
  return true;
}

// how fast an orb rolls with share u of its way rolled: full speed, easing off over the last `ease` share
export const orbSpeed = (O, u) => O.speed * (u < 1 - O.ease ? 1 : Math.max(0.3, (1 - u) / O.ease));

export function stepOrbs(S, world, dt, ev, api) {
  const O = world.content.avatars.beast?.orb; if (!O || !S.orb) return;
  for (const p of Object.values(S.players)) if (p.orbCD > 0) { p.orbCD = Math.max(0, p.orbCD - dt); if (!p.orbCD) { delete p.orbCD; ev.push({ type: 'orbReady', pid: p.id }); } }
  const rocks = world.colliders || [];
  for (let i = S.orb.list.length - 1; i >= 0; i--) {
    const o = S.orb.list[i], p = S.players[o.pid], C = (p && cfgOf(S, world, p)) || O;
    const step = Math.min(orbSpeed(C, o.d / C.dist) * dt, C.dist - o.d);
    o.x = r3(o.x + o.dx * step); o.z = r3(o.z + o.dz * step); o.d = r3(o.d + step); o.y = r3(world.hgt(o.x, o.z) + C.r);
    // through the crowd: every spirit it touches, once
    if (p && api.targets) for (const t of api.targets(S, world, o)) {
      if (o.hit.includes(t.id) || Math.hypot(t.x - o.x, t.z - o.z) > C.r + t.r || Math.abs(t.y + t.h - o.y) > C.r + t.h + 0.3) continue;
      o.hit.push(t.id);
      const cy = r3(t.y + t.h);
      ev.push({ type: 'orbHit', pid: p.id, id: o.id, sid: t.id, x: r3(t.x), y: cy, z: r3(t.z) });
      api.avatarHits(S, world, p, [{ type: 'hit', id: t.id, by: 'orb', power: 1.5, hits: C.hits, x: r3(t.x), y: cy, z: r3(t.z) }], ev);
    }
    const rock = rocks.find(c => Math.hypot(c.x - o.x, c.z - o.z) < c.r + C.r * 0.5);
    if (rock || o.d >= C.dist - 1e-6) {
      ev.push({ type: 'orbEnd', pid: o.pid, id: o.id, x: o.x, y: o.y, z: o.z, rock: !!rock });
      S.orb.list.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
const forward = c => clamp(Math.hypot(+c.dx || 0, +c.dz || 0), 0, 1) > 0.01 ? { x: +c.dx, z: +c.dz } : null;
export const feature = {
  id: 'orb', version: 1, order: 51, live: true,
  init: () => ({ n: 0, list: [] }),
  step: (S, world, dt, ev, api) => stepOrbs(S, world, dt, ev, api),
  commands: {
    orb: { doc: 'dx, dz: the way to roll it (the view\'s forward; the Beast\'s heading if left out). The Beast sets a big white brew orb rolling (AVATARS.beast.orb), then reloads', run(S, world, p, c, ev) {
      rollOrb(S, world, p, forward(c), ev);
    } },
  },
  // back inside, the orbs already rolling keep rolling; nothing to do
};
