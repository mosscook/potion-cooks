// Bramble mazes and their shadow spirits (Moss, 2026-12-16): dark, maze-like thickets at the outer edges of the
// route. A few shadow spirits sleep under each one and rise only when an avatar steps inside. They see in a cone
// in front of them (hedges block the view), hear fast movement near them (through hedges), chase what they find,
// and a shadow that catches an avatar saps it: some Glow and the pack's contents, and throws it out of the maze at
// its nearest entrance (Moss 2026-12-19; it used to send the player back into the cafe). They never leave their
// thicket, so stepping back out is always an escape. A glowing bramble heart grows in the
// deepest cell of each maze: the reason to go in.
//
//   route.brambles   [{ x, z, cols, rows, cell, shadows }]: centre of the patch, maze size in cells, cell size,
//                    how many shadows sleep there. The side facing the path (x = 0) gets two doors.
//   world.brambles   the static mazes (makeBrambles): rect x0..x1, z0..z1, links (open neighbours per cell),
//                    walls ([ax, az, bx, bz] segments), doors, heart and lairs. Rebuilt on every machine from the
//                    route, like the rocks, so it is never sent.
//   S.brambles       per patch: { on, idle, heart (seconds until it has grown back), shadows: [...] }, each shadow
//                    { id (negative, so it never clashes with a patron), x, y, z, h (heading), st, t, goal, from,
//                    tgt, mx, mz }. st: hidden | rise | patrol | search | chase | stun | sink.
//
// Pure: plain data in, plain data out, no three.js or DOM. Randomness comes from the state's generator.
import { clamp, angDiff } from './math.js';
import { makeRandom, rand } from './rng.js';
import { topSpeed } from './avatar.js';
import { camouflaged } from './beast.js';

