// Seat drivers for the headless balance runs (test/sim/balance.test.js; the unified design's PR 4: "a headless test
// drives a whole road with scripted bots in each seat"). Each plays one seat about as a practised person would, through
// the same commands a person sends, with a person's pauses and now and then a slip; the cafe's own bots (the
// Navigator, the Servor, the Brewor's kettle, the Launchor, the Foragor) keep every seat nobody fills, as in a real run.
// The ground and air drivers, like the wave test's Bird (waves.test.js), move their avatar straight to where
// they mean to be at its top speed instead of steering it round things: the run is about what each seat earns, not
// about pathfinding.
//
//   const d = barSeat(world, 'p1'); each tick: g.run(1, d.step(S, dt))   (every driver's commands for that tick)
import { alongBar, flickFor, garnishFits, natureFits, gameOf, queue, workerAt, rackCount, launchorPick, flying, canSleep, sleepyCarry, towerStat, towerUp, seedOf, rankOf, trainProblem } from '../../src/sim/index.js';

// a driver's own dice (never the game's), the same every run
function dice(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const alive = s => !s.decor && s.state !== 'content' && s.state !== 'leave';
const towards = (av, x, z, sp, dt) => { const dx = x - av.x, dz = z - av.z, d = Math.hypot(dx, dz), k = Math.min(1, sp * dt / (d || 1)); av.x += dx * k; av.z += dz * k; av.vx = av.vz = 0; return d; };

// ---------------------------------------------------------------- the Bar
// It plays each brew game for a hit most of the time (miss: the chance it fumbles an action), garnishes with the jar
// that fits the patron best, and slides the bottle to it (slip: the chance it is off by up to err along the bar). In a
// wave, between orders, it pours rack refills of what the wave wants and the rack lacks (more than one short); with
// nobody in line it batches the rack.
// A person at the Bar holds the cafe still (sim.js stepBeetle), so it steps out onto the deck to let the Navigator walk
// on: once the line is served and no wave is on (after `idle` seconds), or once the stop has gone on for `stop` seconds
// (the unified design: stops of 40 to 90 seconds; a line keeps forming while the cafe stands). It steps back in when
// the cafe stops and opens to a line again, `away` units further down the road.
export function barSeat(world, pid, { think = 0.9, miss = 0.15, slip = 0.15, err = 0.6, idle = 5, stop = 75, away = 20, seed = 11 } = {}) {
  const rnd = dice(seed), ING = world.content.ingredients, P = world.content.balance.bar;
  let wait = 1, cur = null, dressed = false, gone = 0, plan = [], quiet = 0, here = 0, left = -1e9;
  const game = (S, b) => {   // one brew game's next move: [] or a command
    if (!plan.length || plan.b !== b) { plan = [0, 1, 2].map(() => rnd() >= miss); plan.b = b; wait = think * 0.5; }
    if (wait > 0) return [];
    const hit = plan[b.presses] ?? true, after = () => { wait = 0.35; };
    if (gameOf(b) === 'stir') {
      const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      if (hit ? off <= b.w * 0.5 : off > b.w + 0.3 && off < Math.PI) { after(); return [{ type: 'brewTap' }]; }
    } else if (gameOf(b) === 'pour') {
      if (!b.hold) return [{ type: 'brewHold', on: true }];
      if (hit ? b.level >= (b.band[0] + b.band[1]) / 2 : b.level > b.band[1] + 0.03) { after(); return [{ type: 'brewHold', on: false }]; }
    } else {
      const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + (hit ? s.grow + 0.05 : 0));
      if (k >= 0) { after(); return [{ type: 'pickSpore', k }]; }
    }
    return [];
  };
  // the jar that fits patron s best (its mood, then its temperature), or -1
  const jar = (S, s) => {
    let best = -1, bs = 0;
    for (let k = 0; k < ING.length; k++) {
      if (!(S.cafe.pantry?.[k] > 0)) continue;
      const sc = (garnishFits(world, s.mood, k) ? 2 : 0) + (s.temp && natureFits(world, s.temp, k) ? 1 : 0) - (P.fancy.includes(ING[k].trait) ? 0.5 : 0);
      if (sc > bs) { bs = sc; best = k; }
    }
    return best;
  };
  return {
    pid,
    step(S, dt) {
      const p = S.players[pid]; if (!p || S.phase !== 'play') return [];
      const b = S.cafe.brew, o = S.bar?.order, line = queue(S).length > 0;
      if (p.mode !== 'bar') {
        quiet = 0; here = 0;
        const go = (S.cafe.open && line && S.beetle.z > left + away) || S.waves?.active;
        return p.mode === 'deck' && go ? [{ type: 'enter', station: 'bar' }] : [];
      }
      quiet = !o && !b && !line && !S.waves?.active ? quiet + dt : 0; here += dt;
      if (quiet > idle || (here > stop && !S.waves?.active && !b && !(o && o.by === pid && o.q >= 0))) { left = S.beetle.z; return [{ type: 'leave' }]; }
      wait -= dt;
      const D = world.content.drinks.length, cap = S.cafe.stats?.rack ?? world.content.balance.rack.max;
      // in a wave, between orders (or before one's game starts), a rack refill of what the wave wants and the rack lacks
      if (S.waves?.active && wait <= 0 && S.cafe.rack.length < cap && ((!b && !(o && o.by === pid)) || (b && o && o.by === pid && b.order != null && b.presses === 0))) {   // (never with a finished bottle in hand: that one goes out first)
        const need = Array(D).fill(0); for (const s of S.spirits) if (alive(s) && s.wave) need[s.want]++;
        let i = -1, bd = 1; for (let k = 0; k < D; k++) { const d = need[k] - rackCount(S, k); if (d > bd) { bd = d; i = k; } }
        if (i >= 0) { wait = think; return [{ type: 'drink', i }]; }
      }
      if (b && b.by === pid) return game(S, b);
      if (wait > 0) return [];
      if (o && o.by === pid && !o.boss) {
        if (o !== cur) { cur = o; dressed = false; }
        if (o.q < 0 || o.sl) return [];
        const s = S.spirits.find(q => q.id === o.sid && (q.state === 'wait' || q.state === 'impatient'));
        if (!s) { wait = think; return ++gone > 2 ? [{ type: 'barSlide', v: 40 }] : []; }   // its patron left: the order finds another (sim/bar.js), or it slides the bottle away and starts afresh
        gone = 0;
        if (!dressed) { dressed = true; wait = think; const k = jar(S, s); return k >= 0 ? [{ type: 'barGarnish', k }] : []; }
        let to = alongBar(S, s); if (rnd() < slip) to += (rnd() * 2 - 1) * err;
        wait = think; return [{ type: 'barSlide', v: +flickFor(world, o.at, to).toFixed(3) }];
      }
      if (o) return [];
      if (!line && !S.waves?.active && S.cafe.rack.length < 3) {   // a quiet moment: a batch for the rack, of what's wanted round about
        const need = Array(D).fill(0); for (const s of S.spirits) if (alive(s) && s.state === 'crave') need[s.want]++;
        let i = 0; for (let k = 1; k < D; k++) if (need[k] - rackCount(S, k) > need[i] - rackCount(S, i)) i = k;
        wait = think; return [{ type: 'drink', i }];
      }
      return [];
    },
  };
}

