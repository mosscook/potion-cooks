// Metamorphosis (Moss, 2026-12-16: the larva turns into the beetle "at any resting hollow"; sim/metamorph.js). Once a
// larva has enough evolutions, resting in a hollow wraps it in a cocoon; if it stays there long enough it comes out
// as the next stage, for good (kept in the family's save). Waking it up before then starts the wait over.
//   stages: stage -> the stage it becomes; evolutions: how many evolutions it needs first (one run reaches 1 or 2, so
//   about two runs); time: seconds in the cocoon (counted once the rest has settled, paused while a molt is on)
// The sim reads them as balance.metamorph (merged into BALANCE through content/features.js). First guesses.
export const METAMORPH = {
  stages: { larva: 'beetle' },
  evolutions: 3,
  time: 20,
};