// ---------------------------------------------------------------- the mazes (world building)
export function makeBrambles(route, T, seed = 1) {
  return (route.brambles || []).map((P, i) => {
    const { cols, rows, cell } = P, x0 = +(P.x - cols * cell / 2).toFixed(3), z0 = +(P.z - rows * cell / 2).toFixed(3);
    const x1 = +(x0 + cols * cell).toFixed(3), z1 = +(z0 + rows * cell).toFixed(3), n = cols * rows;
    const rnd = makeRandom((seed | 0) * 131 + i * 977 + 5), idx = (c, r) => r * cols + c;
    const inner = P.x > 0 ? 0 : cols - 1, side = P.x > 0 ? -1 : 1;   // the column facing the path, and which way it faces
    const doorRows = [...new Set([1, rows - 2].map(r => clamp(r, 0, rows - 1)))];
    const links = Array.from({ length: n }, () => []);
    const nb = k => { const c = k % cols, r = (k - c) / cols, o = []; if (c > 0) o.push(k - 1); if (c < cols - 1) o.push(k + 1); if (r > 0) o.push(k - cols); if (r < rows - 1) o.push(k + cols); return o; };
    const link = (a, b) => { if (!links[a].includes(b)) { links[a].push(b); links[b].push(a); } };
    // a perfect maze (depth-first), then some dead ends opened up so a chase has ways round
    const seen = new Uint8Array(n), stack = [idx(inner, doorRows[0])]; seen[stack[0]] = 1;
    while (stack.length) {
      const k = stack[stack.length - 1], free = nb(k).filter(q => !seen[q]);
      if (!free.length) { stack.pop(); continue; }
      const q = free[Math.floor(rnd() * free.length)]; link(k, q); seen[q] = 1; stack.push(q);
    }
    for (let k = 0; k < n; k++) if (links[k].length === 1 && rnd() < (P.braid ?? 0.35)) { const o = nb(k).filter(q => !links[k].includes(q)); if (o.length) link(k, o[Math.floor(rnd() * o.length)]); }
    for (const k of links) k.sort((a, b) => a - b);
    // walls on the grid lines: inside ones where two cells are not linked, and the outer fence except at the doors
    const walls = [], X = c => +(x0 + c * cell).toFixed(3), Z = r => +(z0 + r * cell).toFixed(3);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = idx(c, r);
      if (c < cols - 1 && !links[k].includes(k + 1)) walls.push([X(c + 1), Z(r), X(c + 1), Z(r + 1)]);
      if (r < rows - 1 && !links[k].includes(k + cols)) walls.push([X(c), Z(r + 1), X(c + 1), Z(r + 1)]);
    }
    for (let r = 0; r < rows; r++) for (const c of [0, cols]) if (!(c === (side < 0 ? 0 : cols) && doorRows.includes(r))) walls.push([X(c), Z(r), X(c), Z(r + 1)]);
    for (let c = 0; c < cols; c++) for (const r of [0, rows]) walls.push([X(c), Z(r), X(c + 1), Z(r)]);
    const centre = k => { const c = k % cols, r = (k - c) / cols; return [+(x0 + (c + 0.5) * cell).toFixed(3), +(z0 + (r + 0.5) * cell).toFixed(3)]; };
    const doors = doorRows.map(r => { const k = idx(inner, r), [cx, cz] = centre(k); return { cell: k, x: +(cx + side * cell).toFixed(3), z: cz, nx: side }; });
    // the heart grows in the cell furthest (by the maze's own paths) from both doors; the shadows sleep in the
    // next furthest cells, never next to each other
    const far = bfs(links, doors.map(d => d.cell)), order = [...far.keys()].sort((a, b) => far[b] - far[a] || a - b);
    const heartCell = order[0], [hx, hz] = centre(heartCell);
    const lairs = [];
    for (const k of order.slice(1)) {
      if (lairs.length >= (P.shadows ?? 2)) break;
      if (far[k] < 3 || [heartCell, ...lairs].some(q => links[q].includes(k))) continue;
      lairs.push(k);
    }
    return { i, x: P.x, z: P.z, x0, z0, x1, z1, cols, rows, cell, links, walls, doors, centres: Array.from({ length: n }, (_, k) => centre(k)),
      heart: { cell: heartCell, x: hx, z: hz, y: +T.hgt(hx, hz).toFixed(3) }, lairs, dist: far };
  });
}
// path lengths (in cells) from the given start cells to every cell
function bfs(links, starts) {
  const d = new Array(links.length).fill(Infinity), q = [...starts];
  for (const s of starts) d[s] = 0;
  for (let h = 0; h < q.length; h++) for (const o of links[q[h]]) if (d[o] === Infinity) { d[o] = d[q[h]] + 1; q.push(o); }
  return d;
}
// the next cell to step to on the way from cell a to cell b (a itself when they are the same)
export function nextCell(b, a, to) {
  if (a === to) return a;
  const d = bfs(b.links, [to]); let best = a;
  for (const o of b.links[a]) if (d[o] < d[best]) best = o;
  return best;
}