// ---------------------------------------------------------------- the Launcher
// A person at the launcher: the Launchor's picks (sim/crew.js), at a person's pace, leading the target a little.
export function launcherSeat(world, pid, { every = 1.1 } = {}) {
  let wait = 1; const api = { queue, workerAt }, L = world.content.balance.launch;
  return {
    pid,
    step(S, dt) {
      const p = S.players[pid]; if (!p || S.phase !== 'play') return [];
      if (p.mode !== 'launch') return p.mode === 'deck' ? [{ type: 'enter', station: 'launch' }] : [];
      if ((wait -= dt) > 0) return [];
      const pick = launchorPick(S, world, api); if (!pick) { wait = 0.3; return []; }
      const s = pick.s, B = S.beetle, T = Math.min(L.flight[1], Math.max(L.flight[0], Math.hypot(s.x - B.x, s.z - B.z) * L.flightPerUnit));
      wait = every; return [{ type: 'drink', i: pick.i }, { type: 'fire', x: s.x + s.wvx * T, z: s.z + s.wvz * T }];
    },
  };
}

// ---------------------------------------------------------------- the ground seat: the Waiter
// Out of the hatch as the Waiter: after the ferals first, then wave spirits, then anyone craving near the cafe, but
// (like the Launchor, sim/crew.js) not a craving patron that will walk up to the open window anyway; its mace carries
// the drink its target wants while the rack has one, else white brew. With nobody to serve it heads back to the
// cafe's side (and follows it down the road).
export function waiterSeat(world, pid, { range = 30, every = 0.45 } = {}) {
  let cd = 0; const A = world.content.avatars?.waiter ?? {}, sp = A.maxSpeed ?? 5, near = world.content.balance.crew?.lob?.skipNear ?? 20;
  return {
    pid,
    step(S, dt) {
      const p = S.players[pid]; if (!p || S.phase !== 'play') return [];
      if (p.mode !== 'exit' || p.av?.kind !== 'waiter') return p.mode === 'deck' ? [{ type: 'enter', station: 'exit', kind: 'waiter' }] : [];
      const av = p.av, B = S.beetle, out = []; cd -= dt;
      let t = null, ts = Infinity;
      for (const s of S.spirits) {
        if (!alive(s) || (s.state !== 'crave' && s.state !== 'feral') || (flying(s) && !(s.sleep > 0))) continue;
        const dB = Math.hypot(s.x - B.x, s.z - B.z); if (dB > range) continue;
        if (S.cafe.open && s.state === 'crave' && !s.wave && s.kind !== 'strider' && !flying(s) && dB < near) continue;   // it will walk up to the window
        const sc = Math.hypot(s.x - av.x, s.z - av.z) - (s.state === 'feral' ? 40 : 0) - (s.wave ? 15 : 0);
        if (sc < ts) { ts = sc; t = s; }
      }
      if (!t) {   // back beside the cafe
        const hx = B.x - Math.cos(B.h) * 4.5, hz = B.z + Math.sin(B.h) * 4.5;
        towards(av, hx, hz, sp, dt); return out;
      }
      const want = rackCount(S, t.want) ? t.want : null;
      if ((p.kit?.potion ?? null) !== want) out.push({ type: 'waiterKit', potion: want ?? world.content.whiteAmmo });
      av.heading = Math.atan2(t.x - av.x, t.z - av.z);
      const d = Math.hypot(t.x - av.x, t.z - av.z);
      if (d > 1.1) towards(av, t.x - (t.x - av.x) / d * 1.0, t.z - (t.z - av.z) / d * 1.0, sp, dt);
      else if (cd <= 0) { cd = every; out.push({ type: 'avatarTap', act: 'attack' }); }
      return out;
    },
  };
}

