// The Map station (sim/map.js), in the client: its toasts. (The chart is map-view.js, the marker out in the forest
// nav-marker.js.)
export const client = {
  id: 'map',
  // the dev panel (game/dev.js): lift all the fog off the chart (sim/map.js devReveal)
  dev: [{ id: 'reveal', group: 'Run', label: 'Reveal the map', icon: 'map', color: '#7fe0d0', kind: 'action', run: c => c.send({ type: 'devReveal' }) }],
  toasts: {
    markReached: (e, me, ui) => ui.toast(e.left ? `Marker reached · ${e.left} more` : 'Marker reached', '#ffd27a'),
    markFog: (e, me, ui) => ui.toast('Still in the fog', ui.GREY),
    marksFull: (e, me, ui) => ui.toast('Every pin is out', ui.GREY),
  },
};
