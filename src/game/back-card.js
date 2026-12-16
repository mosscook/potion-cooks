// Back after a drop (online): the room kept the spot this device was at when it dropped (worker/room-core.js join),
// and while you wait on the ship this card asks where to go: back to that spot (its station's icon, or your avatar's
// outside) or stay on the ship (the beetle). Icons only, like every other card (src/README.md "Controls and UI").
import { icon } from './icons.js';

const STATION_ICONS = new Set(['steer', 'launch', 'counter', 'brew', 'automate', 'exit', 'map', 'kite']);
const AVATAR_ICONS = new Set(['beast', 'waiter', 'overseer']);

// the icon for the spot you left: the avatar you were outside as, or the station you worked
export function spotIcon(back) {
  if (back?.mode === 'exit' && AVATAR_ICONS.has(back.kind)) return back.kind;
  return STATION_ICONS.has(back?.mode) ? back.mode : 'spirit';
}

// blocked(): another card is up (the spirit maker opens first on every visit); this one waits behind it
export function makeBackCard(el, onAnswer, blocked = () => false) {
  let shown = null;
  function answer(spot) { if (!shown) return; shown = null; el.hidden = true; onAnswer(spot); }
  return {
    show(back) {
      shown = back;
      el.innerHTML = `<button class="btn" id="bBackSpot" aria-label="Back where I was">${icon(spotIcon(back))}</button>`
        + `<button class="btn" id="bBackShip" aria-label="Back on the ship">${icon('beetle')}</button>`;
      el.querySelector('#bBackSpot').addEventListener('click', () => answer(true));
      el.querySelector('#bBackShip').addEventListener('click', () => answer(false));
      el.hidden = blocked();
    },
    // every frame: shows once the card in front of it closes
    sync() { const h = !shown || blocked(); if (el.hidden !== h) el.hidden = h; },
    // the run ended or restarted, or you went to a station yourself: the question is gone
    hide() { shown = null; el.hidden = true; },
    get open() { return !!shown; },
  };
}
