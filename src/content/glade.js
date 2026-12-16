// The Lantern Glade (Moss, 2026-12-16: a safe zone where the run begins; sim/glade.js). Where the ring is and how big
// is route data (route.glade); these are its rules. First guesses.
//   ward: how far past the lanterns spirits are kept (so none stands right on the ring)
//   calmNeed: a feral that gets into the glade calms down with at least this much need (out of 100)
//   regen: Glow a second from the glow spring, up to the Glow a run starts with (balance.glow.start)
//   settle: seconds the cafe must stand still in the glade before the spring starts; still: slower than this counts
//   showWithin: the client draws the glade while the beetle is this close to it
// The sim reads them as balance.glade (merged into BALANCE through content/features.js).
export const GLADE = {
  ward: 0.8, calmNeed: 45,
  regen: 4, settle: 1.5, still: 0.2,
  showWithin: 150,
};
