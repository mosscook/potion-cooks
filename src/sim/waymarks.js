// Waymarks (Moss, 2026-12-18: "location/path marking system to add things to the map and also have them show up on
// the terrain for the navigator/steer station"). The Overseer floats over the forest and marks it for the family:
//
//   pin     the next navigation marker, the same queue the Map station sets (S.map.marks, sim/map.js): the steerer's
//           gold beacon and the Navigator bot follow it. The Overseer saw the spot, so a pin also clears the fog round it.
//   star    something good here (ripe plants, a treasure, a hollow): a star on the chart and over the ground
//   warn    keep away (a trap, a nest, a boss): a warning on the chart and a spiky ring on the ground
//   trail   a path: switched on, the Overseer lays a point every balance.waymarks.spacing as it glides, and the
//           trail shows on the chart and as a dotted line with arrows along the ground. Switch it off to finish.
//           The beetle walks a trail up: a point it comes near goes, with every point before it, and the Navigator
//           bot follows the oldest trail when it has no pins (sim/crew.js).
//
//   S.waymarks = { spots: [{ k: 'star'|'warn', x, z, by }], trails: [{ by, on, pts: [x, z, x, z, ...] }] }
//
// Marking the same spot again takes it away (a star on a warning turns it into a star). At the Map station a tap on a
// star, warning or trail takes it away ('unwaymark'). Numbers in balance.waymarks (content/waymarks.js).
import { clamp } from './math.js';
import { mapCfg, reveal, markNear } from './map.js';

const DEFAULTS = { spots: 10, trails: 3, points: 40, spacing: 3, near: 3, reach: 6, reveal: 6 };
export const waymarkCfg = world => ({ ...DEFAULTS, ...(world.content.balance.waymarks || {}) });
export const WAYMARK_KINDS = ['pin', 'star', 'warn', 'trail'];
const r1 = v => Math.round(v * 10) / 10;
const overseer = p => p?.mode === 'exit' && p.av?.kind === 'overseer' ? p.av : null;

export const newWaymarks = () => ({ spots: [], trails: [] });

// the trail player pid is laying, or null
export const drawing = (S, pid) => S.waymarks?.trails.find(t => t.on && t.by === pid) || null;

// what lies near (x, z): { spot: i } or { trail: i } (the nearest within balance.waymarks.near), or null
export function waymarkNear(S, world, x, z) {
  const W = S.waymarks; if (!W) return null;
  const R = waymarkCfg(world).near; let best = null, bd = R;
  W.spots.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = { spot: i }; } });
  W.trails.forEach((t, i) => { for (let k = 0; k < t.pts.length; k += 2) { const d = Math.hypot(t.pts[k] - x, t.pts[k + 1] - z); if (d < bd) { bd = d; best = { trail: i }; } } });
  return best;
}

// the next trail point the Navigator should walk to (the oldest trail's first point), or null
export function trailGoal(S) {
  const t = S.waymarks?.trails.find(t => t.pts.length >= 2);
  return t ? { x: t.pts[0], z: t.pts[1] } : null;
}
// give up on the next trail point (the Navigator couldn't get there): it goes, and the trail with it once it is empty
export function dropTrailPoint(S) {
  const W = S.waymarks; if (!W) return;
  const i = W.trails.findIndex(t => t.pts.length >= 2); if (i < 0) return;
  W.trails[i].pts.splice(0, 2);
  if (!W.trails[i].pts.length && !W.trails[i].on) W.trails.splice(i, 1);
}

// the 'waymark' command: the Overseer marks the ground straight under it
export function placeWaymark(S, world, p, kind, ev = []) {
  const av = overseer(p), W = S.waymarks; if (!av || !W || !WAYMARK_KINDS.includes(kind)) return false;
  const C = waymarkCfg(world), Rt = world.route;
  const x = r1(clamp(av.x, -Rt.halfWidth, Rt.halfWidth)), z = r1(clamp(av.z, 0, Rt.length));
  if (kind === 'trail') return toggleTrail(S, world, p, ev);
  if (kind === 'pin') {   // the Map station's queue (sim/map.js): the steerer's beacon, the Navigator's next stop
    const M = S.map; if (!M) return false;
    const near = markNear(S, world, x, z);
    if (near >= 0) { const [m] = M.marks.splice(near, 1); ev.push({ type: 'unmarked', pid: p.id, i: near, x: m.x, z: m.z }); return true; }
    if (M.marks.length >= mapCfg(world).marks) { ev.push({ type: 'marksFull', pid: p.id }); return false; }
    reveal(S, world, x, z, C.reveal);
    M.marks.push({ x, z });
    ev.push({ type: 'marked', pid: p.id, n: M.marks.length, x, z, by: 'overseer' });
    return true;
  }
  // a star or a warning: the same kind on the same spot takes it away; the other kind turns into this one
  const at = W.spots.findIndex(s => Math.hypot(s.x - x, s.z - z) < C.near);
  if (at >= 0 && W.spots[at].k === kind) { W.spots.splice(at, 1); ev.push({ type: 'waymarkGone', pid: p.id, k: kind, x, z }); return true; }
  if (at >= 0) W.spots.splice(at, 1);
  else if (W.spots.length >= C.spots) W.spots.shift();   // full: the oldest goes
  W.spots.push({ k: kind, x, z, by: p.id });
  ev.push({ type: 'waymarked', pid: p.id, k: kind, x, z });
  return true;
}

