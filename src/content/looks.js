// Which art the game uses. The builders and their presets live in src/art; these pick presets by id and hold
// the game-side look tweaks, so swapping a look never touches gameplay code.
// Paste a viewer "Copy settings" JSON into the matching field to try it in the game.
export const LOOKS = {
  cafe: { beetle: 'cozy', pilotScale: 0.5, gunnerScale: 0.42, counterScale: 0.45, servorScale: 0.22 },  // BEETLE_STYLES id ('bun' before the Cozy overhaul, Moss 2026-12-15); rider spirit sizes
  patrons: { ink: {}, scale: 0.75, decorScale: 0.85,      // ink overrides on top of INK_DEFAULTS; scale halved from 1.5 (Moss)
    wild: { flicker: 2.5, sway: 2, speed: 1.4, fps: 14, roil: 0.9, climb: 0.8, jitter: 0.012 } },
  player: { ink: {}, deckScale: 2.2, nookScale: 2.0 },
  // adaptive detail for ink spirits (art/ink-lod.js): each spirit's own Detail and Frame rate are its full look; the
  // game lowers them for spirits small on screen and, when outline tracing takes more than budgetMs a frame, for
  // everyone a level at a time (the family's own spirits at most heroFloor levels). Any INK_LOD_DEFAULTS key goes here.
  // ?nolod in the URL turns it off to compare.
  inkLod: { budgetMs: 2.5, heroFloor: 1 },
  beast: { scale: 0.5 },
  // outside the view fades into heavy black shadow: [near, far] distance from the camera, by what you are doing
  // (Moss 2026-12-16: a more limited distance of visibility). The mini view keeps the long overview distance.
  // overseer: the Overseer's camera floats ~17 up and back, so its fog starts past the ground under it (the on-foot
  // exit fog left that ground nearly black; Moss 2026-12-16: "too dark, I can barely see things"). (The UFO's name since
  // 2026-12-18.) glide: the UFO's travel glider, flying anywhere up to its ceiling: about as far as the Kite sees.
  // Moss 2026-12-16 later: "We made the shadow darkness too intense" -> on foot 4-22 became 10-40, the beetle's
  // stations about a third farther (steer 12-52, launch 16-60, counter 10-44 before).
  outside: { fog: { exit: [10, 40], overseer: [22, 52], glide: [18, 80], kite: [30, 90], steer: [16, 66], launch: [20, 76], counter: [14, 56], title: [12, 48], end: [12, 52], inset: [38, 125] },
    // The paper look (Moss 2026-12-17: "We can lower the resolution and put more effort into rendering distance and
    // model detail"): flat paper needs fewer pixels than thin lines, so the picture is drawn at most `height` px tall
    // (the wire look uses 560) and the saving goes to seeing farther: its own haze distances, the far forest fading
    // into night blue instead of black. bend = the rolling world, how fast far ground sinks away (0 = flat; only
    // views you don't tap the ground in).
    paper: { height: 480,
      fog: { exit: [16, 78], overseer: [24, 80], glide: [26, 118], kite: [34, 120], steer: [24, 112], launch: [26, 112], counter: [20, 90], title: [18, 84], end: [18, 84], inset: [38, 125] },
      bend: { exit: 0.0011, steer: 0.0009, title: 0.0009, end: 0.0009 } },
    // out as an avatar the mini view is a local map round you (Moss 2026-12-16): halfH = world units from its centre
    // to its top edge, see = how far round you the map's fog of visitation opens; beyond it, a pin on the map's
    // edge points the way back to the cafe
    minimap: { halfH: 18, see: 15 } },
  // symbols (game/symbols.js; asked 2026-12-20: "too many icons ... show them only when you get closer or in special
  // view modes"): a badge floating over something in the forest shows fully within near[0] of you and is gone by
  // near[1]; the scouts (the UFO, the Kite) see them within scout[0]..scout[1]. dot = a plain mark's radius on the maps.
  symbols: { near: [8, 14], scout: [40, 55], dot: 0.9 },
};
