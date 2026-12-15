// Which art the game uses. The builders and their presets live in src/art; these pick presets by id and hold
// the game-side look tweaks, so swapping a look never touches gameplay code.
// Paste a viewer "Copy settings" JSON into the matching field to try it in the game.
export const LOOKS = {
  cafe: { beetle: 'cozy', pilotScale: 0.5, gunnerScale: 0.42, counterScale: 0.45, servorScale: 0.22 },  // BEETLE_STYLES id ('bun' before the Cozy overhaul, Moss 2026-12-15); rider spirit sizes
  patrons: { ink: {}, scale: 0.75, decorScale: 0.85,      // ink overrides on top of INK_DEFAULTS; scale halved from 1.5 (Moss)
    wild: { flicker: 2.5, sway: 2, speed: 1.4, fps: 14, roil: 0.9, climb: 0.8, jitter: 0.012 } },
  player: { ink: {}, deckScale: 2.2, nookScale: 2.0 },
  beast: { scale: 0.5 },                                  // Beast avatar in the game: half the viewer size (Moss, 2026-12-15); makeBeast({ ...BEAST_DEFAULTS, ...LOOKS.beast })
};
