// Pets (sim/pets.js, game/pets.js) out in the forest: a player's pet goes out through the hatch after their Waiter or
// their Beast and tags along on the ground (or in the air, for the flyers), and pops up beside them if left far
// behind. It hides while the Beast is camouflaged. While its player flies the Bird or a kite it waits aboard
// (deck-view.js).
import { makePetPack, petGoesOut } from '../pets.js';

// how big a spirit is out here, in metres (the Waiter stands about 0.7 tall): pets are drawn to it
export const OUT_SPIRIT = 0.42;

export const client = {
  id: 'pets',
  view({ scene, world, hgt, avatarView }) {
    const pets = makePetPack(scene, { scale: OUT_SPIRIT, ground: hgt, follow: world.content.balance.pets?.follow, trail: { behind: 0.1, side: 1.3 } }), list = [];
    return {
      sync(S, I, dt, time, cam) {
        list.length = 0;
        for (const p of Object.values(S.players)) {
          if (!p.pet || !petGoesOut(p)) continue;
          const w = avatarView(p.id); if (!w) continue;
          list.push({ key: p.id, pet: p.pet, x: w.x, z: w.z, h: w.heading, show: !(w.camo > 0), ...(p.av.kind === 'beast' && { side: 2.8, behind: -0.4 }) });   // (clear of the Beast's flanks, by its shoulder)
        }
        pets.sync(list, dt, time, cam);
      },
      pets,
    };
  },
};
