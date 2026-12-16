// The shared pause (Moss, 2026-12-16), in the client: a button up in the top bar, away from both thumbs, that pauses
// the game for everyone in the family cafe; anyone presses it again (it shows Play then) to carry on. While paused
// a veil dims the game and catches taps, so nothing below it gets pressed by mistake; the pause button and the HUD
// stay above it. P on a keyboard does the same. The sim does the pausing (sim/pause.js); online, the room's sim
// takes the command from anyone like any other.
import { paused } from '../sim/index.js';

export function makePause({ send, button, veil }) {
  let on = false, want = null, sentAt = -1e9;
  const show = v => {
    on = v;
    button.classList.toggle('paused', v);
    button.setAttribute('aria-pressed', String(v));
    button.setAttribute('aria-label', v ? 'Carry on' : 'Pause');
    veil.hidden = !v;
    document.body.classList.toggle('paused', v);
  };
  // ask the sim; show the change at once, and let the next state put it right if someone else pressed too
  const toggle = () => { want = !on; sentAt = performance.now(); send({ type: 'pause', on: want }); show(want); };
  button.addEventListener('click', toggle);
  // the veil swallows taps and drags, so a thumb resting on the screen doesn't fiddle with the game underneath
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'click', 'touchstart', 'touchmove', 'wheel']) veil.addEventListener(t, e => { e.stopPropagation(); if (e.cancelable && t !== 'pointermove') e.preventDefault(); }, { passive: false });
  return {
    get on() { return on; },
    toggle,
    // every frame: follow the run (another spirit paused or carried on; a new run starts unpaused)
    sync(S) {
      button.hidden = S?.phase !== 'play';
      const v = paused(S);
      if (want !== null) { if (v === want || performance.now() - sentAt > 1500) want = null; else return; }   // our press is on its way
      if (v !== on) show(v);
    },
  };
}
