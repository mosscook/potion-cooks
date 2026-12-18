// Asking for a brew (sim/asks.js), in the client: the toast everyone gets when the Counter or the Launcher taps a drink
// the rack has run out of. The rest shows in the HUD (ui.js): a chip per wanted drink in the alerts, a pulsing ring and
// the asker's station on that drink's Brew button, and a bell mark on the empty button that asked.
export const FROM = { counter: 'Counter', launch: 'Launcher' };

export const client = {
  id: 'asks',
  toasts: {
    askBrew(e, me, ui) {
      const d = ui.DRINKS[e.i]; if (!d) return;
      ui.toast(e.by === me?.id ? `Asked for ${d.name}` : `${FROM[e.from] || 'Someone'} needs ${d.name}`, d.css);
    },
  },
};
