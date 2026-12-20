// The first corridor: from the start clearing to Mushroom Hollow. World units, +z is north (the way to town).
// Moss 2026-12-19 ("expand+extend the map a bit"): the valley floor is 4 wider on each side (floor 24 -> 28) and the
// Fernwood, a new 90-long stretch of fern beds, a bramble and a Beast-only climb, runs before the town (town 402 -> 492).
export const ROUTE = {
  id: 'hollow-run', name: 'the Hollow Road',
  // the towns at each end (content/towns.js): the run sets off from `from` and is won on reaching `to` (Moss
  // 2026-12-20: "a second route ... a new town at the end and the ability to travel back and forth. Make the lobby
  // into the first town"). content/roads.js runs every road both ways.
  from: 'glade', to: 'hollow',
  // the town the run sets off from, drawn round the start (game/world-view.js): mushroom houses behind the glade and a
  // few townsfolk (decor spirits), so the practice lobby is the first town
  home: { name: 'Lantern Glade', houses: [[-17, -5], [16, -7], [-25, 8], [25, 11], [-8, -14], [9, -15]], spirits: [[-12, -9], [12, -10], [1, -14]] },
  town: { name: 'Mushroom Hollow', z: 492, houses: [[-14, 504], [-22, 516], [15, 508], [23, 522], [-9, 528], [8, 530]],
    spirits: [[-10, 508], [-4, 514], [5, 506], [12, 518], [-16, 522], [2, 526]] },
  // floor: the valley's flat floor runs out to |x| = floor, then its banks climb (sim/terrain.js); halfWidth: how far
  // the beetle, the map and the crowds reach across
  floor: 28, halfWidth: 35, length: 535,
  start: { x: 0, z: 8, h: 0 },
  // where avatars may go at all, whatever their leash (sim.js keepInBounds): |x| up to `x` (just past the rock wall at
  // the valley's sides, before its banks climb steeply) and z between z[0] (a little behind the glade) and z[1] (the
  // end of the drawn ground)
  bounds: { x: 38, z: [-20, 535] },
  // the Lantern Glade (sim/glade.js): a safe ring of lantern mushrooms round the start, its gate on the far (north) side
  glade: { x: 0, z: 7, r: 11 },
  // Navigator's safe path
  path: [[0, 8], [0, 40], [-6, 70], [-6, 100], [4, 130], [-12, 142], [-12, 168], [0, 190], [14, 215], [10, 240], [-14, 262], [-14, 290], [0, 320], [6, 350], [0, 380],
    [8, 404], [12, 428], [2, 450], [-8, 470], [0, 492], [0, 502]],
  creek: { z: 155, half: 5, fade: 4, depth: 2.2, waterY: -1.1 },
  log: { x: -12, z: 155, halfW: 1.9, halfL: 11, y: 0.55 },
  sand: { x: 8, z: 268, rx: 16, rz: 12 },
  worldSeed: 11,
  // rocks (sim/world.js): fixed [x, z, r], then `random` more scattered over `spread` (|x| < x, z in z), the first
  // valley as it was before it was widened; then `more`: its own fixed ones and `random` more over the widened sides
  // and the Fernwood (Moss 2026-12-19), drawn after the first valley's so that stays exactly as it was
  rocks: { fixed: [[6, 72, 4], [-16, 84, 5], [14, 96, 4.5], [8, 116, 5], [-20, 120, 5], [-6, 200, 5], [-8, 212, 4.5], [24, 250, 5], [6, 296, 4], [-10, 340, 5], [16, 336, 5], [-22, 232, 4]],
    random: 48, spread: { x: 27, z: [30, 392] },
    more: { fixed: [[-9, 412, 4.5], [24, 398, 4], [-4, 438, 4], [-22, 486, 4.5], [17, 480, 4]], random: 14 } },
  // high places (sim/perches.js): stumps and crags with flat tops. x, z, r = round footprint; h = top above the ground
  // at the centre. Each Beast-only top rises at least 2.6 over everything around it (the Waiter's double jump tops out
  // at 2.25; the Beast's scramble reaches 3.0 from a stand, 3.8 from a running leap). Moss, 2026-12-16.
  perches: [
    { x: 20.5, z: 42, r: 2.2, h: 2.85, kind: 'stump' },            // the old stump: one scramble from a stand
    { x: 14.5, z: 177, r: 1.5, h: 1.27, kind: 'crag' },            // crag steps past the creek: anyone onto the first...
    { x: 16.61, z: 179.27, r: 1.9, h: 3.7, kind: 'crag' },         // ...the Beast up the next two
    { x: 18.79, z: 181.61, r: 1.6, h: 6.38, kind: 'crag' },
    { x: -13.5, z: 245, r: 1, h: 1.12, kind: 'stump' },            // a stair of stumps anyone can climb...
    { x: -15.01, z: 245.97, r: 1.1, h: 2.09, kind: 'stump' },
    { x: -16.7, z: 247.05, r: 1.2, h: 3.09, kind: 'stump' },
    { x: -18.8, z: 248.4, r: 1.6, h: 5.83, kind: 'crag' },         // ...to a crag only the Beast can scramble up
    { x: 14.5, z: 280.5, r: 2.6, h: 3.32, kind: 'crag' },          // the bluff by the sand: needs a running leap
    { x: -16, z: 452.2, r: 1.1, h: 1.15, kind: 'stump' },          // the Fernwood: a stump anyone can hop onto...
    { x: -17.5, z: 453.5, r: 1.3, h: 2.1, kind: 'stump' },         // ...a second one up...
    { x: -19.9, z: 455.2, r: 1.7, h: 4.8, kind: 'crag' },          // ...to a mossy crag only the Beast can scramble up
    { x: 21, z: 466, r: 2.4, h: 3.3, kind: 'crag' },               // and a fern-topped bluff: needs a running leap
  ],
  // bramble mazes (sim/brambles.js): dark thickets at the outer edges, x, z = centre, cols x rows cells of `cell` units,
  // `shadows` shadow spirits sleep under each. The side facing the path has two doors. Moss, 2026-12-16.
  brambles: [
    { x: 22, z: 64, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: -22, z: 102, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: 22, z: 308, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
    { x: -22, z: 372, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
    { x: 25, z: 432, cols: 5, rows: 7, cell: 2.4, shadows: 3 },     // the Fernwood's thicket
  ],
  // fern beds (habitat 'fern', content/ingredients.js): patches of tall ferns, x, z = centre, r = radius. Most are in
  // the Fernwood; a few grow by the creek and in the shade further back. Moss, 2026-12-19.
  ferns: [
    { x: 18, z: 136, r: 5 }, { x: -20, z: 176, r: 4.5 }, { x: -23, z: 318, r: 4.5 },
    { x: -18, z: 396, r: 6 }, { x: 22, z: 410, r: 5 }, { x: -22, z: 430, r: 5.5 }, { x: 13, z: 452, r: 5 },
    { x: -14, z: 474, r: 5.5 }, { x: -25, z: 466, r: 4.5 },
  ],
  patrons: { count: 30, firstZ: 34, every: 14.4, jitterZ: 7, spreadX: 50 },   // (30 kept for the state's size: a longer route spreads them out)
};
