// The cafe's life (Moss, 2026-12-16): it grows up across maps. Inside a map it earns Growth and molts; each molt
// is one evolution picked from this tree, kept for good (the family's save). With enough evolutions it moves from one life
// stage to the next by metamorphosis, resting in a hollow (sim/metamorph.js, content/metamorph.js). See the plan's "The game loop: from larva to beetle".
//
// EVOLUTIONS: one entry per node. branch groups them (one icon each in the game); tier 1..3; a node needs the one
// before it in its branch (the same branch, one tier lower). A life stage lets the cafe take nodes up to its tier.
//   fx: what it changes, read by cafeStats() in src/sim/growth.js:
//     steer x walking speed · glowMax + sac size · walk x Glow per step · terrain x how much sand and water slow it ·
//     hit x feral hits · notice x how far patrons and ferals notice the cafe · rack + / pantry + shelf space ·
//     brewExtra + drinks per brew · bots x Glow the bots cost
//   bot: the Automate bot it gives the cafe (content/bots.js); icon: its icon on the card (default: the branch's)
//   soon: true = not playable yet (its rule comes in a later PR): shown greyed, never offered.
export const EVOLUTIONS = [
  { id: 'stride',    branch: 'legs',    tier: 1, name: 'Stride',      desc: 'Walk 20% faster',                        fx: { steer: 1.2 } },
  { id: 'surefoot',  branch: 'legs',    tier: 2, name: 'Sure-footed', desc: 'Sand and water slow you half as much',   fx: { terrain: 0.5 } },
  { id: 'burrow',    branch: 'legs',    tier: 3, name: 'Burrow',      desc: 'Dig in anywhere, fully unseen',          fx: {}, soon: true },
  { id: 'bigsac',    branch: 'sac',     tier: 1, name: 'Bigger sac',  desc: '+25 Glow',                               fx: { glowMax: 25 } },
  { id: 'slowburn',  branch: 'sac',     tier: 2, name: 'Slow burn',   desc: 'Walking costs 25% less',                 fx: { walk: 0.75 } },
  { id: 'nightfeed', branch: 'sac',     tier: 3, name: 'Night feeding', desc: 'Rest refills twice as fast',           fx: {}, soon: true },
  { id: 'thick',     branch: 'shell',   tier: 1, name: 'Thick skin',  desc: 'Feral hits 40% softer',                  fx: { hit: 0.6 } },
  { id: 'quiet',     branch: 'shell',   tier: 2, name: 'Quiet',       desc: 'Spirits notice you only up close',       fx: { notice: 0.7 } },
  { id: 'spines',    branch: 'shell',   tier: 3, name: 'Spines',      desc: 'A feral that hits you is stunned',       fx: {}, soon: true },
  { id: 'shelves',   branch: 'kitchen', tier: 1, name: 'Shelves',     desc: '+4 rack',                                fx: { rack: 4 } },
  { id: 'larder',    branch: 'kitchen', tier: 2, name: 'Larder',      desc: '+8 pantry',                              fx: { pantry: 8 } },
  { id: 'kettle',    branch: 'kitchen', tier: 3, name: 'Kettle',      desc: 'Each brew makes one more drink',         fx: { brewExtra: 1 } },
  // the Crew: every bot is an upgrade (Moss, 2026-12-16). Tier 1 bots work on a larva; the Launchor needs the beetle's launcher.
  { id: 'navigator', branch: 'crew',    tier: 1, name: 'Navigator',   desc: 'A bot walks the cafe along the safe path', fx: {}, bot: 'nav', icon: 'steer' },
  { id: 'servor',    branch: 'crew',    tier: 1, name: 'Servor',      desc: 'A bot serves the window from the rack',  fx: {}, bot: 'serv', icon: 'counter' },
  { id: 'brewor',    branch: 'crew',    tier: 1, name: 'Brewor',      desc: 'A bot brews when the rack runs low',     fx: {}, bot: 'brew', icon: 'brew' },
  { id: 'foragor',   branch: 'crew',    tier: 1, name: 'Foragor',     desc: 'A bot picks scouted plants near the stopped cafe', fx: {}, bot: 'forage', icon: 'pantry' },
  { id: 'launchor',  branch: 'crew',    tier: 2, name: 'Launchor',    desc: 'A bot lobs drinks at craving and feral spirits', fx: {}, bot: 'lob', icon: 'launch' },
  { id: 'tireless',  branch: 'crew',    tier: 2, name: 'Tireless',    desc: 'Bots cost 30% less Glow',                fx: { bots: 0.7 } },
];
export const BRANCHES = ['legs', 'sac', 'shell', 'kitchen', 'crew'];
// each branch's colour on the evolution card, toasts and the save line
export const BRANCH_CSS = { legs: '#7fe0d0', sac: '#ffcf6b', shell: '#c08aff', kitchen: '#ffc070', crew: '#9ff5e6' };

// Life stages: base numbers for the cafe, and the highest tier it may evolve to. A new family starts as the larva
// (start: true): slow, a small sac, short shelves, no launcher and no bots yet, so it crawls through a map carefully, rests
// and hides (sim/rest.js) and grows. Metamorphosis in a hollow turns it into the beetle (sim/metamorph.js). The beetle is
// today's Cozy cafe: its numbers are balance.js's.
//   steer, glowMax, rack, pantry: as balance.js (beetle.steerSpeed, glow.max, rack.max, forage.pantry)
//   cauldron: the most bottles a round at the Bar pours (content/bar.js round.bottles: the beetle's 5; the larva's 3)
//   shellTop: where sipping spirits stand on its back (the beetle's comes from content/beetles.js)
//   locked: deck stations it doesn't have yet (they open with the stage that has them). Automate is locked at any stage
//           until the family owns a bot (cafeStats in sim/growth.js).
//   body: the forest model (game/world-view.js: 'larva' = art/larva.js, else the Cozy beetle)
export const STAGES = {
  larva: { name: 'Larva', tier: 1, start: true, steer: 1.5, glowMax: 70, rack: 8, pantry: 12, cauldron: 3, notice: 0.85, shellTop: 1.55, locked: ['launch'], body: 'larva' },
  beetle: { name: 'Beetle', tier: 2 },
};