// ---------------------------------------------------------------- geometry queries (the client uses them too)
export const inPatch = (b, x, z, m = 0) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
export const patchAt = (world, x, z, m = 0) => (world.brambles || []).find(b => inPatch(b, x, z, m)) || null;
export function cellOf(b, x, z) {
  const c = clamp(Math.floor((x - b.x0) / b.cell), 0, b.cols - 1), r = clamp(Math.floor((z - b.z0) / b.cell), 0, b.rows - 1);
  return r * b.cols + c;
}
// do segments p-q and a-b cross?
function cross(px, pz, qx, qz, ax, az, bx, bz) {
  const d1 = (bx - ax) * (pz - az) - (bz - az) * (px - ax), d2 = (bx - ax) * (qz - az) - (bz - az) * (qx - ax);
  const d3 = (qx - px) * (az - pz) - (qz - pz) * (ax - px), d4 = (qx - px) * (bz - pz) - (qz - pz) * (bx - px);
  return (d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0);
}
// can you see from (ax, az) to (bx, bz) without a hedge in the way?
export function clearView(b, ax, az, bx, bz) {
  for (const w of b.walls) if (cross(ax, az, bx, bz, w[0], w[1], w[2], w[3])) return false;
  return true;
}
// how far a ray from (x, z) along unit (dx, dz) goes before it meets a hedge, up to max (the shadows' sight fan)
export function rayToWall(b, x, z, dx, dz, max) {
  let best = max;
  for (const w of b.walls) {
    const ex = w[2] - w[0], ez = w[3] - w[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((w[0] - x) * ez - (w[1] - z) * ex) / den, u = ((w[0] - x) * dz - (w[1] - z) * dx) / den;
    if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
  }
  return best;
}
// keep a body (x, z, vx, vz) out of every hedge near it; th = the hedge's thickness. True when it touched one.
export function hedgeWalls(world, bd, pad, th) {
  let hit = false;
  for (const b of world.brambles || []) {
    if (!inPatch(b, bd.x, bd.z, pad + th + 0.5)) continue;
    const m = pad + th / 2;
    for (const w of b.walls) {
      const ex = w[2] - w[0], ez = w[3] - w[1], L2 = ex * ex + ez * ez;
      const u = clamp(((bd.x - w[0]) * ex + (bd.z - w[1]) * ez) / L2, 0, 1), cx = w[0] + ex * u, cz = w[1] + ez * u;
      const dx = bd.x - cx, dz = bd.z - cz, d = Math.hypot(dx, dz);
      if (d >= m || d < 1e-6) continue;
      bd.x = cx + dx / d * m; bd.z = cz + dz / d * m; hit = true;
      const vn = ((bd.vx || 0) * dx + (bd.vz || 0) * dz) / d; if (vn < 0) { bd.vx -= vn * dx / d; bd.vz -= vn * dz / d; }
    }
  }
  return hit;
}
// keep a round body (the beetle) out of every patch: it walks round the thickets
export function patchFence(world, bd, pad) {
  for (const b of world.brambles || []) {
    if (!inPatch(b, bd.x, bd.z, pad)) continue;
    const cx = clamp(bd.x, b.x0, b.x1), cz = clamp(bd.z, b.z0, b.z1);
    if (cx === bd.x && cz === bd.z) {   // the centre got inside: out by the nearest side
      const o = [[bd.x - b.x0, -1, 0], [b.x1 - bd.x, 1, 0], [bd.z - b.z0, 0, -1], [b.z1 - bd.z, 0, 1]].sort((p, q) => p[0] - q[0])[0];
      bd.x += o[1] * (o[0] + pad); bd.z += o[2] * (o[0] + pad); continue;
    }
    const dx = bd.x - cx, dz = bd.z - cz, d = Math.hypot(dx, dz);
    if (d < pad && d > 1e-6) { bd.x = cx + dx / d * pad; bd.z = cz + dz / d * pad; }
  }
}

// ---------------------------------------------------------------- the shadows (game state)
export function newBrambles(world) {
  return (world.brambles || []).map(b => ({ on: false, idle: 0, heart: 0, shadows: b.lairs.map((k, j) => {
    const [x, z] = b.centres[k];
    return { id: -(b.i * 16 + j + 1), x, y: +world.hgt(x, z).toFixed(3), z, h: 0, st: 'hidden', t: 0, goal: k, from: k, tgt: null, mx: x, mz: z };
  }) }));
}
export const shadowAwake = sh => sh.st !== 'hidden' && sh.st !== 'rise' && sh.st !== 'sink';

// One tick of every thicket. hooks: { sap(p, sh, b), glow(v), top(av) } come from the feature below (sending a player home,
// the cafe's Glow, an avatar's top speed).
export function stepBrambles(S, world, dt, ev, hooks) {
  const K = world.content.balance.bramble; if (!K || !world.brambles?.length) return;
  S.brambles ??= newBrambles(world);
  const out = Object.values(S.players).filter(p => p.mode === 'exit' && p.av && p.av.kind !== 'overseer' && !p.av.lift);   // the Bird, and whoever it carries, is up over the hedges
  world.brambles.forEach((b, i) => {
    const P = S.brambles[i], inside = out.filter(p => p.av && inPatch(b, p.av.x, p.av.z));
    // the heart: grows back, and gives its Glow to the first avatar that reaches it
    if (P.heart > 0) P.heart = Math.max(0, P.heart - dt);
    else for (const p of inside) if (Math.hypot(p.av.x - b.heart.x, p.av.z - b.heart.z) < K.heart.reach) {
      P.heart = K.heart.regrow; hooks.glow(K.heart.glow); ev.push({ type: 'bramHeart', pid: p.id, patch: i, glow: K.heart.glow }); break;
    }
    // waking and sleeping: only to avatars they can sense (a camouflaged Beast slips in unnoticed, sim/beast.js)
    const felt = inside.filter(p => !camouflaged(p.av));
    if (felt.length) {
      P.idle = 0;
      if (!P.on) { P.on = true; for (const sh of P.shadows) if (sh.st === 'hidden' || sh.st === 'sink') { sh.st = 'rise'; sh.t = 0; } ev.push({ type: 'shadowRise', patch: i }); }
    } else if (P.on && (P.idle += dt) > K.linger) {
      P.on = false; for (const sh of P.shadows) if (sh.st !== 'hidden') { sh.st = 'sink'; sh.t = 0; sh.tgt = null; }
      ev.push({ type: 'shadowSink', patch: i });
    }
    for (const sh of P.shadows) stepShadow(S, world, b, P, sh, felt, dt, ev, hooks, K);
  });
}

function stepShadow(S, world, b, P, sh, inside, dt, ev, hooks, K) {
  sh.t += dt; inside = inside.filter(p => p.mode === 'exit' && p.av && inPatch(b, p.av.x, p.av.z) && !camouflaged(p.av));   // someone sapped earlier this tick is out at a door already; a Beast that has just vanished can't be sensed
  if (sh.st === 'hidden') return;
  if (sh.st === 'rise') { if (sh.t >= K.rise) { sh.st = 'patrol'; sh.t = 0; } return; }
  if (sh.st === 'sink') {   // back down into its lair
    if (sh.t >= K.sink) { const k = b.lairs[P.shadows.indexOf(sh)], [x, z] = b.centres[k]; Object.assign(sh, { st: 'hidden', t: 0, x, z, y: +world.hgt(x, z).toFixed(3), goal: k, from: k, tgt: null }); }
    return;
  }
  if (sh.st === 'stun') { if (sh.t >= sh.dur) { sh.st = 'patrol'; sh.t = 0; delete sh.dur; sh.goal = sh.from = cellOf(b, sh.x, sh.z); } return; }
  // senses: a cone in front (hedges block it), anything right up close, and fast movement within earshot
  const fx = Math.sin(sh.h), fz = Math.cos(sh.h), cosHalf = Math.cos(K.sight.half);
  let seen = null, sd = Infinity, heard = null, hd = Infinity;
  for (const p of inside) {
    const dx = p.av.x - sh.x, dz = p.av.z - sh.z, d = Math.hypot(dx, dz);
    if (d < K.feel || (d < K.sight.range && (dx * fx + dz * fz) >= d * cosHalf && clearView(b, sh.x, sh.z, p.av.x, p.av.z))) { if (d < sd) { sd = d; seen = p; } }
    else if (d < K.hear.range && Math.hypot(p.av.vx || 0, p.av.vz || 0) > K.hear.fast * hooks.top(p.av)) { if (d < hd) { hd = d; heard = p; } }
  }
  if (seen) {
    if (sh.st !== 'chase') ev.push({ type: 'shadowSpot', sid: sh.id, pid: seen.id, patch: b.i });
    sh.st = 'chase'; sh.tgt = seen.id; sh.mx = seen.av.x; sh.mz = seen.av.z; sh.t = 0;
  } else if (sh.st === 'chase') {   // lost sight: go and look where it was last seen
    sh.st = 'search'; sh.tgt = null; sh.t = 0;
  } else if (heard && (sh.st !== 'search' || Math.hypot(heard.av.x - sh.mx, heard.av.z - sh.mz) > b.cell)) {
    if (sh.st !== 'search') ev.push({ type: 'shadowHear', sid: sh.id, patch: b.i });
    sh.st = 'search'; sh.mx = heard.av.x; sh.mz = heard.av.z; sh.t = 0;
  }
  // moving: through the maze cell by cell, straight at its prey once they share a cell (or the next open one)
  const here = cellOf(b, sh.x, sh.z);
  let tx, tz, sp;
  if (sh.st === 'chase') {
    const p = S.players[sh.tgt], to = cellOf(b, p.av.x, p.av.z);
    sp = K.chaseSpeed;
    if (to === here || b.links[here].includes(to)) { tx = p.av.x; tz = p.av.z; }
    else [tx, tz] = b.centres[nextCell(b, here, to)];
  } else if (sh.st === 'search') {
    sp = K.searchSpeed;
    const to = cellOf(b, sh.mx, sh.mz);
    if (to === here) {   // there: turn about, looking, until it gives up
      sh.h += K.turn * 0.5 * dt; tx = sh.x; tz = sh.z; sp = 0;
      if (sh.t > K.search) { sh.st = 'patrol'; sh.t = 0; sh.goal = here; }
    } else [tx, tz] = b.centres[nextCell(b, here, to)];
  } else {   // patrol: wander from cell to cell, not doubling back unless it must, and away from the doors
    sp = K.patrolSpeed;
    const [gx, gz] = b.centres[sh.goal];
    if (Math.hypot(gx - sh.x, gz - sh.z) < 0.12) {
      const opts = b.links[sh.goal].filter(o => o !== sh.from), pickFrom = opts.length ? opts : b.links[sh.goal];
      sh.from = sh.goal; sh.goal = pickFrom[Math.floor(rand(S) * pickFrom.length)];
    }
    [tx, tz] = b.centres[sh.goal];
  }
  const dx = tx - sh.x, dz = tz - sh.z, d = Math.hypot(dx, dz);
  if (d > 1e-4 && sp > 0) {
    const want = Math.atan2(dx, dz), turn = angDiff(sh.h, want), maxT = K.turn * dt;
    sh.h += clamp(turn, -maxT, maxT);
    // it turns to face where it goes before it sets off (its cone sweeps round corners); a chase never waits
    const go = sh.st === 'chase' || Math.abs(turn) < 0.6 ? Math.min(d, sp * dt) : 0;
    sh.x += dx / d * go; sh.z += dz / d * go;
  }
  sh.h = Math.atan2(Math.sin(sh.h), Math.cos(sh.h));
  sh.x = +clamp(sh.x, b.x0 + 0.3, b.x1 - 0.3).toFixed(4); sh.z = +clamp(sh.z, b.z0 + 0.3, b.z1 - 0.3).toFixed(4); sh.h = +sh.h.toFixed(4);
  sh.y = +world.hgt(sh.x, sh.z).toFixed(3);
  // the catch: close enough, and not sailing over its head
  for (const p of inside) {
    if (Math.hypot(p.av.x - sh.x, p.av.z - sh.z) < K.reach && p.av.y - sh.y < K.reachUp) {
      hooks.sap(p, sh, b);
      sh.st = 'stun'; sh.t = 0; sh.dur = K.sated; sh.tgt = null;   // full for a while
      break;
    }
  }
}
// a white-brew hit (the Waiter's mace or an arrow) dazzles a shadow for a moment
export function stunShadow(S, world, id, by, ev) {
  const K = world.content.balance.bramble;
  for (const P of S.brambles || []) for (const sh of P.shadows) if (sh.id === id && shadowAwake(sh)) {
    sh.st = 'stun'; sh.t = 0; sh.dur = K.stun; sh.tgt = null;
    ev.push({ type: 'shadowStun', sid: id, by }); return true;
  }
  return false;
}
// every shadow that is up and about, with where it stands (for the Waiter's lock-on and hits)
export function awakeShadows(S) {
  const out = [];
  for (const P of S.brambles || []) for (const sh of P.shadows) if (shadowAwake(sh) && sh.st !== 'stun') out.push(sh);
  return out;
}

// the entrance a caught avatar is thrown out of: the door nearest (along the maze's own paths) to where it was caught,
// the nearer as the crow flies when two are as far. Returns the door's index in b.doors.
export function nearestDoor(b, x, z) {
  const k = cellOf(b, x, z); let best = 0, bd = Infinity;
  b.doors.forEach((d, i) => {
    const steps = bfs(b.links, [d.cell])[k], key = steps * 1000 + Math.hypot(d.x - x, d.z - z);
    if (key < bd) { bd = key; best = i; }
  });
  return best;
}
// put avatar av outside door d (sim/brambles.js doors sit half a cell outside the fence), standing still and facing
// away from the maze: whatever it was doing (a roll, an orb ride, a jump) stops there
export function throwOut(av, d, world, out = 0) {
  const x = +(d.x + d.nx * out).toFixed(4), z = d.z;
  Object.assign(av, { x, z, y: +world.hgt(x, z).toFixed(3), vx: 0, vy: 0, vz: 0, speed: 0, accel: 0, yawRate: 0,
    heading: +Math.atan2(d.nx, 0).toFixed(4), ground: true, rising: false, air: 0, sinceGround: 0, jumpBuf: 0 });
  if ('roll' in av) av.roll = 0;
  delete av.ride;   // an orb with no rider bursts (sim/orb.js)
}

// ---------------------------------------------------------------- the feature (sim/features.js)
// what the thickets need from the rest of the game: a caught avatar is sapped (Glow, its pack) and thrown out at the
// nearest entrance; a bramble heart's Glow; how fast an avatar can go (fast movement is what a shadow hears)
function hooksFor(S, world, ev, api) {
  const K = world.content.balance.bramble;
  return {
    sap(p, sh, b) {
      const lost = K.spill ? (p.pack?.length || 0) : 0; if (K.spill) p.pack = [];
      api.addGlow(S, -K.sapGlow);
      const door = nearestDoor(b, p.av.x, p.av.z), d = b.doors[door];
      throwOut(p.av, d, world, K.door ?? 0);
      ev.push({ type: 'sapped', pid: p.id, sid: sh.id, patch: b.i, glow: K.sapGlow, lost, door, x: p.av.x, y: p.av.y, z: p.av.z, h: p.av.heading });
    },
    glow: v => api.addGlow(S, v),
    top: av => topSpeed(world.content.avatars[av.kind]),
  };
}
const on = world => world.brambles?.length && world.content.balance.bramble;
export const feature = {
  id: 'brambles', version: 1, order: 65, live: true,
  init: world => newBrambles(world),
  step: (S, world, dt, ev, api) => stepBrambles(S, world, dt, ev, hooksFor(S, world, ev, api)),
  beetleMoved(S, world, B) { const K = on(world); if (K) patchFence(world, B, K.fence); },   // it walks round the bramble thickets
  avatarMoved(S, world, av) { const K = on(world); if (K) hedgeWalls(world, av, K.pad, K.hedge); },   // thorns all the way up: nobody climbs or hops them
  targets(S, world, av, R, A, out) {   // shadow spirits up and about in the brambles
    for (const sh of awakeShadows(S)) if (Math.abs(sh.x - av.x) <= R && Math.abs(sh.z - av.z) <= R) out.push({ id: sh.id, x: sh.x, y: sh.y, z: sh.z, r: A.targetR, h: A.targetH });
  },
  hit(S, world, e, p, ev) { if (typeof e.id !== 'number' || e.id >= 0) return false; stunShadow(S, world, e.id, p.id, ev); return true; },   // dazzled for a moment
};
