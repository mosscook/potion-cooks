// Travelling between towns (Moss 2026-12-20: "Add in a second route map ... Add a new town at the end and the ability
// to travel back and forth. Make the lobby into the first town"). The roads and towns are content (content/roads.js,
// content/towns.js): the Lantern Glade (the practice lobby) -- the Hollow Road -- Mushroom Hollow -- the Mistfen --
// Dewmere. Every road runs both ways; a world is built for one road (content/places.js contentFor(key)).
//
// The family's save remembers the town its cafe is parked in (save.at, sim/progress.js): a won run parks it at the
// road's end, a lost one leaves it where it set off. whereNext() says what comes next, the same for the online room
// (worker/room-core.js) and a page playing alone (game/main.js):
//
//   'open'    the game opens (the lobby page), or the family goes into town from the end card: the town the cafe is
//             parked in (the practice lobby, for the first town)
//   'start'   Play, or Again on the end card: after a loss the same road again, else the first road out of town
//   'setOff'  everyone boarded in town: the road picked at the signpost (S.travel.dest)
//   'lobbyGo' everyone stood on the lobby's start pad: the lobby's road
//
// In town the signpost by the gate points down every road out of it; anyone may pick one (the road command), and the
// cafe sets off down it once everyone is aboard.
//
//   S.travel  { dest: road key } in a town visit; null in a run
//
// Command (town only): road { to: road key }. Event: road { pid, to }.
// Pure: plain data in, plain data out, no three.js or DOM.
import { inTown, TOWN_PHASE } from './town.js';

export const BACK = ':back';   // (the same as content/roads.js)
const townsOf = content => content.balance.towns || {};
export const firstTown = content => Object.keys(townsOf(content)).find(id => townsOf(content)[id].lobby) || Object.keys(townsOf(content))[0] || null;
// the town the family's cafe is parked in (save.at, or the first town)
export const hereTown = (content, save) => (save?.at && Object.hasOwn(townsOf(content), save.at) ? save.at : firstTown(content));
export const townName = (content, id) => townsOf(content)[id]?.name || '';

// the roads out of a town, onward ones first: [{ key, to, name, back }]
export function roadsFrom(content, town) {
  const R = content.roads || [];
  return [...R.filter(r => r.from === town).map(r => ({ key: r.id, to: r.to, name: r.name, back: false })),
    ...R.filter(r => r.to === town).map(r => ({ key: r.id + BACK, to: r.from, name: r.name, back: true }))];
}
export const defaultRoad = (content, town) => roadsFrom(content, town)[0]?.key ?? content.roads?.[0]?.id ?? null;
// the road whose world a visit to `town` is played in: one that ends there (the lobby town: its own road, which starts there)
export function townRoad(content, town) {
  if (townsOf(content)[town]?.lobby) return defaultRoad(content, town);
  const R = content.roads || [], f = R.find(r => r.to === town); if (f) return f.id;
  const b = R.find(r => r.from === town); return b ? b.id + BACK : defaultRoad(content, town);
}
const isRoadFrom = (content, town, key) => roadsFrom(content, town).some(r => r.key === key);

// what comes next: { phase: 'lobby' | 'town' | 'play', key: the road whose world it is played in }
export function whereNext(content, save, how, S = null) {
  const at = hereTown(content, save);
  if (how === 'open' || how === 'town') return townsOf(content)[at]?.lobby ? { phase: 'lobby', key: defaultRoad(content, at) } : { phase: 'town', key: townRoad(content, at) };
  if (how === 'start' && S?.phase === 'lost' && S.route) return { phase: 'play', key: S.route };
  if (how === 'setOff' && S?.travel?.dest && isRoadFrom(content, at, S.travel.dest)) return { phase: 'play', key: S.travel.dest };
  if (how === 'lobbyGo' && S?.route) return { phase: 'play', key: S.route };
  return { phase: 'play', key: defaultRoad(content, at) };
}

function road(S, world, p, to, ev) {
  if (!inTown(S) || !S.travel || S.town?.off) return;
  if (to === S.travel.dest || !isRoadFrom(world.content, world.route.to, to)) return;
  S.travel.dest = to; ev.push({ type: 'road', pid: p.id, to });
}

export const feature = {
  id: 'travel', version: 1, order: 98,
  init: (world, S) => inTown(S) ? { dest: defaultRoad(world.content, world.route.to) } : null,
  commands: {
    road: { doc: "to: a road key (content/roads.js): the road the cafe sets off down once everyone is aboard (town only; one of the roads out of this town, sim/travel.js roadsFrom)", phases: [TOWN_PHASE],
      run: (S, world, p, c, ev) => road(S, world, p, String(c.to), ev) },
  },
};
