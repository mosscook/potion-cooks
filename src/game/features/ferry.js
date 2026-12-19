// The buddy ferry (sim/ferry.js), in the client: the Waiter's buddy flying its pickings home with a little basket
// (art/waiter.js setFerry), drawn between ticks, and its toasts.
const ING_COLOR = (world, g) => world.content.ingredients?.[g]?.color ?? 0xffffff;

export const client = {
  id: 'ferry',
  // the dev panel (game/dev.js): the buddy ferry without the town upgrades, kept on this device (sim/ferry.js devFerry)
  dev: [{ id: 'ferry', group: 'Spirits', label: 'Buddy ferry', icon: 'buddy', color: '#9fb4ff', kind: 'cycle', keep: true, options: ['Off', 'Basket', 'All'],
    get: S => S.ferry?.dev | 0, set: (lv, c) => c.send({ type: 'devFerry', lv }) }],
  toasts: {
    ferried: (e, me, ui) => ui.toast(`Buddy: pantry +${e.n}`, '#e9f3f1'),
    ferryFull: (e, me, ui) => ui.toast('Pantry full', ui.GREY),
    devFerry: (e, me, ui) => ui.toast(`Dev: buddy ferry ${['off', 'on', 'all upgrades'][e.lv] || e.lv}`, e.lv ? '#9fb4ff' : ui.GREY),
  },
  // each buddy on a trip, keyed by its player
  positions(S, put) { for (const [pid, f] of Object.entries(S.ferry?.by || {})) put('y', { id: pid, x: f.x, y: f.y, z: f.z }); },
  view({ world, avatarArt }) {
    return {
      sync(S, I) {
        for (const p of Object.values(S.players)) {
          const art = avatarArt(p.id); if (!art?.setFerry) continue;
          const f = S.ferry?.by?.[p.id];
          if (!f) { art.setFerry(null); continue; }
          const q = I.pos('y', { id: p.id, x: f.x, y: f.y, z: f.z });
          art.setFerry({ x: q.x, y: q.y, z: q.z, colors: f.carry.map(g => ING_COLOR(world, g)) });
        }
      },
    };
  },
};
