// Floating mines (Moss, 2026-12-18: "Add floating mines to map to avoid (can be shot down by waiter)"; sim/mines.js).
// Thistle mines drift high over the route, up where the Overseer floats: gliding into one bursts it and knocks the
// Overseer reeling. Only the Waiter's arrows reach that high, so a mine is the Waiter's to shoot down (raise the bow
// and they can be locked on to). A mine that notices an Overseer nearby creeps toward it, slowly: keep moving and it
// never catches up, hover to build next to one and it will. Shot down or burst, it is gone for the run.
//   count: how many along the route (`guard` of them float near a sky treasure, guarding it); height: how high over
//   the ground (the Overseer's balloon floats at about 6.5 to 9); r: its size (arrows hit within r plus the bow's
//   hitPad); hit / hitH: how close the Overseer's middle must come (across the ground, and up or down) to set it off
//   sense: how far it notices an Overseer; creep: how fast it then drifts toward it; roam: how far from its spot it
//   may creep; spot: how close anyone out there must come before it shows on the Map and the minimap (spotAir from
//   the Overseer and the Kite, up high)
//   glow: Glow it costs when it bursts on the Overseer; bounty: Glow for shooting one down
//   daze: seconds the burst sends the Overseer reeling (thrown `knock` a second, spinning, sinking to `sink` over
//   the ground); it steers again after that
// The sim reads them as balance.mines (merged into BALANCE through content/features.js). First guesses.
export const MINES = {
  count: 12, guard: 5, height: [6.9, 8.6], r: 0.55, hit: 1.5, hitH: 1.7,
  sense: 8, creep: 1.1, roam: 5, spot: 12, spotAir: 16,
  glow: 8, bounty: 3,
  daze: 2.2, knock: 7, sink: 3.2,
};
