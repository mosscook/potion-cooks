// The shared pause (Moss, 2026-12-16): anyone in the family cafe can pause the whole game for everyone, and anyone
// can carry on. While paused nothing moves on: no ticks, no Glow drain, no patrons, no timers (sim.js tick checks
// the freeze hook). Held sticks still register, so a thumb let go during the pause doesn't keep walking after it;
// every other command (taps, presses, entering stations) is dropped, not saved up for later.
//
//   S.pause   { on, by }   by: the player who paused (or carried on) last; a new run starts unpaused
//
// Command: pause { on: bool }: pause (on) or carry on (off), from anyone, any time during a run.
// Event:   pause { on, by, name }   by and name: who pressed it (by, not pid, so everyone gets the toast)
//
// Pure: plain data in, plain data out, no three.js or DOM.

export const newPause = () => ({ on: false, by: null });
export const paused = S => !!S.pause?.on && S.phase === 'play';

export function pauseCommand(S, world, p, c, ev) {
  const on = !!c.on;
  if (!S.pause || S.pause.on === on) return;
  S.pause.on = on; S.pause.by = p.id;
  ev.push({ type: 'pause', on, by: p.id, name: p.name || '' });
}

export const feature = {
  id: 'pause', version: 1, order: 1,
  init: () => newPause(),
  freeze: S => paused(S),
  commands: {
    pause: { doc: 'on: pause the game for everyone (on), or carry on (off); anyone can, any time in a run (sim/pause.js)',
      frozen: true, run: pauseCommand },
  },
};
