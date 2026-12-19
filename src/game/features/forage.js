// Foraging (sim/forage.js), in the client: the ingredient plants along the route, a flash where one is picked, and
// the toasts for harvesting and unloading. (The Harvest button and the pack and pantry readouts are in ui.js.)
import { addPlantBody, makeFruit } from '../../art/plants.js';
import { makeBatch } from '../../art/batch.js';
import { ripe, grown, beamOn, yardOff } from '../../sim/index.js';

export const client = {
  id: 'forage',
  toasts: {
    harvested: (e, me, ui) => ui.toast(`+1 ${ui.ING[e.ing].name}`, ui.ING[e.ing].css),
    notRipe: (e, me, ui) => ui.toast(`${ui.ING[e.ing].name}: not ripe`, ui.GREY),
    packFull: (e, me, ui) => ui.toast('Pack full', ui.GREY),
    unloaded: (e, me, ui) => ui.toast(`Pantry +${e.n}`, '#e9f3f1'),
    pantryFull: (e, me, ui) => ui.toast('Pantry full', ui.GREY),
  },
  view({ scene, world, near: NEAR, pop, farCull }) {
    // stems and blades never change: one batch for each 80 of the route (so the ones out of view are skipped). The
    // fruit ripens, is picked and grows back: one small object per plant, drawn only near the beetle.
    const ING = world.content.ingredients || [], fruits = []; let yard = null;
    {
      // the practice yard's plants (sim/yard.js) in a batch of their own, drawn only in the lobby
      const PBs = new Map(), YB = makeBatch(), at = z => { const k = Math.floor(z / 80); if (!PBs.has(k)) PBs.set(k, makeBatch()); return PBs.get(k); };
      world.plants.forEach(p => addPlantBody(p.yard ? YB : at(p.z), ING[p.g].id, { p: [p.x, p.y, p.z], r: [0, p.rot, 0] }));
      for (const [k, PB] of PBs) { const bodies = PB.build(); bodies.name = 'plantBodies'; scene.add(bodies); farCull?.(bodies, k * 80 - 2, (k + 1) * 80 + 2); }
      if (world.plants.some(p => p.yard)) { yard = YB.build(); yard.name = 'yardPlants'; yard.visible = false; scene.add(yard); }
      for (const p of world.plants) { const f = makeFruit(ING[p.g].id, ING[p.g].color); f.root.position.set(p.x, p.y, p.z); f.root.rotation.y = p.rot; f.root.visible = false; scene.add(f.root); fruits.push(f); }
    }
    return {
      sync(S, I, dt, time) {
        const B = I.beetle, left = S.forage?.plants;
        if (yard) yard.visible = !!S.lobby;
        world.plants.forEach((p, k) => {
          const f = fruits[k], near = Math.abs(p.z - B.z) < NEAR && Math.abs(p.x - B.x) < NEAR && !yardOff(S, p);
          f.root.visible = near; if (!near) return;
          const g = ING[p.g], t = left ? left[k] : 0;
          f.set({ grown: grown(S, k), ripe: ripe(S, world, k), growth: g.regrow ? 1 - t / g.regrow : 1, beam: g.moonlit && beamOn(S, world, k) }, time);
        });
      },
      // a little flash where a plant was picked
      onEvent(e) { if (e.type !== 'harvested') return false; const g = ING[e.ing]; if (g) pop(g.color, e.x, e.y + 0.4, e.z); return true; },
    };
  },
};
