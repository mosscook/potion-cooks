// The second road: the Mistfen, from Mushroom Hollow to Dewmere (Moss 2026-12-20: "a second route map with different
// layout, some reused assets but also new palettes, weather/ambient effects and some other simple new elements").
// The same kind of data as the first road (content/route.js, where every field is explained); what is new here:
//
//   terrain   the ground's shape (sim/terrain.js): amp scales the rolling hills (the fen is low and flat), shift moves
//             the hills along so it isn't the first valley's ground again
//   palette   its colours (game/world-view.js, art/paper.js setPalette): the night haze, the shadow tone, the moss,
//             the mud (where the first road has sand), the wet band by the water, the water, and the grass blades
//   weather   drizzle (streaks falling round the camera), mist (low drifting sheets), both drawn by game/weather.js
//   ambience  the forest's sound beds here (content/ambience.js forest): more water and patter, fewer crickets
//   reeds     [x, z, r]: beds of reeds and cattails (decor)
//   lilies    [x, z]: lily pads on the water (decor)
//   puddles   [x, z, r]: shallow puddles on the way: avatars on foot slow down in them and splash (sim/puddles.js)
//   wisps     will-o'-wisps drifting low over the fen: catch one on foot for Glow (sim/wisps.js, content/wisps.js)
export const FEN = {
  id: 'mistfen', name: 'the Mistfen',
  from: 'hollow', to: 'dewmere',
  home: { name: 'Mushroom Hollow', houses: [[-15, -8], [14, -10], [-23, -1], [23, 1], [-6, -16], [7, -18]], spirits: [[-9, -7], [10, -9]] },
  town: { name: 'Dewmere', z: 470, houses: [[-14, 482], [-22, 494], [15, 486], [23, 500], [-9, 506], [8, 508]],
    spirits: [[-10, 486], [-4, 492], [5, 484], [12, 496], [-16, 500], [2, 504]] },
  floor: 28, halfWidth: 35, length: 515,
  start: { x: 0, z: 8, h: 0 },
  bounds: { x: 38, z: [-20, 515] },
  glade: { x: 0, z: 7, r: 11 },
  terrain: { amp: 0.55, shift: 211 },
  path: [[0, 8], [0, 36], [10, 62], [16, 90], [6, 118], [-10, 140], [-16, 168], [-8, 196], [4, 222], [6, 236], [0, 262], [-12, 288], [-18, 316],
    [-8, 344], [8, 368], [16, 394], [8, 420], [-4, 444], [0, 470], [0, 480]],
  creek: { z: 229, half: 6, fade: 4, depth: 2.2, waterY: -1.1 },
  log: { x: 5, z: 229, halfW: 1.9, halfL: 12.5, y: 0.55 },
  sand: { x: -14, z: 300, rx: 14, rz: 11 },   // (the mud flat)
  worldSeed: 23,
  rocks: { fixed: [[-10, 52, 4.5], [18, 40, 4], [-16, 96, 5], [22, 128, 4.5], [12, 156, 4], [-22, 186, 5], [20, 206, 4.5], [-18, 254, 4.5], [16, 282, 5],
    [6, 330, 4], [-22, 352, 4.5], [24, 360, 4], [-10, 404, 4.5], [22, 432, 4]],
    random: 40, spread: { x: 31, z: [30, 440] } },
  perches: [
    { x: -20, z: 60, r: 2.2, h: 2.85, kind: 'stump' },             // a drowned stump: one scramble from a stand
    { x: -14.5, z: 242, r: 1.5, h: 1.27, kind: 'crag' },           // crag steps past the water...
    { x: -16.61, z: 244.27, r: 1.9, h: 3.7, kind: 'crag' },
    { x: -18.79, z: 246.61, r: 1.6, h: 6.38, kind: 'crag' },
    { x: 13.5, z: 266, r: 1, h: 1.12, kind: 'stump' },             // a stair of stumps...
    { x: 15.01, z: 266.97, r: 1.1, h: 2.09, kind: 'stump' },
    { x: 16.7, z: 268.05, r: 1.2, h: 3.09, kind: 'stump' },
    { x: 18.8, z: 269.4, r: 1.6, h: 5.83, kind: 'crag' },          // ...to a crag only the Beast can scramble up
    { x: -21, z: 392, r: 2.6, h: 3.32, kind: 'crag' },             // a mossy bluff: needs a running leap
  ],
  brambles: [
    { x: -23, z: 78, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: 23, z: 170, cols: 5, rows: 7, cell: 2.4, shadows: 2 },
    { x: 24, z: 304, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
    { x: -24, z: 418, cols: 5, rows: 7, cell: 2.4, shadows: 3 },
  ],
  ferns: [{ x: -19, z: 122, r: 5 }, { x: 21, z: 336, r: 5 }, { x: 19, z: 446, r: 5.5 }],
  patrons: { count: 30, firstZ: 34, every: 13.8, jitterZ: 7, spreadX: 50 },
  // what makes it the fen
  palette: {
    fog: 0x1d3b47, shade: 0x5d7fa6,
    moss: [[0.15, 0.36, 0.30], [0.22, 0.43, 0.31]], sand: [0.40, 0.33, 0.26], wet: [0.17, 0.38, 0.46], water: 0x2c6a78,
    grass: [[0.17, 0.33, 0.22], [0.33, 0.50, 0.30], [0.74, 0.82, 0.50]],
  },
  weather: {
    rain: { n: 700, area: 40, high: 22, speed: 21, len: 1.1, wind: 2.2, color: 0xbfe0ea, opacity: 0.5 },
    mist: { n: 18, size: [14, 26], high: [0.3, 2.2], drift: 0.6, color: 0xb7d6da, opacity: 0.2, area: 70 },
  },
  ambience: { wind: 0.16, leaves: 0.5, crickets: 0.22, water: 0.3 },
  reeds: [[-20, 220, 4], [18, 238, 4.5], [-9, 238, 2.6], [24, 222, 3.5], [-26, 296, 3.5], [-4, 300, 3], [12, 140, 3], [-24, 140, 3], [26, 260, 3],
    [-14, 372, 3.5], [24, 412, 3], [-6, 460, 3]],
  lilies: [[-22, 226], [-17, 231], [-12, 225], [12, 232], [16, 226], [21, 230], [27, 227], [-27, 232], [-6, 232], [10, 224]],
  puddles: [[2, 46, 2.2], [14, 100, 2.6], [-14, 156, 2.4], [-6, 204, 2.2], [-3, 272, 2.6], [-16, 328, 2.4], [12, 380, 2.6], [10, 414, 2.2], [-3, 452, 2.2],
    [-13, 296, 2.8], [-18, 306, 2.2]],
  wisps: { count: 14, seed: 5 },
};
