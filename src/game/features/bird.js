// The Bird (sim/bird.js, sim/claw.js) in the client: what the others see of its twirl, its claw and its perch, and the
// toasts. The model is art/bird.js, the flying and the camera game/bird-out.js, the buttons game/bird-ui.js.
import { isBird } from '../../sim/index.js';

const TINT = 0xeaf6ff;
export const client = {
  id: 'bird',
  toasts: {
    lifted: (e, me, ui) => { if (e.who === me?.id) ui.toast('Up you go', '#eaf6ff'); },
  },
  view({ pop, avatarView, inkOf }) {
    const spun = new Set();
    function sync(S) {
      for (const p of Object.values(S.players)) {   // a puff of its own colour as a twirl starts
        const on = isBird(p) && !!p.av.twirl; if (on && !spun.has(p.id)) { const v = avatarView(p.id); if (v) pop(inkOf(p.look), v.x, v.y + 0.5, v.z, 2.2, 0.7); }
        if (on) spun.add(p.id); else spun.delete(p.id);
      }
    }
    function onEvent(e) {
      if (e.type === 'setDown') { const v = avatarView(e.who); if (v) pop(TINT, v.x, v.y + 0.2, v.z, 1.4, 0.6); return true; }
      return ['clawOut', 'clawNo', 'lifted', 'perched'].includes(e.type);
    }
    return { sync, onEvent };
  },
};
