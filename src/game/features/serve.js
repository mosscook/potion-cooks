// Serving at the Counter (sim/orders.js, sim/regulars.js, sim/linger.js), in the client: its toasts, and in the forest
// the streak's lanterns: one more warm lantern lights under the cafe's string of bulbs for each drink in a row.
// The Counter's own screen (order bubbles, bottle dragging, the ticket strip, the bell) is game/counter-ui.js.
import { halo } from '../../art/assets.js';

const GOLD = '#ffd36b';
const WHAT = { hollow: () => 'A hollow', cache: () => 'An energy cache', brambles: () => 'Brambles', plant: (e, ui) => ui.ING[e.ing]?.name || 'Something' };
const SIDE = { ahead: 'ahead', left: 'ahead on the left', right: 'ahead on the right' };
const who = (e, ui) => ui.BAL.regulars?.cast[e.reg]?.name || 'A regular';

export const client = {
  id: 'serve',
  toasts: {
    ordered(e, me, ui) {
      if (e.reg >= 0 && e.usual) ui.toast(`${who(e, ui)}: the usual`, ui.DRINKS[e.list[0]].css);
      else if (e.top >= 0) ui.toast(`${ui.ING[e.top].name} on top`, ui.ING[e.top].css);
    },
    railFull: (e, me, ui) => ui.toast('Rail full', ui.GREY),
    topped: (e, me, ui) => ui.toast(`Topped with ${ui.ING[e.ing].name}`, ui.ING[e.ing].css),
    caught: (e, me, ui) => ui.toast('Nice catch!', GOLD),
    streak: (e, me, ui) => ui.toast(`${e.n} in a row!`, GOLD),
    streakLost: (e, me, ui) => ui.toast('Streak over', ui.GREY),
    regular: (e, me, ui) => ui.toast(e.back ? `${who(e, ui)} is back` : `${who(e, ui)} is coming`, '#ffc070'),
    rumour: (e, me, ui) => ui.toast(`${who(e, ui)}: ${WHAT[e.what]?.(e, ui) || 'Something'} ${SIDE[e.side] || 'ahead'}`, e.what === 'plant' ? ui.ING[e.ing]?.css : '#e9f3f1'),
    gift: (e, me, ui) => ui.toast(e.ing >= 0 ? `${who(e, ui)} left ${ui.ING[e.ing].name}` : `${who(e, ui)} left ${e.pebbles} pebbles`, e.ing >= 0 ? ui.ING[e.ing].css : '#d9c9a8'),
  },
  view({ scene, hgt }) {
    // the streak's lanterns hang along the string of bulbs over the cafe spot (world-view.js placeCafeDressing)
    const N = 8, lamps = Array.from({ length: N }, (_, k) => { const h = halo(k % 2 ? 0xffd36b : 0xffa040, 1.6, 0); h.visible = false; scene.add(h); return h; });
    let lit = 0;
    return {
      sync(S, I, dt, time) {
        const st = S.orders?.streak, want = S.cafe.open && st ? Math.min(N, st.n) : 0;
        lit += (want - lit) * (1 - Math.exp(-dt * 6));
        if (lit < 0.02 && !want) { for (const h of lamps) h.visible = false; return; }
        const B = I.beetle, c = Math.cos(B.h), s = Math.sin(B.h), at = (along, out) => [B.x - c * out + s * along, B.z + s * out + c * along];
        lamps.forEach((h, k) => {
          const u = (k + 1) / (N + 1), [x0, z0] = at(3.2, 6.5), [x1, z1] = at(-3.2, 6.5);
          const k01 = Math.max(0, Math.min(1, lit - k));
          h.visible = k01 > 0.01;
          if (!h.visible) return;
          const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
          h.position.set(x, hgt(x, z) + 2 - Math.sin(u * Math.PI) * 0.6 - 0.4, z);
          h.material.opacity = k01 * (0.55 + 0.2 * Math.sin(time * 4 + k));
        });
      },
    };
  },
};
