// The Map station (sim/map.js), in the client: its toasts. (The chart is map-view.js, the marker out in the forest
// nav-marker.js.)
export const client = {
  id: 'map',
  toasts: {
    markReached: (e, me, ui) => ui.toast(e.left ? `Marker reached · ${e.left} more` : 'Marker reached', '#ffd27a'),
    markFog: (e, me, ui) => ui.toast('Still in the fog', ui.GREY),
    marksFull: (e, me, ui) => ui.toast('Every pin is out', ui.GREY),
  },
};
