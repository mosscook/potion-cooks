// Rest and hide (Moss, 2026-12-16: a larva cafe "needing to move through the maps slowly and strategically with
// recovery breaks and hiding"). The Steer player beds the cafe down: it stops, its cafe shuts, and after a moment its
// Glow slowly comes back, up to part of the sac; spirits notice it only up close. In a hollow (a sheltered dip by the
// path) the Glow comes back faster and all the way, and nothing notices the cafe at all. The rest of the family can
// go out scouting and foraging meanwhile. Pushing the Steer stick wakes it up. Numbers: content/rest.js.
//
//   S.rest   { on, t (seconds resting), hollow: index | -1, by: who bedded it down (a player id, or 'nav') }
//
// Command: rest { on }: the Steer player beds the cafe down (on: true) or gets it up (on: false).
// Events: restStart { hollow, pid }, restEnd { why: 'woke' | 'molt' | 'end' | 'nav' }, rested (the Glow is back to what this
//         spot gives), and Glow comes in as addGlow(S, v, 'rest') (the wave ledger shows it).
//
// Pure: plain data in, plain data out, no three.js or DOM.

const R = world => world.content.balance.rest;

// where the hollows are: each sits on the Navigator's path at its z (content/rest.js), worked out once per world
const SPOTS = new WeakMap();
export function hollows(world) {
  if (SPOTS.has(world)) return SPOTS.get(world);
  const path = world.route.path, out = (R(world)?.hollows || []).map(({ z }) => {
    let i = 0; while (i < path.length - 2 && path[i + 1][1] < z) i++;
    const [x0, z0] = path[i], [x1, z1] = path[i + 1], u = Math.max(0, Math.min(1, (z - z0) / ((z1 - z0) || 1)));
    return { x: x0 + (x1 - x0) * u, z };
  });
  SPOTS.set(world, out); return out;
}
// the hollow the cafe is in (index), or -1
export function hollowAt(world, x, z) {
  const r = R(world).r; return hollows(world).findIndex(h => Math.hypot(h.x - x, h.z - z) < r);
}
export const resting = S => !!S.rest?.on;
// how full this spot lets the sac get (0..1 of max)
const capHere = (world, rest) => rest.hollow >= 0 ? R(world).hollowCap : R(world).cap;

export function restCommand(S, world, p, on, ev) {
  const r = S.rest; if (!r || p.mode !== 'steer') return;
  if (on && !r.on) startRest(S, world, p.id, ev);
  else if (!on && r.on) stopRest(S, 'woke', ev);
}
// bed the cafe down where it stands. by: the player's id, or 'nav' when the Navigator does it (sim/crew.js)
export function startRest(S, world, by, ev) {
  const r = S.rest; if (!r || r.on || S.grow?.molt) return false;   // (a molting cafe is already lying still, shedding its skin)
  r.on = true; r.t = 0; r.full = false; r.hollow = hollowAt(world, S.beetle.x, S.beetle.z); r.by = by;
  ev.push({ type: 'restStart', hollow: r.hollow, pid: by });
  return true;
}
// get it up again (why: 'woke' | 'molt' | 'end' | 'nav', the Navigator moving on)
export function stopRest(S, why, ev) { const r = S.rest; r.on = false; r.t = 0; r.hollow = -1; delete r.by; ev.push({ type: 'restEnd', why }); }

export function stepRest(S, world, dt, ev, api) {
  const r = S.rest; if (!r?.on) return;
  if (!api.isLive(S)) { stopRest(S, 'end', ev); return; }
  const P = R(world), steer = api.workerAt(S, 'steer');
  if (steer && Math.hypot(steer.stick.x, steer.stick.y) > P.wake) { stopRest(S, 'woke', ev); return; }
  r.t += dt;
  if (r.t < P.settle || Math.abs(S.beetle.speed) > 0.2) return;
  const C = S.cafe, cap = capHere(world, r) * C.max, rate = r.hollow >= 0 ? P.hollowRegen : P.regen;
  if (C.glow < cap) {
    api.addGlow(S, Math.min(rate * dt, cap - C.glow), 'rest');
    if (C.glow >= cap - 1e-6 && !r.full) { r.full = true; ev.push({ type: 'rested', hollow: r.hollow }); }
  }
}

export const feature = {
  id: 'rest', version: 1, order: 18,   // before the beetle (20): a wake-up push moves it the same tick
  init: () => ({ on: false, t: 0, hollow: -1, full: false }),
  step: stepRest,
  commands: {
    rest: { doc: 'on: the Steer player beds the cafe down to rest and hide (true) or gets it up (false) (sim/rest.js)',
      run: (S, world, p, c, ev) => restCommand(S, world, p, !!c.on, ev) },
  },
  hold: S => (S.rest?.on ? 'hide' : false),
  notice: (S, world) => (!S.rest?.on ? 1 : S.rest.hollow >= 0 ? 0 : R(world).notice),
};
