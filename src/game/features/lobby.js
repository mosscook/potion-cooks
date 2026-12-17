// The practice lobby (sim/lobby.js), in the forest view: the start pad and the customise station beside the cafe
// (art/lobby.js), the pad's lamp stones lighting up for who stands on it and then for the countdown, and toasts for
// practice switches. Drawn only while the lobby is on. The screen side (logo, Learn, practice card, the big countdown,
// opening the spirit maker at the mirror, daylight) is game/lobby.js.
import { makeStartPad, makeWardrobe } from '../../art/lobby.js';
import { onPad } from '../../sim/lobby.js';
import { EVOLUTIONS } from '../../content/evolutions.js';
import { BOTS } from '../../content/bots.js';

const GOLD = '#ffcf6b', TEAL = '#7fe0d0';

export const client = {
  id: 'lobby',
  toasts: {
    lobbyHalt: (e, me, ui) => ui.toast('Everyone onto the pad', TEAL),
    lobbyGo: (e, me, ui) => ui.toast('Off we go', GOLD),
    // a practice switch (only the player who made it sees it)
    practice: (e, me, ui) => {
      const name = e.bot ? BOTS.find(b => b.id === e.bot)?.name : e.evo ? EVOLUTIONS.find(o => o.id === e.evo)?.name : null;
      if (e.stage) ui.toast(e.stage === 'larva' ? 'Practising as the larva' : 'Practising as the beetle', TEAL);
      else if (name) ui.toast(`${name} ${e.on ? 'on' : 'off'}`, e.on ? GOLD : ui.GREY);
    },
  },
  view({ scene, world, hgt }) {
    const L = world.content.balance.lobby; if (!L?.pads) return {};
    const pad = makeStartPad(L.pads.start.r), ward = makeWardrobe(L.pads.wardrobe.r);
    for (const [o, P] of [[pad, L.pads.start], [ward, L.pads.wardrobe]]) { o.g.position.set(P.x, hgt(P.x, P.z), P.z); o.g.visible = false; scene.add(o.g); }
    ward.g.rotation.y = Math.PI * 0.15;   // the mirror half turned to the cafe's hatch
    return {
      sync(S, I, dt, time) {
        const X = S.lobby, on = !!X; pad.g.visible = ward.g.visible = on; if (!on) return;
        const total = Object.values(S.players).filter(p => !p.watcher).length;
        pad.set(X.pad > 0 ? X.pad / L.count : 0, X.on?.length || 0, total, time);
        const near = Object.values(S.players).some(p => p.mode === 'exit' && p.av && onPad(world, 'wardrobe', p.av.x, p.av.z));
        ward.tick(time, near, dt);
      },
    };
  },
};
