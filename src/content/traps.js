// Boobytraps (Moss, 2026-12-17: "a type targeting each avatar type; requires a different avatar to disarm so they
// need spotting, reporting, and collaborating"; sim/traps.js). Each kind catches one avatar and is cleared by
// another, round the three of them:
//
//   tangleroot  catches the Beast    (roots that grab running paws)       cleared by the Waiter (chop it: mace, arrow or bomb)
//   tripsilk    catches the Waiter   (a glowing thread at shin height)    cleared by the Bird (its claw winds it up)
//   burrshot    catches the Overseer (a pod that fires burrs straight up) cleared by the Beast (a tail swing smashes it)
//
// The avatar a trap is laid for never spots it; anyone else out there does, from `spot` away (on foot) or `spotAir`
// (the Overseer and the Kite, from up high), and then the whole family sees it: on the Map, the minimap and over the
// trap itself, with the icon of the avatar that clears it.
// The Bird's claw also pulls up a tangleroot (sim/claw.js): any spotted trap but its own.
//   bounty: Glow for the cafe when a trap is cleared; rearm: seconds before a sprung trap is set again
//   per kind: count (along the route), catches / clearedBy (avatar kinds), glow (Glow it costs when it catches you),
//   hold (seconds it holds you, unless someone clears it first)
//   tangleroot: r (how close a paw must come)
//   tripsilk: len (post to post), h (thread height: jump it, and it misses), r (how close to the thread),
//     spill (share of the Waiter's brew tank it spills)
//   burrshot: r (how close the Bird must come, along the ground), high (how high its burrs reach), aim (seconds over it before it fires: drift off
//     in time and it misses), sink (how low the burrs drag the Overseer while it is held)
// The sim reads them as balance.traps (merged into BALANCE through content/features.js). First guesses.
export const TRAPS = {
  spot: 6, spotAir: 10, bounty: 5, rearm: 14,
  kinds: {
    tangleroot: { count: 7, catches: 'beast', clearedBy: 'waiter', glow: 5, hold: 6, r: 0.75 },
    tripsilk: { count: 7, catches: 'waiter', clearedBy: 'overseer', glow: 4, hold: 5, len: 2.6, h: 0.32, r: 0.32, spill: 0.3 },
    burrshot: { count: 6, catches: 'overseer', clearedBy: 'beast', glow: 6, hold: 6, r: 2.4, high: 10, aim: 0.9, sink: 2.4 },
  },
};
