// The buddy ferry (Moss, 2026-12-17: "Add upgrade to let floating buddy transport forages back to cafe. Can be further
// upgraded for speed and capacity."). The buddy is the Waiter's floating mind eye (art/waiter.js fairy). With the
// family's Buddy basket (bought at Auntie Loop's in town, content/town.js) it takes what the Waiter has picked out of
// its sling and flies it back to the cafe's pantry, then flies back to the Waiter. Rules: src/sim/ferry.js.
// First guesses, for playtesting. The sim reads them as balance.ferry (merged into BALANCE through content/features.js).
//
//   speed      how fast the buddy flies to the hatch, units a second (the Buddy wings levels multiply it)
//   back       x speed on the way back to the Waiter, and never slower than the Waiter's top speed + catchUp, so it
//              always catches up with a running Waiter
//   load       items it carries a trip (the Bigger basket levels add to it)
//   wait       seconds a part load sits in the sling before the buddy sets off with it anyway (a full load, or a
//              full sling, goes at once)
//   hover      how high over the Waiter's feet it flies from and back to; hatch: how high over the hatch it drops the load
//   reach      how close it must get to where it is going
export const FERRY = {
  speed: 3.5, back: 1.5, catchUp: 1,
  load: 1,
  wait: 2,
  hover: 0.75, hatch: 1.1, reach: 0.35,
};
