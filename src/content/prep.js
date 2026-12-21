// Prep on the road (the unified design's PR 3, Moss's answers 2026-12-20: "prep is only a bonus, nothing wilts").
// While the cafe walks, its shutters are shut and the Bar is a prep bench: batch the rack at the cauldron, prepare a
// garnish in the mortar, and read the road ahead through the little window in the shutters. Rules in sim/prep.js;
// the bench and its pictures in game/bar-ui.js. Everything here is a first guess for playtesting.
//
//   serves        a prepared jar fills this many garnishes (a fresh pantry item fills one). Prepared or fresh, nothing
//                 wilts: a jar keeps all run
//   need          good taps (of 3) the prep game needs to make the jar; fewer and the item goes back on the pantry
//                 shelf fresh, as it was (nothing is lost)
//   jars          prepared jars that fit at the front of the bar at once, one per ingredient (preparing more of one
//                 that already has a jar tops it up). A later evolution can add more
//   game          the prep game each ingredient uses (by id from `games`; an ingredient may name its own with `prep`)
//   games         the prep games, scored like the brew games (content/brew-games.js): 3 actions, good ones are hits.
//                   grind   rings close in on the mortar's rim one after another: tap as each one meets it.
//                           first (s before the first ring), every (s between rings), close (s a ring takes to reach the
//                           rim), window (s either side of that a tap still counts; x Hands), from (the ring's start,
//                           x the rim's size)
//   walkPatience  x how fast a patron in line loses patience while it walks beside the moving cafe (the shutters are
//                 shut and nobody can serve it from the bar), so the Steer can pick a good spot to stop. Walking is
//                 the line's own test (content/bar.js line.snake.moving)
//   ahead         the road-ahead window: reach (how far ahead along the road it sees, x Keen), behind (and this far
//                 behind the cafe: the ones already walking beside it), tells (at most this many moods shown),
//                 every (s between the client's updates)
//   brewor        with nobody at the Bar and the shutters shut, the Brewor prepares garnishes too: think (s before
//                 it starts the next one), time (s one takes it), miss (chance it spoils the grind: the item goes back
//                 fresh). It batches the rack in its own kettle as always (sim/sim.js stepBots); with a person at the
//                 Bar the mortar is theirs and it only batches
export const PREP = {
  serves: 2,
  need: 1,
  jars: 4,
  game: 'grind',
  games: {
    grind: { hitsOutOf: 3, first: 0.45, every: 1.25, close: 1.15, window: 0.17, from: 3.2 },
  },
  walkPatience: 0.5,
  ahead: { reach: 70, behind: 12, tells: 4, every: 0.5 },
  brewor: { think: 1.5, time: 6, miss: 0.2 },
};
