// Metamorphosis (Moss, 2026-12-16: the larva turns into the beetle "at any resting hollow"). Once the cafe has enough
// evolutions for its stage to change (content/metamorph.js), resting in a hollow (sim/rest.js) wraps it in a cocoon.
// It must stay bedded down there a while; then it comes out as the next stage (the larva as the Cozy beetle, with the
// launcher and the bot dock), kept for good in the family's save. Waking it before then starts the wait over.
//
//   S.metamorph   { t: seconds in the cocoon (0: not in one), told: the family has heard it is ready this run }
//
// Events: metaReady { to } (it may change now: find a hollow), metaStart { to }, metaStopped (woken too soon),
//         metamorphosed { stage } (S.prog.stage is the new stage; the save keeps it: sim/progress.js saveMoment).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { applyStats } from './growth.js';

const M = world => world.content.balance.metamorph;
// the stage this cafe may become now (it has the evolutions), or null
export function metaNext(S, world) {
  const P = M(world), to = P?.stages?.[S.prog?.stage];
  return to && world.content.stages?.[to] && S.prog.evo.length >= P.evolutions ? to : null;
}
export const inCocoon = S => (S.metamorph?.t || 0) > 0;

export function stepMetamorph(S, world, dt, ev, api) {
  const m = S.metamorph; if (!m || !S.prog) return;
  const to = metaNext(S, world);
  if (!to || !api.isLive(S)) { if (m.t > 0) { m.t = 0; ev.push({ type: 'metaStopped' }); } return; }
  if (!m.told) { m.told = true; ev.push({ type: 'metaReady', to }); }
  const r = S.rest, hidden = r?.on && r.hollow >= 0 && r.t >= (world.content.balance.rest?.settle ?? 0);
  if (!hidden) { if (m.t > 0) { m.t = 0; ev.push({ type: 'metaStopped' }); } return; }
  if (S.grow?.molt) return;                                     // shedding a skin first: the cocoon waits
  if (m.t === 0) ev.push({ type: 'metaStart', to });
  m.t += dt;
  if (m.t >= M(world).time) {
    m.t = 0; m.told = false; S.prog.stage = to; applyStats(S, world);
    ev.push({ type: 'metamorphosed', stage: to });
  }
}

export const feature = {
  id: 'metamorph', version: 1, order: 19,   // after rest (18): it reads this tick's rest
  init: () => ({ t: 0, told: false }),
  step: stepMetamorph,
};
