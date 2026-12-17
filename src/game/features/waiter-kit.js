// The Waiter's kit (sim/waiter-kit.js), in the client: the toast when the brew it carries runs out on the rack and it
// goes back to White. (The picker itself is game/waiter-kit.js, made by the Waiter's controls, game/waiter-out.js.)
export const client = {
  id: 'waiterKit',
  toasts: {
    potionOut: (e, me, ui) => { const d = ui.DRINKS[e.i]; ui.toast(`No ${d?.name || 'brew'} left: White`, d?.css || ui.GREY); },
  },
};
