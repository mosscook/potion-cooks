// Dev toggles (sim/dev.js), in the client: the toast when a tester forces a station open or lets it lock again, or
// starts the cafe over.
// (The ?dev button itself is game/dev.js.)
export const client = {
  id: 'dev',
  toasts: {
    dev: (e, me, ui) => ui.toast(`Dev: ${e.unlock} ${e.on ? 'open' : 'locked'}`, e.on ? '#9fb4ff' : ui.GREY),
    devReset: (e, me, ui) => ui.toast(`Dev: cafe reset to ${e.stage[0].toUpperCase()}${e.stage.slice(1)}`, '#ff6b6b'),
  },
};
