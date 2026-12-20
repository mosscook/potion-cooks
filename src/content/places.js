// The content for one road (content/roads.js): the game's content with that road's route, and the town at its end as
// balance.town (the town the family walks round after arriving: sim/town.js). makeWorld(contentFor(key)) builds the
// world a run on that road is played in; a visit to a town is played in the world of a road that ends there.
// CONTENT itself is the first road's (contentFor(FIRST_ROAD) draws the same world).
import { CONTENT } from './index.js';
import { routeFor, FIRST_ROAD } from './roads.js';
import { TOWNS } from './towns.js';

const made = new Map();
export function contentFor(key = FIRST_ROAD) {
  if (made.has(key)) return made.get(key);
  const route = routeFor(key) || routeFor(FIRST_ROAD), end = TOWNS[route.to];
  const c = { ...CONTENT, route, balance: { ...CONTENT.balance, town: end?.shops ? end : CONTENT.balance.town } };
  made.set(key, c); return c;
}
