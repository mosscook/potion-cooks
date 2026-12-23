// Spirit levels (Moss, 2026-12-17): "Each player has their own stats to upgrade; the team's actions add up to shared XP
// that levels up every player, and each player chooses what to spend new level points on." The cafe's evolution tree
// (content/evolutions.js) is the family's lasting growth; levels are each spirit's own, and start fresh every run
// (Moss picked "fresh each run" on 2026-12-17), so every run is a new build.
//
// Rules in src/sim/levels.js; read as balance.levels. First guesses, for playtesting.
//   xp: team XP for each of these events, whoever did it (one bar for the whole family)
//     served: a patron served full (content) · calmed: a feral calmed back to craving · brewed: a brew finished ·
//     harvested: a plant picked outside · found: a Beast-only high place reached · cache: an energy cache opened ·
//     sky: a sky treasure caught · waveCleared: a swarm wave beaten · frenzyCalmed: a whole frenzy pack calmed ·
//     bossWon: a boss won over
//   need: XP from level n to n + 1 is first + step x (n - 1): 10, 15, 20, 25... (level 5 at 70 XP, level 8 at 175)
//   maxLevel: the highest level in a run; perLevel: points each player gets per level gained
//   stats: what a point buys, one rank at a time, up to max ranks. Each rank adds `per` to the stat's number:
//     swift  x avatar speed outside (Beast and Waiter speed, the Bird's flight)
//     pockets + forage pack slots (the Beast's panniers, the Waiter's sling)
//     keen   x how far you see: the fog a Beast uncovers, the Waiter's lock-on reach
//     spark  x the Waiter's white brew tank refill; the Beast's camouflage recharge and the Bird's twirl and bottles go faster by the same share
//     hands  x how fast your hands are at the stations: the launcher reloads sooner, brewing windows are wider
//     swim   the Waiter's front crawl in deep water (Moss, 2026-12-17: a swimming upgrade): the first rank swaps the slow dog
//            paddle for the crawl, each rank after adds speed (content/swim.js, sim/swim.js). per is one rank
//     kettle, net, beacon, scout (kind 'tower')   the Bird's towers (Moss, 2026-12-23: "start game with one upgrade token
//            to select one and get the rest as upgrades"): the first rank gives you the tower, each rank after makes
//            it stronger (content/towers.js). The first rank of the first one is free
//     carry  (kind 'bird') the Bird's claw can lift players. needs: the team level it opens at
//   icon: its icon in the game (src/game/icons.js); c: its colour on the level card
export const LEVELS = {
  xp: { served: 2, calmed: 2, brewed: 1, harvested: 1, found: 4, cache: 2, sky: 2, waveCleared: 8, frenzyCalmed: 4, bossWon: 20 },
  need: { first: 10, step: 5 },
  maxLevel: 20,
  perLevel: 1,
  stats: [
    { id: 'swift',   name: 'Swift',   icon: 'legs',   c: '#7fe0d0', max: 5, per: 0.08, desc: '8% faster outside' },
    { id: 'pockets', name: 'Pockets', icon: 'pack',   c: '#ffc070', max: 4, per: 1,    desc: 'Carry 1 more' },
    { id: 'keen',    name: 'Keen',    icon: 'map',    c: '#c08aff', max: 5, per: 0.15, desc: 'See and lock on 15% farther' },
    { id: 'spark',   name: 'Spark',   icon: 'glow',   c: '#ffcf6b', max: 5, per: 0.2,  desc: 'Tank, camo, orb and twirl refill 20% faster' },
    { id: 'hands',   name: 'Hands',   icon: 'stir',   c: '#b6f08c', max: 5, per: 0.12, desc: 'Reload and brew 12% easier' },
    { id: 'kettle',  name: 'Kettle',  icon: 'kettle', c: '#fff1cc', max: 3, per: 1, kind: 'tower', desc: 'Squirts white brew at patrons nearby' },
    { id: 'net',     name: 'Net',     icon: 'net',    c: '#9ff5e6', max: 3, per: 1, kind: 'tower', desc: 'Holds whoever walks in under it' },
    { id: 'beacon',  name: 'Beacon',  icon: 'beacon', c: '#ffcf6b', max: 3, per: 1, kind: 'tower', desc: 'A beam of light everyone can see' },
    { id: 'scout',   name: 'Scout',   icon: 'scout',  c: '#c08aff', max: 3, per: 1, kind: 'tower', desc: 'Floats ahead and uncovers the Map' },
    { id: 'carry',   name: 'Carry',   icon: 'claw',   c: '#ff9f6b', max: 1, per: 1, kind: 'bird', needs: 6, desc: 'Your claw lifts other players' },
    { id: 'swim',    name: 'Swim',    icon: 'swim',   c: '#8fd0ff', max: 3, per: 1,    desc: 'Waiter swims a fast crawl' },
  ],
};
