// The brew games: the little game each potion is brewed with (unified design, "Base brews"). A potion names its game
// (content/drinks.js `game`), and every game is scored the same way: 3 actions, the good ones count as hits, and
// hits out of 3 are all the sim keeps (2 or more is "well brewed" at the Bar, and hits pick a batch's size for the
// rack: balance.brew.yields). So a new game is one entry here, its rules in sim/brew.js and its picture in
// game/nook-view.js. Plain data: numbers are first guesses.
//
//   stir   Ember: tap as the ladle passes the glowing arc on the rim. speed (radians a second), speedUp (x after
//          each tap), width (the arc, radians), narrow (it shrinks by this each tap), minWidth
//   pour   Dew: hold to tip the dew leaf, let go when the level sits between the rings. start (the level), rate (level
//          a second while held), rateUp, bands (where each of the 3 bands sits), bandJitter, bandAbove (a band is
//          at least this far above the level), bandW (its width), bandShrink (narrower each time)
//   pick   Moss: tap each moss bulb on the rim while it is ripe. slots (where bulbs can grow, radians), first (the
//          first one's start, s), every (s between them), grow (s to ripen), ripe (s it stays ripe), ripeShrink
//          (each later bulb is ripe this much shorter), wilt (s from overripe to wilted: a miss)
export const BREW_GAMES = [
  { id: 'stir', hitsOutOf: 3, speed: 2.3, speedUp: 1.18, width: 1.15, narrow: 0.1, minWidth: 0.8 },
  { id: 'pour', hitsOutOf: 3, start: 0.12, rate: 0.3, rateUp: 1.15, bands: [0.22, 0.48, 0.74], bandJitter: 0.06, bandAbove: 0.14, bandW: 0.13, bandShrink: 0.015 },
  { id: 'pick', hitsOutOf: 3, slots: [0.55, 1.1, 1.65, 2.2, 2.75], first: 0.35, every: 1.05, grow: 0.9, ripe: 0.8, ripeShrink: 0.1, wilt: 0.6 },
];
export const BREW_GAME_IDS = BREW_GAMES.map(g => g.id);
