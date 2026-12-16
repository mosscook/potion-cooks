// The shared pause (sim/pause.js), in the client: everyone gets a toast saying who paused or carried on.
// (The button and the veil are game/pause.js.)
export const client = {
  id: 'pause',
  toasts: {
    pause: (e, me, ui) => ui.toast(`${e.on ? 'Paused' : 'Unpaused'}${e.name && e.by !== me?.id ? ` · ${e.name}` : ''}`, e.on ? '#ffd36b' : '#7fe0d0'),
  },
};