// start a trail where the Overseer floats, or finish the one it is laying
function toggleTrail(S, world, p, ev) {
  const W = S.waymarks, C = waymarkCfg(world), t = drawing(S, p.id);
  if (t) return finishTrail(S, p.id, ev);
  if (W.trails.length >= C.trails) W.trails.shift();   // full: the oldest goes
  W.trails.push({ by: p.id, on: true, pts: [r1(p.av.x), r1(p.av.z)] });
  ev.push({ type: 'trailStart', pid: p.id });
  return true;
}
// finish player pid's trail; one that never went anywhere is dropped
export function finishTrail(S, pid, ev = []) {
  const W = S.waymarks, i = W?.trails.findIndex(t => t.on && t.by === pid) ?? -1; if (i < 0) return false;
  const t = W.trails[i]; t.on = false;
  if (t.pts.length < 4) { W.trails.splice(i, 1); ev.push({ type: 'trailGone', pid }); return true; }
  ev.push({ type: 'trailDone', pid, n: t.pts.length / 2 });
  return true;
}

// the 'unwaymark' command: at the Map station (or as the Overseer), take away the star, warning or trail near (x, z)
export function removeWaymark(S, world, p, x, z, ev = []) {
  if ((p.mode !== 'map' && !overseer(p)) || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  const W = S.waymarks, near = waymarkNear(S, world, x, z); if (!near) return false;
  if (near.spot != null) { const [s] = W.spots.splice(near.spot, 1); ev.push({ type: 'waymarkGone', pid: p.id, k: s.k, x: s.x, z: s.z }); }
  else { const [t] = W.trails.splice(near.trail, 1); ev.push({ type: 'trailGone', pid: p.id, by: t.by }); }
  return true;
}

// one tick: trails being laid grow under their Overseers; the beetle walks trails up
export function stepWaymarks(S, world, dt, ev = []) {
  const W = S.waymarks; if (!W) return;
  const C = waymarkCfg(world), B = S.beetle;
  for (let i = W.trails.length - 1; i >= 0; i--) {
    const t = W.trails[i];
    if (t.on) {
      const av = overseer(S.players[t.by]);
      if (!av) { finishTrail(S, t.by, ev); continue; }   // (left the game, or no longer the Overseer)
      const n = t.pts.length, lx = t.pts[n - 2], lz = t.pts[n - 1];
      if (Math.hypot(av.x - lx, av.z - lz) >= C.spacing) {
        t.pts.push(r1(av.x), r1(av.z));
        if (t.pts.length / 2 >= C.points) finishTrail(S, t.by, ev);
      }
    }
    // the beetle near a point walks it, and every point before it (it may have cut a corner)
    let walked = -1;
    for (let k = 0; k < t.pts.length; k += 2) if (Math.hypot(t.pts[k] - B.x, t.pts[k + 1] - B.z) < C.reach) walked = k;
    if (walked < 0 || (t.on && walked + 2 >= t.pts.length)) continue;   // (never eat the point an Overseer is laying from)
    t.pts.splice(0, walked + 2);
    if (t.pts.length < 2 && !t.on) { W.trails.splice(i, 1); ev.push({ type: 'trailWalked', by: t.by }); }
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'waymarks', version: 1, order: 64, live: true,
  init: () => newWaymarks(),
  step: (S, world, dt, ev) => stepWaymarks(S, world, dt, ev),
  commands: {
    waymark: { doc: "kind ('pin', 'star', 'warn' or 'trail'): as the Overseer, mark the ground under you (again to take it away; trail switches laying a trail on and off)",
      run: (S, world, p, c, ev) => placeWaymark(S, world, p, c.kind, ev) },
    unwaymark: { doc: 'x, z: at the Map station, take away the star, warning or trail there', run: (S, world, p, c, ev) => removeWaymark(S, world, p, +c.x, +c.z, ev) },
  },
  leftOutside: (S, world, p, ev) => { finishTrail(S, p.id, ev); },   // back in: the trail it was laying is done
};
