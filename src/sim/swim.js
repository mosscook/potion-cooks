// Swimming (Moss, 2026-12-17: a swimming upgrade and animation for fast water movement). In the creek the Waiter wades
// through the shallows, and where the water is deeper than balance.swim.deep it floats: its feet hang that far under
// the surface and it swims. Without the upgrade it dog-paddles slowly; each rank of the Swim stat (a level point,
// content/levels.js) makes it a front crawl, faster than running. Its hands are busy in deep water: no mace, bow or
// bomb until it is out (the lock-on still works). Numbers in content/swim.js.
//
//   waiter.swim     'wade' | 'paddle' | 'crawl' while in the water (absent on dry land); waiter.waterY the surface height
//
// swimBefore() runs before the Waiter's own step (src/sim/waiter.js) in sim.js and hands it the water's numbers: its
// speed, the surface as the floor it floats on, and its weapons let go. Events: splash { impact } (into deep water).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { rankOf } from './levels.js';

const HANDS = { attack: false, bow: false, bomb: false, bombTap: false, shotTap: false, bombYaw: null, bombDist: null };

// how deep the water is at (x, z) over ground at height g (0 out of the creek)
export const waterDepth = (world, x, z, g) => world.creekBand && world.creekBand(z) > 0 ? Math.max(0, world.WATER_Y - g) : 0;

// one step before the Waiter's own: null away from the creek, else { cfg, inp, groundAt, after(evs) } to step it with
export function swimBefore(S, world, p, w, cfg, inp, groundAt) {
  const C = world.content.balance.swim, clear = () => { if (w.swim) { delete w.swim; delete w.waterY; } return null; };
  if (!C || w.cling || w.climb || !world.creekBand || !(world.creekBand(w.z) > 0)) return clear();
  // the surface is the floor it floats on where the water is deep (the creek bed where it is shallower)
  const floatY = world.WATER_Y - C.deep, bed = groundAt(w.x, w.z), depth = waterDepth(world, w.x, w.z, bed);
  const wetGround = (x, z) => { const g = groundAt(x, z); return world.creekBand(z) > 0 ? Math.max(g, floatY) : g; };
  const was = w.swim || null, inWater = w.ground || w.y <= Math.max(bed, floatY) + 0.05, rank = rankOf(S, p.id, 'swim');
  const mode = !inWater ? null : depth > C.deep ? (rank > 0 ? 'crawl' : 'paddle') : depth > C.wade ? 'wade' : null;
  if (mode) { w.swim = mode; w.waterY = world.WATER_Y; } else clear();
  const deep = mode === 'paddle' || mode === 'crawl', wet = { ...cfg };
  if (mode) wet.speedScale = (cfg.speedScale ?? 1) * (mode === 'wade' ? C.wadeSpeed : mode === 'paddle' ? C.paddle : C.crawl + C.perRank * (rank - 1));
  if (deep) Object.assign(wet, { accel: cfg.accel * C.accel, accelTop: cfg.accelTop * C.accel, jumpHeight: C.hop, jumpHeightRun: C.hop });
  const splashIn = deep && was !== 'paddle' && was !== 'crawl';
  return {
    cfg: wet, groundAt: wetGround, inp: deep ? { ...inp, ...HANDS } : inp,
    after(evs) {
      // a landing in deep water is a splash; so is wading out of your depth
      const out = evs.map(e => e.type === 'land' && waterDepth(world, w.x, w.z, groundAt(w.x, w.z)) > C.deep ? { type: 'splash', impact: e.impact } : e);
      if (splashIn && !out.some(e => e.type === 'splash')) out.push({ type: 'splash', impact: 0 });
      return out;
    },
  };
}
