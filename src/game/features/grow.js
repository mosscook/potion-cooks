// The cafe's Growth, molts, evolutions and life stage (sim/growth.js), in the client: its toasts. (The Growth pill, the evolution
// card and the pebbles on the title and end cards are in ui.js.)
import { EVOLUTIONS, BRANCH_CSS } from '../../content/evolutions.js';

const EVO = id => EVOLUTIONS.find(e => e.id === id);
const GREEN = '#b6f08c';
const tint = id => BRANCH_CSS[EVO(id)?.branch] || GREEN;

export const client = {
  id: 'grow',
  toasts: {
    growthReady: (e, me, ui) => ui.toast('Ready to molt', GREEN),
    evoPicked: (e, me, ui) => ui.toast(`Next molt: ${EVO(e.id)?.name || ''}`, tint(e.id)),
    moltStart: (e, me, ui) => ui.toast('Molting…', '#fff1cc'),
    molted: (e, me, ui) => ui.toast(`${EVO(e.id)?.name || ''}!`, tint(e.id)),
    found: (e, me, ui) => ui.toast(`High place +${ui.BAL.growth.find}`, GREEN),
    locked: (e, me, ui) => ui.toast('Not yet', ui.GREY),   // a station the larva doesn't have (launch, automate)
  },
};
