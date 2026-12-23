// The Map station's rules (Moss, 2026-12-16): fog of visitation over the route, and navigation markers for the steerer.
// Numbers in balance.map.
//
//   S.map.seen    one number per row of the fog grid (rows run along the route, z), one bit per column (x): 1 = visited.
//                 Cells are balance.map.cell wide; the grid covers x in [-halfWidth - 2, halfWidth + 2] and z in [0, length].
//                 The beetle uncovers a small circle around itself as it walks; a Beast out scouting uncovers a big one, a Bird a middling one.
//                 The Bird's scout and beacon uncover more (sim/towers.js).
//   S.map.marks   navigation markers, in the order they were set: [{ x, z }]. Only the first one is shown to the Steer
//                 player; when the beetle reaches it, it goes and the next one shows.
//
// Players at the Map station set a marker by tapping visited ground ('mark') and take one away ('unmark').
// The whole grid is a few hundred small numbers, so it travels with the rest of the state.
import { clamp } from './math.js';
import { statBonus } from './levels.js';
import { birds } from './bird.js';

const DEFAULTS = { cell: 3, beetleSight: 9, beastSight: 16, marks: 6, reach: 6, near: 2.5 };
export const mapCfg = world => ({ ...DEFAULTS, ...(world.content.balance.map || {}) });

// the fog grid's shape for a route: cols across (x), rows along (z), and where it starts
export function mapGrid(world) {
  const M = mapCfg(world), R = world.route, x0 = -(R.halfWidth + 2);
  const cols = Math.ceil((2 * (R.halfWidth + 2)) / M.cell), rows = Math.ceil(R.length / M.cell);
  if (cols > 31) throw new Error(`map: ${cols} columns do not fit a row's bits; use a bigger balance.map.cell`);
  return { cell: M.cell, cols, rows, x0, z0: 0 };
}

export function newMap(world) {
  const G = mapGrid(world);
  return { seen: new Array(G.rows).fill(0), marks: [] };
}

// grid cell of a world point, or null off the grid
export function cellAt(world, x, z) {
  const G = mapGrid(world), c = Math.floor((x - G.x0) / G.cell), r = Math.floor((z - G.z0) / G.cell);
  return c < 0 || r < 0 || c >= G.cols || r >= G.rows ? null : { c, r };
}
export function isSeen(S, world, x, z) {
  const k = cellAt(world, x, z); return !!k && !!S.map && ((S.map.seen[k.r] >>> k.c) & 1) === 1;
}
// share of the grid uncovered, 0..1
export function seenShare(S, world) {
  const G = mapGrid(world); let n = 0;
  for (const row of S.map.seen) for (let v = row; v; v &= v - 1) n++;
  return n / (G.cols * G.rows);
}

// uncover every cell whose middle lies within radius r of (x, z); returns how many were new
export function reveal(S, world, x, z, r) {
  const G = mapGrid(world), seen = S.map.seen;
  const r0 = clamp(Math.floor((z - r - G.z0) / G.cell), 0, G.rows - 1), r1 = clamp(Math.floor((z + r - G.z0) / G.cell), 0, G.rows - 1);
  const c0 = clamp(Math.floor((x - r - G.x0) / G.cell), 0, G.cols - 1), c1 = clamp(Math.floor((x + r - G.x0) / G.cell), 0, G.cols - 1);
  let fresh = 0;
  for (let rr = r0; rr <= r1; rr++) {
    const cz = G.z0 + (rr + 0.5) * G.cell; let row = seen[rr];
    for (let cc = c0; cc <= c1; cc++) {
      const cx = G.x0 + (cc + 0.5) * G.cell, bit = 1 << cc;
      if (!(row & bit) && (cx - x) ** 2 + (cz - z) ** 2 <= r * r) { row |= bit; fresh++; }
    }
    seen[rr] = row >>> 0;
  }
  return fresh;
}

// one tick: the beetle and scouting Beasts uncover the map; the beetle reaching the next marker clears it
export function stepMap(S, world, ev = []) {
  if (!S.map) return;
  const M = mapCfg(world), B = S.beetle;
  reveal(S, world, B.x, B.z, M.beetleSight);
  for (const p of Object.values(S.players)) if (p.mode === 'exit' && p.av?.kind === 'beast') reveal(S, world, p.av.x, p.av.z, M.beastSight * (1 + statBonus(S, world, p.id, 'keen')));   // Keen sees farther (sim/levels.js)
  for (const p of birds(S)) reveal(S, world, p.av.x, p.av.z, world.content.avatars.overseer.sight * (1 + statBonus(S, world, p.id, 'keen')));   // the Bird sees a little way round it (its scout and beacon see farther)
  const m = S.map.marks[0];
  if (m && Math.hypot(m.x - B.x, m.z - B.z) < M.reach) { S.map.marks.shift(); ev.push({ type: 'markReached', x: m.x, z: m.z, left: S.map.marks.length }); }
}

// the 'mark' command: a player at the Map station sets the next marker on visited ground. A tap on a marker that is
// already there takes it away instead (decided here, so two players tapping at once can't get out of step).
export function addMark(S, world, p, x, z, ev = []) {
  const M = mapCfg(world), R = world.route;
  if (p.mode !== 'map' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  const near = markNear(S, world, x, z); if (near >= 0) return removeMark(S, world, p, near, ev);
  x = clamp(x, -R.halfWidth, R.halfWidth); z = clamp(z, 0, R.length);
  if (!isSeen(S, world, x, z)) { ev.push({ type: 'markFog', pid: p.id, x, z }); return false; }
  if (S.map.marks.length >= M.marks) { ev.push({ type: 'marksFull', pid: p.id }); return false; }
  S.map.marks.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
  ev.push({ type: 'marked', pid: p.id, n: S.map.marks.length, x, z });
  return true;
}
// the 'unmark' command: take marker i away (the ones after it move up)
export function removeMark(S, world, p, i, ev = []) {
  if (p.mode !== 'map' || !Number.isInteger(i) || i < 0 || i >= S.map.marks.length) return false;
  const [m] = S.map.marks.splice(i, 1);
  ev.push({ type: 'unmarked', pid: p.id, i, x: m.x, z: m.z });
  return true;
}
// the marker nearest (x, z) within balance.map.near, or -1 (a tap on a marker takes it away)
export function markNear(S, world, x, z) {
  const M = mapCfg(world); let best = -1, bd = M.near;
  S.map.marks.forEach((m, i) => { const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = i; } });
  return best;
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'map', version: 1, order: 54, live: true,
  init: world => newMap(world),
  step: (S, world, dt, ev) => stepMap(S, world, ev),
  commands: {
    mark: { doc: 'x, z: at the Map station, set the next navigation marker there (visited ground only), or take away the marker already there',
      run: (S, world, p, c, ev) => addMark(S, world, p, +c.x, +c.z, ev) },
    unmark: { doc: 'i: at the Map station, take marker i away', run: (S, world, p, c, ev) => removeMark(S, world, p, c.i, ev) },
    // the ?dev panel (game/dev.js): the whole chart uncovered
    devReveal: { doc: 'a tester lifts all the fog off the map (sim/map.js)', frozen: true, run: (S, world, p, c, ev) => {
      if (!S.map) return; const G = mapGrid(world), all = (2 ** G.cols - 1) >>> 0;
      S.map.seen = S.map.seen.map(() => all); ev.push({ type: 'devDone', what: 'map revealed', pid: p.id });
    } },
  },
};
