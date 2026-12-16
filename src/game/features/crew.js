// The bots as a team (sim/crew.js), in the client: a toast when the Navigator changes its plan (a marker, a forage
// stop, a hollow, waiting for the family), so everyone can tell why the cafe stopped or turned off the path.
const NAV = '#7fe0d0';
const SAY = {
  mark: 'Navigator: off to the marker',
  forage: 'Navigator: stopping for the Foragor',
  rest: 'Navigator: off to rest',
  hide: 'Navigator: hiding from the swarm',
  wait: 'Navigator: waiting for you',
  molt: 'Navigator: stopping to molt',
  meta: 'Navigator: off to a hollow to change',
};

export const client = {
  id: 'crew',
  toasts: {
    crew: (e, me, ui) => { if (SAY[e.plan]) ui.toast(SAY[e.plan], NAV); },
    crewMovingOn: (e, me, ui) => ui.toast('Navigator: moving on', NAV),
    crewStuck: (e, me, ui) => { if (e.dropped) ui.toast("Navigator can't reach that marker", ui.GREY); },
  },
};
