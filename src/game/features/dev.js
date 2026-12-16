// Dev toggles (sim/dev.js), in the client: the toast when a tester forces a station open or lets it lock again.
// (The ?dev button itself is game/dev.js.)
export const client = {
  id: 'dev',
  toasts: {
    dev: (e, me, ui) => ui.toast(`Dev: ${e.unlock} ${e.on ? 'open' : 'locked'}`, e.on ? '#9fb4ff' : ui.GREY),
  },
};
