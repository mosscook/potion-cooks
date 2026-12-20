// Ground height and surface types for a route. Pure functions of the route config, used by the sim
// (movement, collisions, where spirits stand) and by the client (terrain mesh, placing decor).
import { clamp, segDist } from './math.js';

export function makeTerrain(route) {
  const { creek, sand, log, town, path } = route;
  const TOWN_Z = town.z, FLOOR = route.floor ?? 24;   // the valley floor runs flat-ish out to |x| = FLOOR, then its banks climb
  function creekBand(z) { const d = Math.abs(z - creek.z); return d < creek.half ? 1 : d < creek.half + creek.fade ? 1 - (d - creek.half) / creek.fade : 0; }
  function sandW(x, z) { const q = ((x - sand.x) / sand.rx) ** 2 + ((z - sand.z) / sand.rz) ** 2; return q < 0.8 ? 1 : q < 1.15 ? 1 - (q - 0.8) / 0.35 : 0; }
  // route.terrain (optional): amp scales the rolling hills, shift moves them along the valley (another road's ground);
  // flip: the road turned round for the way back (content/roads.js flipRoute): the hills are read at (-x, flip - z)
  const TR = route.terrain || {}, AMP = TR.amp ?? 1, SHIFT = TR.shift || 0, FLIP = TR.flip;
  function hgt(x, z) {
    const nx = FLIP == null ? x : -x, nz = (FLIP == null ? z : FLIP - z) + SHIFT;
    let n = AMP * (1.4 * Math.sin(nx * 0.07 + nz * 0.031) + 0.9 * Math.sin(nz * 0.093 + 1.3) * Math.cos(nx * 0.052) + 0.6 * Math.sin(nx * 0.21 + nz * 0.17));
    if (z > TOWN_Z - 8) n *= 1 - Math.min(1, (z - TOWN_Z + 8) / 14) * 0.85;
    const e = Math.max(0, Math.abs(x) - FLOOR);
    const h = n + e * e * 0.05;
    const cb = creekBand(z);
    return h * (1 - cb) - creek.depth * cb;
  }
  const onLog = (x, z) => Math.abs(x - log.x) < log.halfW && Math.abs(z - log.z) < log.halfL;
  function pathDist(x, z) { let m = 1e9; for (let i = 0; i < path.length - 1; i++) m = Math.min(m, segDist(x, z, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1])); return m; }
    // fern beds (route.ferns): how deep inside one (x, z) is, 0 outside .. 1 at its middle (habitat 'fern', the fern decor)
  const ferns = route.ferns || [];
  function fernAt(x, z) { let m = 0; for (const f of ferns) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r) m = Math.max(m, 1 - d / f.r); } return m; }
  return { hgt, creekBand, sandW, onLog, pathDist, fernAt, FLOOR, WATER_Y: creek.waterY, clamp };
}
