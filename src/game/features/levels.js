// Spirit levels (sim/levels.js), in the client: the toast when the team levels up. (The Level pill and the level card,
// where each player spends their own points, are game/levels-ui.js.)
import { LEVEL_CSS } from '../levels-ui.js';

export const client = {
  id: 'levels',
  // the dev panel (game/dev.js): the team's next level now (sim/levels.js devLevel)
  dev: [{ id: 'level', group: 'Spirits', label: 'Level up', icon: 'spirit', color: '#9fb4ff', kind: 'action', run: c => c.send({ type: 'devLevel' }) }],
  toasts: {
    levelUp: (e, me, ui) => ui.toast(`Level ${e.lvl}`, LEVEL_CSS),
  },
};
