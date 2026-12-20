// The Map station's bag (asked 2026-12-20: too many icons on the map; keep things in a little bag and a menu, as Zelda
// does). The chart shows the route, the cafe, the avatars, the family's pins and waymarks and whatever is urgent; the
// rest waits in the bag as lenses: Forage, Traps, Mines, Nests, Travellers (game/symbols.js LENSES). Tap the bag, then
// a lens: its layer shows on the chart with its icons, and the lens's count says how many there are. Lit lenses stay lit
// (remembered on this device) until tapped again; the bag's button is lit while any is.
//
//   const bag = makeMapBag({ button, card, icon })
//   bag.sync(shown, counts)   about ten times a second: shown = at the Map station; counts = mapView.counts(S)
//   bag.toggle(on?)   bag.open   bag.el (the open card)
//
// Keys: B at the Map opens and shuts it (a controller's Y), Esc shuts it. With a controller, the d-pad moves along the
// lenses, A turns one on or off, B shuts the card.
//
// The card closes on a second tap of the bag, a tap anywhere else, Esc, or leaving the Map. Lens taps keep it open.
import { LENSES, lenses } from './symbols.js';

export function makeMapBag({ button, card, icon }) {
  let open = false, shown = false, countKey = '';
  // (the hidden close button is for a controller: B on a card presses its [data-close], game/gamepad.js)
  card.innerHTML = LENSES.map(l => `<button class="btn" data-lens="${l.id}" aria-label="${l.name}" aria-pressed="false" style="--lc:${l.color}">${icon(l.icon)}<b class="n"></b></button>`).join('')
    + '<button data-close hidden aria-label="Close"></button>';
  const btns = [...card.querySelectorAll('[data-lens]')];
  function paint() {
    let any = false;
    for (const b of btns) { const on = lenses.has(b.dataset.lens); any ||= on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    button.classList.toggle('on', any);
  }
  function toggle(on = !open) {
    open = !!on && shown; card.hidden = !open;
    button.classList.toggle('open', open); button.setAttribute('aria-expanded', String(open));
  }
  button.addEventListener('click', () => toggle());
  card.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { toggle(false); return; }
    const b = e.target.closest('[data-lens]'); if (!b) return; lenses.set(b.dataset.lens); paint();
  });
  document.addEventListener('pointerdown', e => { if (open && !card.contains(e.target) && !button.contains(e.target)) toggle(false); }, true);
  addEventListener('keydown', e => { if (open && e.code === 'Escape') { toggle(false); e.stopImmediatePropagation(); } }, true);
  paint();
  return {
    toggle, get open() { return open; },
    get el() { return open ? card : null; },   // the open card, for a controller's focus ring (game/gamepad.js)
    sync(at, counts = {}) {
      if (at !== shown) { shown = at; button.hidden = !at; if (!at) toggle(false); }
      if (!open) return;
      const key = LENSES.map(l => counts[l.id] ?? '').join(',');
      if (key === countKey) return; countKey = key;
      for (const b of btns) { const n = counts[b.dataset.lens]; b.querySelector('.n').textContent = n ? String(n) : ''; }
    },
  };
}
