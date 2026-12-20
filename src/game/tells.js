// The patron tells as little pictures (the colours of game/features/bar.js KINDS): the pantry shelf's hints at the
// Bar (game/bar-ui.js), the Learn guide and the viewer's patron profiles. Plain strings, no DOM.
export const TELL_SVG = {
  sleepy: '<circle cx="6" cy="11" r="3.2" fill="none" stroke="#c8b8ff" stroke-width="1.6"/><circle cx="11.5" cy="5" r="2.4" fill="none" stroke="#c8b8ff" stroke-width="1.4"/>',
  jittery: '<path d="M9 1 L5 9 L8.5 9 L6 15 L12 6.5 L8.6 6.5 L11 1 Z" fill="#ffe066"/>',
  gloomy: '<path d="M3.5 9 a3 3 0 0 1 2.4-4.6 a3.6 3.6 0 0 1 6.6 1 a2.4 2.4 0 0 1 0 3.6 Z" fill="#8fa3c4"/><path d="M6 11.5 l-0.8 2.5 M9.5 11.5 l-0.8 2.5" stroke="#7fb4ff" stroke-width="1.4" stroke-linecap="round"/>',
  peckish: '<rect x="3" y="4" width="3.2" height="3.2" fill="#c89a5a" transform="rotate(12 4.6 5.6)"/><rect x="9" y="7" width="3" height="3" fill="#c89a5a" transform="rotate(-20 10.5 8.5)"/><rect x="5" y="11" width="2.6" height="2.6" fill="#c89a5a"/>',
  chilly: '<path d="M8 2 L13 5 L13 11 L8 14 L3 11 L3 5 Z" fill="#d8f4ff" opacity=".9"/>',   // frost: a warm garnish soothes it
  toasty: '<path d="M5 14 q-2-3 0-6 t0-6 M11 14 q-2-3 0-6 t0-6" fill="none" stroke="#ff9a4a" stroke-width="1.6" stroke-linecap="round"/>',   // heat: a cool one does
  any: '<path d="M8 1.5 L9.6 6.4 L14.5 8 L9.6 9.6 L8 14.5 L6.4 9.6 L1.5 8 L6.4 6.4 Z" fill="#fff2a8"/>',   // rare: fixes every mood, suits any temperature
};
// one tell as an inline SVG (16 x 16 viewBox)
export const tellSvg = (id, cls = '') => TELL_SVG[id] ? `<svg viewBox="0 0 16 16"${cls ? ` class="${cls}"` : ''}>${TELL_SVG[id]}</svg>` : '';
