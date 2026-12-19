// The top bar's menu (Moss 2026-12-19: "the UI has gotten cluttered and inconsistent ... tuck less essential stuff in
// the persistent HUD"). The top bar keeps what matters every moment: Leave, Glow, the route, Pause, and this one menu
// button. Everything else sits in the card it opens, just under it:
//   - the Growth bar (tap: the evolution card) and the Level pill (tap: my level card). They come back out into the
//     HUD's second row by themselves whenever there is something to do there (an evolution to pick, the molt under
//     way, points to spend: game/ui.js, game/levels-ui.js);
//   - Sound, Invite, the watch link (online), and the tester's dev panel (?dev, game/dev.js).
// A dot on the button shows when something inside wants a look (someone is watching; a point to spend).
//
//   const menu = makeMenu({ button, card })
//   menu.buttons   the row the round buttons go in       menu.progress   the row the pills go in
//   menu.toggle(on?)   menu.open   menu.dot(color | '')   menu.sync(hudShown)   every frame
//
// Closes on a second tap of the button, a tap anywhere else, Esc, or when the HUD goes (title card, town).
export function makeMenu({ button, card }) {
  const buttons = card.querySelector('#menuBtns'), progress = card.querySelector('#menuProgress'), dotEl = button.querySelector('.dot');
  let open = false;
  function place() {   // under the button, kept on screen
    const r = button.getBoundingClientRect();
    card.style.left = Math.max(8, Math.min(r.left, innerWidth - card.offsetWidth - 8)) + 'px';
  }
  function toggle(on = !open) {
    open = !!on; card.hidden = !open;
    button.classList.toggle('open', open); button.setAttribute('aria-expanded', String(open));
    if (open) place();
  }
  button.addEventListener('click', () => toggle());
  // a pick inside puts it away too (the card it opens, or the sound it switched, is what you look at next)
  card.addEventListener('click', e => { if (e.target.closest('button,a')) toggle(false); });
  // a tap outside the card and the button puts it away (the tap still does what it does there)
  document.addEventListener('pointerdown', e => { if (open && !card.contains(e.target) && !button.contains(e.target)) toggle(false); }, true);
  addEventListener('keydown', e => { if (open && e.code === 'Escape') { toggle(false); e.stopImmediatePropagation(); } }, true);
  addEventListener('resize', () => { if (open) place(); });
  return {
    buttons, progress, toggle,
    get open() { return open; },
    get el() { return open ? card : null; },
    dot(color) { const v = color ? '•' : ''; if (dotEl.textContent !== v) dotEl.textContent = v; if (color) dotEl.style.setProperty('--c', color); },
    sync(shown) { if (!shown && open) toggle(false); },
  };
}
