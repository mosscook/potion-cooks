// Prep on the road (sim/prep.js): toasts for the prep bench, and its tester switch in the ?dev panel. The bench
// itself (the shutters, the mortar, the jars and the round window onto the road ahead) is drawn in game/bar-ui.js with
// the rest of the Bar.
const GREY = '#8ea3a6';

export const client = {
  id: 'prep',
  toasts: {
    prepFull(e, me, ui) { if (e.pid === me?.id) ui.toast('No room for another jar', GREY); },
    barShut(e, me, ui) { if (e.pid === me?.id) ui.toast('Shutters shut: order dropped', GREY); },
    barRacked(e, me, ui) { if (e.pid === me?.id) ui.toast('Shutters shut: onto the rack', ui.DRINKS?.[e.i]?.css || GREY); },
  },
  dev: [{ id: 'shut', group: 'Run', label: 'Shutters shut', icon: 'bar', color: '#c49bff', kind: 'toggle',
    get: S => !!S.prep?.shut, set: (on, c) => c.send({ type: 'devShut', on: !!on }) }],
};
