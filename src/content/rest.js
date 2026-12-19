// Rest and hide (Moss, 2026-12-16: "recovery breaks and hiding"; sim/rest.js). The Steer player can bed the cafe down:
// it stops, shuts, and slowly refills its Glow; spirits notice it only up close. In a hollow (a sheltered dip under
// roots by the path) it refills faster and all the way, and nothing notices it at all. Pushing the stick wakes it.
//   regen: Glow a second while resting in the open, up to cap x the sac; hollowRegen / hollowCap: the same in a hollow
//   settle: seconds it lies still before the Glow starts to come back
//   notice: x how far spirits notice a resting cafe in the open (0 in a hollow)
//   wake: how far the Steer stick must be pushed to get up again
//   hollows: z along the route (each sits on the Navigator's path there), r: how close the cafe's middle must be
// The sim reads them as balance.rest (merged into BALANCE through content/features.js). First guesses.
export const REST = {
  regen: 0.8, cap: 0.6, hollowRegen: 2.5, hollowCap: 1,
  settle: 2, notice: 0.4, wake: 0.5,
  hollows: [{ z: 60 }, { z: 178 }, { z: 284 }, { z: 358 }, { z: 440 }], r: 5,
};
