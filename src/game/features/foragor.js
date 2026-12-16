// The Foragor (sim/foragor.js), in the client: the little stone golem walking out to pick scouted plants, its
// basket glowing with what it carries, and its toasts.
import { makeForagor } from '../../art/foragor.js';

const ING_CSS = (world, g) => world.content.ingredients?.[g]?.css || '#8be36b';

export const client = {
  id: 'foragor',
  toasts: {
    forageIn: (e, me, ui) => ui.toast(`Foragor: ${ui.ING[e.ing]?.name || ''}`, ui.ING[e.ing]?.css || '#8be36b'),
    foragePantryFull: (e, me, ui) => ui.toast('Pantry full', ui.GREY),
  },
  positions(S, put) { if (S.foragor && S.foragor.st !== 'in') put('f', S.foragor); },
  view({ scene, world }) {
    const f = makeForagor(0.5); f.g.visible = false; scene.add(f.g);
    let lastX = 0, lastZ = 0;
    return {
      sync(S, I, dt, time) {
        const fo = S.foragor; f.g.visible = !!fo && fo.st !== 'in';
        if (!f.g.visible) return;
        const q = I.pos('f', fo), sp = dt > 0 ? Math.hypot(q.x - lastX, q.z - lastZ) / dt : 0; lastX = q.x; lastZ = q.z;
        f.g.position.set(q.x, q.y, q.z); f.g.rotation.y = fo.h;
        f.set({ walking: Math.min(1, sp / 3), picking: fo.st === 'pick', carry: fo.carry >= 0 ? ING_CSS(world, fo.carry) : null }, time, dt);
      },
    };
  },
};
