// The first corridor: from the start clearing to Mushroom Hollow. World units, +z is north (the way to town).
export const ROUTE = {
  id: 'hollow-run',
  town: { name: 'Mushroom Hollow', z: 402, houses: [[-14, 414], [-22, 426], [15, 418], [23, 432], [-9, 438], [8, 440]],
    spirits: [[-10, 418], [-4, 424], [5, 416], [12, 428], [-16, 432], [2, 436]] },
  halfWidth: 31, length: 445,
  start: { x: 0, z: 8, h: 0 },
  // where avatars may go at all, whatever their leash (sim.js keepInBounds): |x| up to `x` (just past the rock wall at
  // the valley's sides, before its banks climb steeply) and z between z[0] (a little behind the glade) and z[1] (the
  // end of the drawn ground)
  bounds: { x: 34, z: [-20, 445] },
  // the Lantern Glade (sim/glade.js): a safe ring of lantern mushrooms round the start, its gate on the far (north) side
  glade: { x: 0, z: 7, r: 11 },
  // Navigator's safe path
  path: [[0, 8], [0, 40], [-6, 70], [-6, 100], [4, 130], [-12, 142], [-12, 168], [0, 190], [14, 215], [10, 240], [-14, 262], [-14, 290], [0, 320], [6, 350], [0, 380], [0, 412]],
  creek: { z: 155, half: 5, fade: 4, depth: 2.2, waterY: -1.1 },
  log: { x: -12, z: 155, halfW: 1.9, halfL: 11, y: 0.55 },
  sand: { x: 8, z: 268, rx: 16, rz: 12 },
  worldSeed: 11,
  rocks: { fixed: [[6, 72, 4], [-16, 84, 5], [14, 96, 4.5], [8, 116, 5], [-20, 120, 5], [-6, 200, 5], [-8, 212, 4.5], [24, 250, 5], [6, 296, 4], [-10, 340, 5], [16, 336, 5], [-22, 232, 4]],
    random: 48 },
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
  ],
  // bramble mazes (sim/brambles.js): dark thickets at the outer edges, x, z = centre, cols x rows cells of `cell` units,
  // `shadows` shadow spirits sleep under each. The side facing the path has two doors. Moss, 2026-12-16.
  brambles: [
    { x: 22, z: 64, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: -22, z: 102, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: 22, z: 308, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
    { x: -22, z: 372, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
  ],
  patrons: { count: 30, firstZ: 34, every: 11.8, jitterZ: 6, spreadX: 44 },
};
