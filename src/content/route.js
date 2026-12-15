// The first corridor: from the start clearing to Mushroom Hollow. World units, +z is north (the way to town).
export const ROUTE = {
  id: 'hollow-run',
  town: { name: 'Mushroom Hollow', z: 402, houses: [[-14, 414], [-22, 426], [15, 418], [23, 432], [-9, 438], [8, 440]],
    spirits: [[-10, 418], [-4, 424], [5, 416], [12, 428], [-16, 432], [2, 436]] },
  halfWidth: 31, length: 445,
  start: { x: 0, z: 8, h: 0 },
  // Navigator's safe path
  path: [[0, 8], [0, 40], [-6, 70], [-6, 100], [4, 130], [-12, 142], [-12, 168], [0, 190], [14, 215], [10, 240], [-14, 262], [-14, 290], [0, 320], [6, 350], [0, 380], [0, 412]],
  creek: { z: 155, half: 5, fade: 4, depth: 2.2, waterY: -1.1 },
  log: { x: -12, z: 155, halfW: 1.9, halfL: 11, y: 0.55 },
  sand: { x: 8, z: 268, rx: 16, rz: 12 },
  worldSeed: 11,
  rocks: { fixed: [[6, 72, 4], [-16, 84, 5], [14, 96, 4.5], [8, 116, 5], [-20, 120, 5], [-6, 200, 5], [-8, 212, 4.5], [24, 250, 5], [6, 296, 4], [-10, 340, 5], [16, 336, 5], [-22, 232, 4]],
    random: 48 },
  patrons: { count: 30, firstZ: 34, every: 11.8, jitterZ: 6, spreadX: 44 },
};
