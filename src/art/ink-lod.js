// Adaptive detail for ink spirits (Moss, 2026-12-16: "a system that adjusts detail a bit based on various factors").
// A spirit's own settings (res = Detail, fps = Frame rate) are its full-quality look; this module only ever lowers
// them, and only where it can't be seen or the device is busy:
//
//   size on screen   a spirit's outline grid never needs more cells than it has pixels: far-off spirits (and the
//                    Overseer looking down) trace on a coarser grid. Fixed steps, with a margin, so nothing flickers.
//   busy-ness        the time all spirits spend tracing outlines is measured every frame. Over the budget for a
//                    moment, everyone steps down a level (lower Detail and Frame rate); well under it for a while,
//                    they step back up. Big waves on an iPad slow down gracefully instead of stuttering.
//   whose spirit     'hero' spirits (the family's own: opts.lod = 'hero') drop at most heroFloor levels for busy-ness.
//   spreading        each spirit re-traces at its own moment within its frame-rate tick (a phase from its seed),
//                    so a crowd at Frame rate 8 no longer re-traces all on the same screen frame.
//
// Chunky, colours and every other look setting are left alone: they are the look, not the cost.
// Off until a game calls inkLodFrame() every frame, so the asset viewer and the spirit maker always show full detail.
//
//   configureInkLod(LOOKS.inkLod)            numbers (content/looks.js)
//   inkLodFrame(dt, viewH, fovDeg)           once per frame, before the views tick their spirits
//   INK_LOD.stats                            { ms, level, spirits, traced, reduced } for the ?perf readout
//   inkLodOff()                              back to full detail (tests, ?nolod)

export const INK_LOD_DEFAULTS = {
  budgetMs: 2.5,        // outline tracing per frame, all spirits together, before everyone steps down
  // levels for busy-ness: multipliers on each spirit's own Detail (res) and Frame rate (fps)
  levels: [{ res: 1, fps: 1 }, { res: 0.8, fps: 0.75 }, { res: 0.62, fps: 0.6 }, { res: 0.48, fps: 0.5 }],
  heroFloor: 1,         // the family's spirits drop at most this many levels for busy-ness
  sizeSteps: [1, 0.8, 0.62, 0.48, 0.36],   // Detail multipliers by size on screen
  pxPerCell: 2,         // outline grid cells: one per this many pixels of the spirit's height on screen
  margin: 0.15,         // a size step changes only once the need is this far past its edge (no flicker)
  minRes: 7, minFps: 4,
  downAfter: 0.4,       // seconds over budget before stepping down a level
  upAfter: 3,           // seconds well under budget (below upBelow x budget) before stepping back up
  upBelow: 0.5,
};

export const INK_LOD = {
  on: false, cfg: { ...INK_LOD_DEFAULTS }, level: 0, viewH: 560, tanHalf: Math.tan(28 * Math.PI / 180),
  ms: 0, over: 0, under: 0,   // this frame's tracing time; how long it has been over / well under budget
  frameMs: 0, frameSpirits: 0, frameTraced: 0, frameReduced: 0,
  stats: { ms: 0, level: 0, spirits: 0, traced: 0, reduced: 0 },
};

export function configureInkLod(cfg = {}) { INK_LOD.cfg = { ...INK_LOD_DEFAULTS, ...cfg }; }
export function inkLodOff() { Object.assign(INK_LOD, { on: false, level: 0, ms: 0, over: 0, under: 0 }); }

// once per frame: close the last frame's books, then step the busy level with hysteresis
export function inkLodFrame(dt, viewH, fovDeg) {
  const L = INK_LOD, c = L.cfg;
  if (viewH) L.viewH = viewH;
  if (fovDeg) L.tanHalf = Math.tan(fovDeg * Math.PI / 360);
  if (L.on) {
    const ms = L.frameMs;
    L.ms += (ms - L.ms) * Math.min(1, dt * 6);   // smoothed, so one slow frame doesn't step it
    if (L.ms > c.budgetMs) { L.over += dt; L.under = 0; } else if (L.ms < c.budgetMs * c.upBelow) { L.under += dt; L.over = 0; } else { L.over = 0; L.under = 0; }
    if (L.over > c.downAfter && L.level < c.levels.length - 1) { L.level++; L.over = 0; }
    if (L.under > c.upAfter && L.level > 0) { L.level--; L.under = 0; }
    L.stats = { ms: L.ms, level: L.level, spirits: L.frameSpirits, traced: L.frameTraced, reduced: L.frameReduced };
  }
  L.on = true; L.frameMs = 0; L.frameSpirits = 0; L.frameTraced = 0; L.frameReduced = 0;
}

// the Detail and Frame rate a spirit traces at this frame. B: its InkBody (keeps its size step), o: its options,
// dist: camera distance in the spirit's own units (null: unknown, full size)
export function inkLodFor(B, o, dist) {
  const L = INK_LOD, c = L.cfg;
  L.frameSpirits++;
  // size on screen: the spirit's traced height in pixels of the low-res view
  let step = B.lodStep ?? 0;
  if (dist != null && dist > 1e-3) {
    const px = (B.ht || 0.5) / dist / L.tanHalf * L.viewH / 2, need = px / c.pxPerCell / Math.max(1, o.res), S = c.sizeSteps;
    // coarser only to a step that still has the margin to spare; finer again once the current step is clearly
    // short of cells (then the coarsest step that has enough), so a spirit on a step's edge doesn't flicker
    let down = step; while (down < S.length - 1 && S[down + 1] >= need * (1 + c.margin)) down++;
    if (down > step) step = down;
    else if (S[step] < need * (1 - c.margin)) { let w = 0; while (w < S.length - 1 && S[w + 1] >= need) w++; step = w; }
    B.lodStep = step;
  }
  const lv = o.lod === 'hero' ? Math.min(L.level, c.heroFloor) : L.level, K = c.levels[lv] || c.levels[0];
  const res = Math.max(Math.min(c.minRes, o.res), Math.round(o.res * Math.min(K.res, c.sizeSteps[step] ?? 1)));
  const fps = o.fps >= 60 && lv === 0 ? o.fps : Math.max(Math.min(c.minFps, o.fps), o.fps * K.fps);
  if (res < o.res || fps < o.fps) L.frameReduced++;
  return { res, fps };
}
