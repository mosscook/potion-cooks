// Swimming (Moss, 2026-12-17: "Add swimming upgrade/animation for fast water movement"). In the creek the Waiter wades
// through the shallows and floats where the water is deep, its head and the spirit above the surface. Without the
// upgrade it dog-paddles, slowly; the Swim stat (a level point, content/levels.js) teaches it a front crawl that is
// faster than running, and each rank after the first adds more. The Waiter's hands are busy in deep water: no mace,
// bow or bomb until it is out (the lock-on still works). Jump hops up out of the water onto the bank.
// Rules in src/sim/swim.js; read as balance.swim. First guesses, for playtesting.
//   wade: water deeper than this slows the walk to `wadeSpeed` of it; deep: deeper than this it floats and swims, its
//     feet hanging this far under the surface (the hub about at the surface)
//   paddle: speed (share of the land speed) of the dog paddle, without the upgrade
//   crawl: speed of the front crawl with one rank of Swim; perRank: more for each rank after the first
//   accel: share of the land acceleration in the water (a stroke glides on); hop: jump height out of the water
export const SWIM = {
  wade: 0.12, wadeSpeed: 0.75, deep: 0.32,
  paddle: 0.45, crawl: 1.25, perRank: 0.2,
  accel: 0.45, hop: 0.75,
};
