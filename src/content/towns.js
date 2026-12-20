// Every town on the roads (content/roads.js), by id. Moss 2026-12-20: "Make the lobby into the first town": the
// Lantern Glade, where the practice lobby is (sim/lobby.js), is the first town; Mushroom Hollow (content/town.js) and
// Dewmere (content/dewmere.js) are towns you walk round between runs (sim/town.js), with shops and townsfolk.
//
//   lobby    the town is the practice lobby (no shops; going there opens the lobby)
//   (others) a town as content/town.js describes it
//
// The sim reads this as balance.towns (merged into BALANCE through content/features.js); balance.town is the town at
// the end of the road a world was built for (content/places.js contentFor). Every town's shop items count wherever
// the family goes (sim/town.js upgradeFx), so an item id is unique across all of them.
import { TOWN } from './town.js';
import { DEWMERE } from './dewmere.js';

export const TOWNS = {
  glade: { id: 'glade', name: 'Lantern Glade', lobby: true },
  hollow: TOWN,
  dewmere: DEWMERE,
};
// where a new family's cafe is parked
export const FIRST_TOWN = 'glade';
