// The Waiter's kit (Moss 2026-12-17): which brew its mace (or squeezer), arrows and bombs carry, and the bulb squeezer
// toggle that swaps the mace for a short-range squirter (a test idea). The kit belongs to the player, so it stays as it
// was set from one trip outside to the next.
//
//   p.kit   { potion: null (white brew) | drink index, gear: 'mace' | 'squeezer' }   on the player (no S slice)
//
// White is the default and costs only tank brew, as before. A coloured hit takes one drink of that colour off the cafe's
// rack when it lands on a spirit (a miss costs nothing more than the tank brew), and splashes the spirit exactly like a
// launched drink of that colour (sim.js drinkHit: their own drink makes them content, a wrong one raises their need).
// A bomb's burst takes one drink for everything it splashes. When the rack has none of that colour left the hit is a
// white one and the kit goes back to white (event potionOut), like the launcher.
//
// Command: waiterKit { potion: drink index | the white ammo index | null, gear: 'mace' | 'squeezer' }   either or both
// Events:  waiterKit { pid, potion, gear } | potionOut { pid, i }
// Each tick before the players step, the kit is copied onto a Waiter outside (av.potion, av.gear), which sim/waiter.js
// reads. Pure: plain data, no three.js or DOM.

const GEARS = ['mace', 'squeezer'];
export const kitOf = p => ({ potion: p.kit?.potion ?? null, gear: p.kit?.gear ?? 'mace' });

// a drink index the kit can hold: null for white (or anything that isn't a drink)
export function kitPotion(world, v) {
  const n = world.content.drinks.length;
  return Number.isInteger(v) && v >= 0 && v < n ? v : null;
}

export function kitCommand(S, world, p, c, ev) {
  const k = kitOf(p);
  if ('potion' in c) k.potion = kitPotion(world, c.potion);
  if (GEARS.includes(c.gear)) k.gear = c.gear;
  p.kit = k;
  if (p.av?.kind === 'waiter') { p.av.potion = k.potion; p.av.gear = k.gear; }
  ev.push({ type: 'waiterKit', pid: p.id, potion: k.potion, gear: k.gear });
}

// a Waiter's hit made with a coloured brew, on a patron spirit: one drink off the rack, then splash it with that drink
export function kitHit(S, world, e, p, ev, api) {
  const i = kitPotion(world, e.potion);
  if (i == null) return false;   // white: the core's white hit
  const s = S.spirits.find(o => o.id === e.id);
  if (!s || s.decor || s.state === 'content' || s.state === 'leave') return false;
  const av = p.av;
  if (!(e.by === 'bomb' && av && av.paidBomb === e.bomb)) {
    if (!api.takeDrink(S, i)) {
      if (p.kit && p.kit.potion === i) { p.kit.potion = null; if (av) av.potion = null; ev.push({ type: 'potionOut', pid: p.id, i }); }
      return false;   // a white hit instead
    }
    if (e.by === 'bomb' && av) av.paidBomb = e.bomb;
  }
  api.drinkHit(S, world, s, i, p.id, ev);
  return true;
}

export const feature = {
  id: 'waiterKit', version: 1, order: 59.5, live: true,
  step(S) {
    for (const p of Object.values(S.players)) if (p.av?.kind === 'waiter') { const k = kitOf(p); p.av.potion = k.potion; p.av.gear = k.gear; }
  },
  commands: {
    waiterKit: { doc: "potion (a drink index, or white), gear ('mace' | 'squeezer'): what the Waiter's mace, arrows and bombs carry, and whether a bulb squeezer replaces the mace (sim/waiter-kit.js)",
      run: kitCommand },
  },
  hit: kitHit,
};
