// The roads between the towns (Moss 2026-12-20: "Add in a second route map ... Add a new town at the end and the ability
// to travel back and forth. Make the lobby into the first town"). Each road is a route (content/route.js explains the
// fields) from one town to the next, and runs both ways:
//
//   Lantern Glade (the practice lobby) --the Hollow Road--> Mushroom Hollow --the Mistfen--> Dewmere
//
// A road's key is its id for the way it was drawn ('mistfen') and id + BACK for the way back ('mistfen:back'). The way
// back is the same valley turned round (flipRoute): every rock, stump, thicket, creek and fern bed where it was, seen
// from the other end, the towns swapped, and a fresh glade by the gate the run sets off from. A world is built for
// one road (content/places.js contentFor(key), sim/world.js makeWorld), so a page or a room holds one road at a time.
//
// Pure data and pure functions (no three.js or DOM).
import { ROUTE } from './route.js';
import { FEN } from './route-fen.js';

export const BACK = ':back';
// every road, the way it was drawn: { id, name, from, to } (the route itself: ROUTES[id])
export const ROUTES = { [ROUTE.id]: ROUTE, [FEN.id]: FEN };
export const ROADS = Object.values(ROUTES).map(r => ({ id: r.id, name: r.name, from: r.from, to: r.to }));
export const FIRST_ROAD = ROUTE.id;   // the lobby's start pad sets off on it

// the route for a road key (null for an unknown key); the way back is made once and kept
const made = new Map();
export function routeFor(key) {
  if (typeof key !== 'string') return null;
  if (made.has(key)) return made.get(key);
  const back = key.endsWith(BACK), base = ROUTES[back ? key.slice(0, -BACK.length) : key];
  const r = !base ? null : back ? flipRoute(base) : { ...base, key };
  if (r) made.set(key, r);
  return r;
}
export const isRoad = key => !!routeFor(key);

// The way back along a road: the valley turned half round (x -> -x, z -> A - z, where A puts the old town's gate at the
// new start), so what was on your left going out is on your right coming home. The towns swap ends: the town you
// arrive at is the one the road set off from (its houses and townsfolk where they always were), and a glade waits by
// the gate you leave from (the old one, at the far end, is the town now). The ground turns with it (sim/terrain.js
// reads terrain.flip). The rocks scattered at random are drawn again for the new ends, so they differ; the fixed ones
// (and everything else placed by hand) stay put.
export function flipRoute(R) {
  const A = R.town.z + R.start.z, X = x => (x ? -x : 0), Z = z => +(A - z).toFixed(3);
  const pt = ([x, z, ...rest]) => [X(x), Z(z), ...rest];
  const at = o => ({ ...o, x: X(o.x), z: Z(o.z) });
  const town = R.home || { name: '', houses: [], spirits: [] };
  return {
    ...R, key: R.id + BACK, back: true, from: R.to, to: R.from,
    home: { name: R.town.name, houses: R.town.houses.map(pt), spirits: R.town.spirits.map(pt) },
    town: { name: town.name, z: Z(R.start.z), houses: (town.houses || []).map(pt), spirits: (town.spirits || []).map(pt) },
    start: { ...R.start },
    bounds: { x: R.bounds.x, z: [R.bounds.z[0], Math.max(R.bounds.z[1], A - R.bounds.z[0])] },
    length: Math.max(R.length, A - R.bounds.z[0] + 15),
    glade: R.glade && { ...R.glade },
    path: [...R.path].reverse().map(pt),
    creek: { ...R.creek, z: Z(R.creek.z) },
    log: at(R.log), sand: at(R.sand),
    terrain: { ...R.terrain, flip: A },
    rocks: {
      ...R.rocks, fixed: R.rocks.fixed.map(pt),
      ...(R.rocks.spread && { spread: { x: R.rocks.spread.x, z: [Z(R.rocks.spread.z[1]), Z(R.rocks.spread.z[0])] } }),
      ...(R.rocks.more && { more: { ...R.rocks.more, fixed: (R.rocks.more.fixed || []).map(pt) } }),
    },
    perches: (R.perches || []).map(at), brambles: (R.brambles || []).map(at), ferns: (R.ferns || []).map(at),
    ...(R.reeds && { reeds: R.reeds.map(pt) }), ...(R.lilies && { lilies: R.lilies.map(pt) }), ...(R.puddles && { puddles: R.puddles.map(pt) }),
  };
}
