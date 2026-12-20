// Travelling between towns (sim/travel.js), in the client: a toast when someone picks a road at the town's signpost,
// and the ?dev panel's jumps: park the cafe in any town and go there, or start a run on any road either way (a tester
// can't wait for a whole run to reach Dewmere). The signpost and its card are in game/town-ui.js; reloading into
// another road's world in game/travel.js and main.js.
import { ROADS, BACK } from '../../content/roads.js';
import { TOWNS } from '../../content/towns.js';

const TEAL = '#7fe0d0', GOLD = '#ffcf6b';
const townOf = id => TOWNS[id]?.name || id;
export const roadLabel = key => { const back = key.endsWith(BACK), r = ROADS.find(o => o.id === (back ? key.slice(0, -BACK.length) : key)); return r ? `${townOf(back ? r.to : r.from)} to ${townOf(back ? r.from : r.to)}` : key; };

export const client = {
  id: 'travel',
  toasts: {
    road: (e, me, ui) => { const back = e.to.endsWith(BACK), r = ROADS.find(o => o.id === (back ? e.to.slice(0, -BACK.length) : e.to)); if (r) ui.toast(`To ${townOf(back ? r.from : r.to)}`, GOLD); },
  },
  dev: [
    ...Object.values(TOWNS).map(t => ({ id: `goto-${t.id}`, group: 'Travel', label: `Go to ${t.name}`, icon: t.lobby ? 'practice' : 'mushroom', color: GOLD, kind: 'action',
      run: c => c.page.goto?.({ place: t.id }) })),
    ...ROADS.flatMap(r => [r.id, r.id + BACK]).map(key => ({ id: `road-${key.replace(':', '-')}`, group: 'Travel', label: roadLabel(key), icon: 'map', color: TEAL, kind: 'action',
      run: c => c.page.goto?.({ road: key }) })),
  ],
};
