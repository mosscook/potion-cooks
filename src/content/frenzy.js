// Frenzies (Moss 2026-12-17: "add frenzies that just occasionally appear and run towards cafe"): now and then, out of
// nowhere, a small pack of feral spirits sprints at the cafe. No warning beyond the moment they show up; they run
// faster than any feral, then fight like ordinary ferals once they reach it. Calm the whole pack for a small bounty.
// Never while the cafe is in the Lantern Glade, near town, or while a swarm wave is warned or on.
//   first / every: seconds outside the glade until the first frenzy, and between frenzies; size: spirits in a pack,
//   plus `grow` for each wave started so far; dist: how far from the cafe they appear; speed: x a feral's speed while
//   they run (until `near` the cafe); need: their hunger (feral, so a drink or white hits calm them); kinds: who runs
//   in a frenzy, by weight (a kind joins once the route's patrons allow it); bounty: Glow when the whole pack is calm;
//   maxTime: a pack still going after this is just ordinary ferals.
// The sim reads them as balance.frenzy (merged into BALANCE through content/features.js).
export const FRENZY = {
  on: true, first: [110, 150], every: [95, 150], size: [3, 4], grow: 0.35, dist: [34, 42], speed: 1.9, near: 7,
  need: [6, 14], kinds: { spirit: 3, hopper: 2, inchling: 1, pillbug: 1 }, bounty: 5, maxTime: 70,
};