// ---------------------------------------------------------------- the air seat: the Bird
// Out as the Bird: its free token goes on the Kettle, its level points on the Kettle and the Net turn about (train:
// the order it takes them in). It drops both beside the cafe while the cafe stands or a wave is on, fetches them with its
// claw to set them down again when the cafe has moved on (side: 'back', away from the serving window, where they take no
// customers from the Bar; 'window': by it, for a cafe nobody serves at), throws its potions at the thickest bunch of ferals and wave
// patrons near the cafe (leading them by the bottle's fall, slip: how far off it may be) and at flying Duskwings, which
// anyone can then serve, and splashes a kettle that runs dry.
export function birdSeat(world, pid, { every = 1, slip = 0.7, up = 4.4, side = 'back', potions = true, train = ['kettle', 'net', 'kettle', 'net', 'kettle', 'net', 'swift'], seed = 23 } = {}) {
  const rnd = dice(seed), BD = world.content.avatars?.overseer ?? {}, sp = (BD.maxSpeed ?? 11) * 0.8, SL = world.content.balance.sleepy, fall = Math.sqrt(2 * up / SL.gravity);
  const spots = side === 'window' ? { kettle: [-7, 1.5], net: [-6, -5] } : { kettle: [7, 1.5], net: [6, -5] }; let wait = 1, home = null;
  const over = (av, x, z, dt) => { av.y += (world.hgt(av.x, av.z) + up - av.y) * Math.min(1, dt * 3); av.vy = 0; return towards(av, x, z, sp, dt); };
  return {
    pid,
    step(S, dt) {
      const p = S.players[pid]; if (!p || S.phase !== 'play') return [];
      if (p.mode !== 'exit' || p.av?.kind !== 'overseer') return p.mode === 'deck' ? [{ type: 'enter', station: 'exit', kind: 'overseer' }] : [];
      const av = p.av, B = S.beetle; wait -= dt;
      const ranks = {}, next = train.find(k => (ranks[k] = (ranks[k] || 0) + 1) > rankOf(S, pid, k));
      if (next && !trainProblem(S, world, pid, next)) return [{ type: 'train', stat: next }];
      if (av.claw) { over(av, av.x, av.z, dt); return []; }
      const full = potions && sleepyCarry(S, world, pid).n > 0;
      // its towers, where the cafe stands
      const still = Math.abs(B.speed || 0) < 0.3 || !!S.waves?.active;
      if (still) for (const kind of ['kettle', 'net']) {
        const q = seedOf(S, pid, kind), t = q.tower;
        if (t && Math.hypot(t.x - B.x, t.z - B.z) > 14 && !S.spirits.some(s => s.net === t.id)) {
          if (over(av, t.x, t.z, dt) < 1 && wait <= 0) { wait = every; return [{ type: 'claw' }]; }
          return [];
        }
        if (q.st !== 'ready') continue;
        const c = Math.cos(B.h), s = Math.sin(B.h), [lx, lz] = spots[kind], k = home?.kind === kind ? home.n : 0, a = k * 0.9;   // (no room there? a bit further round)
        const dx = lx * Math.cos(a) - lz * Math.sin(a), dz = lx * Math.sin(a) + lz * Math.cos(a);
        if (over(av, B.x + dx * c + dz * s, B.z - dx * s + dz * c, dt) < 0.5 && wait <= 0) { wait = every * 0.5; home = { kind, n: k + 1 }; return [{ type: 'tower', kind }]; }
        return [];
      }
      if (full) {
        const dry = S.towers.find(t => t.by === pid && towerUp(t) && t.kind === 'kettle' && t.tank < towerStat(world, t, 'tank') * 0.4) || S.towers.find(t => t.by === pid && t.broken);
        let x, z, go = false;
        const dw = S.spirits.find(s => alive(s) && flying(s) && canSleep(s) && !(s.sleep > 0) && (s.state === 'crave' || s.state === 'feral') && Math.hypot(s.x - B.x, s.z - B.z) < 26);
        if (potions === 'tower' && !dry) { over(av, B.x + 6, B.z, dt); return []; }   // (potions: 'tower': only for its kettle)
        if (dry) { x = dry.x; z = dry.z; go = true; }
        else if (dw) { x = dw.x + dw.wvx * fall; z = dw.z + dw.wvz * fall; go = true; }
        else {   // the thickest bunch
          const foes = S.spirits.filter(s => alive(s) && canSleep(s) && !(s.sleep > 0) && !s.net && (s.state === 'feral' || (s.wave && s.state === 'crave')) && Math.hypot(s.x - B.x, s.z - B.z) < 24);
          let best = 0; for (const s of foes) { let n = 0; for (const o of foes) if (Math.hypot(o.x - s.x, o.z - s.z) < 2.4) n += o.state === 'feral' ? 2 : 1; if (n > best) { best = n; x = s.x + s.wvx * fall; z = s.z + s.wvz * fall; go = true; } }
        }
        if (go) {
          if (over(av, x, z, dt) < 0.4 && wait <= 0) { wait = every; av.x += (rnd() * 2 - 1) * slip; av.z += (rnd() * 2 - 1) * slip; return [{ type: 'sleepyDrop' }]; }
          return [];
        }
      }
      over(av, B.x - Math.cos(B.h) * 6, B.z + Math.sin(B.h) * 6, dt);
      return [];
    },
  };
}

// the seats a family of n fills (the unified design's "Seats by family size"): 1 the Bar; 2 + a ground avatar;
// 3 + the Launcher; 4 + an air seat
export const SEATS = ['bar', 'ground', 'launch', 'air'];
const MAKERS = { bar: barSeat, ground: waiterSeat, launch: launcherSeat, air: birdSeat };
export const seatDrivers = (world, n) => SEATS.slice(0, n).map((seat, k) => ({ seat, ...MAKERS[seat](world, `p${k + 1}`) }));
