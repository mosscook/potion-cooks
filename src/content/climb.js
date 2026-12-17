// Vine climbing (Moss, 2026-12-17: "Add climbing vine patch to the logs that beasts can climb so waiters can too in
// their own way"). Every high place only the Beast can scramble up (sim/perches.js beastOnly) has a patch of vines down
// one side. The Beast still leaps and claws up in one go; the Waiter walks (or jumps) into the vines, grabs on and
// climbs hand over hand: the move stick pushed toward the wall climbs, pulled away climbs down, sideways shimmies
// along the patch. At the top it pulls itself over the lip; Jump kicks off the wall (its double jump is still left).
// Rules in src/sim/climb.js; read as balance.climb. First guesses, for playtesting.
//   width: the patch's width round the wall (world units, at most `maxHalf` radians either side of its middle)
//   touch: how close to the wall counts as touching the vines; push: how hard the stick must push into them to grab
//     (share of a full push, on the ground or in the air)
//   speed: climbing speed (units/s) at a full push; shimmy: sideways speed along the patch (units/s)
//   lip: the Waiter pulls itself over once its feet are this far under the top; mantle: seconds the pull-over takes
//   kickUp: height of the kick off the wall; kickOut: speed away from it; regrab: seconds before the vines catch again
//   reach: climbed height per hand-over-hand reach (for the animation's rhythm, in units)
export const CLIMB = {
  width: 1.3, maxHalf: 0.7,
  touch: 0.22, push: 0.35,
  speed: 1.8, shimmy: 1.2,
  lip: 0.5, mantle: 0.42,
  kickUp: 0.9, kickOut: 3.4, regrab: 0.4,
  reach: 0.26,
};
