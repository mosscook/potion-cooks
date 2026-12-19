// Dev mode (sim/dev.js), in the client: the toasts the tester sees for what the dev panel did (a forced station, the
// cafe started over, and devDone, which every other dev command sends with a short line of what it did).
// (The dev panel itself is game/dev.js.)
export const client = {
  id: 'dev',
  toasts: {
    dev: (e, me, ui) => ui.toast(`Dev: ${e.unlock} ${e.on ? 'open' : 'locked'}`, e.on ? '#9fb4ff' : ui.GREY),
    devDone: (e, me, ui) => ui.toast(`Dev: ${e.what}`, '#ffd36b'),
    devReset: (e, me, ui) => ui.toast(`Dev: cafe reset to ${e.stage[0].toUpperCase()}${e.stage.slice(1)}`, '#ff6b6b'),
  },
};
