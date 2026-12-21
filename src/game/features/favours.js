// Favours (sim/favours.js; content/favours.js) in the client: a delighted patron's favour shows on every screen, a
// short toast in the colour of the seat it helps (the regular's name when it is one), a burst in that colour round the
// patron and another where the favour landed (the plant it fetched, the trap it swept, the nest it showed), and a
// knight's roll at a feral. Client only.
const KIND = { spirit: 'Spirit', drifter: 'Drifter', hopper: 'Hopper', inchling: 'Inchling', pillbug: 'Pillbug knight', strider: 'Strider', duskwing: 'Duskwing' };
const SAID = {
  stay: () => 'stays a while',
  fog: () => 'lit the fog',
  fetch: (e, ui) => `fetched ${ui.ING[e.ing]?.name || 'a plant'}`,
  sweep: () => 'swept a trap',
  guard: () => 'keeps watch',
  pods: () => 'showed the next nest',
  dust: e => e.pebbles ? `left ${e.pebbles} pebbles` : 'left Starmoth dust',
};
const seatOfFavour = (ui, id) => ui.BAL.favours?.seats[ui.BAL.favours.list[id]?.seat];

export const client = {
  id: 'favours',
  toasts: {
    favour(e, me, ui) {
      const who = e.reg >= 0 ? ui.BAL.regulars?.cast[e.reg]?.name : KIND[e.kind];
      ui.toast(`${who || 'A patron'} ${SAID[e.id]?.(e, ui) || 'did you a favour'}`, seatOfFavour(ui, e.id)?.css || '#ffc070');
    },
  },
  view({ world, hgt, pop }) {
    const F = world.content.balance.favours; if (!F) return { sync() {}, onEvent: () => false };
    const colorOf = id => F.seats[F.list[id]?.seat]?.color ?? 0xffc070;
    function onEvent(e) {
      if (e.type === 'favour') {
        const c = colorOf(e.id);
        pop(c, e.x, hgt(e.x, e.z) + 1.1, e.z, 1.5);
        if (e.at) pop(c, e.at[0], hgt(e.at[0], e.at[1]) + 0.5, e.at[1], e.id === 'fog' || e.id === 'pods' ? 2.4 : 1.3);
        return true;
      }
      if (e.type === 'favourGuard') { pop(F.seats.launch.color, e.x, hgt(e.x, e.z) + 0.6, e.z, 1.3); return true; }
      return false;
    }
    return { sync() {}, onEvent };
  },
};
