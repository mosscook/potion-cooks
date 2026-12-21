// Bosses (Moss 2026-12-16: "Let's work on both towns and bosses"; design in the plan doc's Loop design tab, Bosses).
// Each boss turns up once a run at its spot on the route. Word of it comes first (a rumour, as the cafe nears the
// spot), with what it will want, so the family can forage and brew for it before it arrives. Rules in src/sim/bosses.js.
//
//   list      the bosses in route order: kind (content/patrons.js), at (route progress 0..1 where it turns up).
//             Old Hollow's spot is its own (patrons.js sim.boss.at): the core walks it in; this only gives the rumour
//             and the reward.
//   rumour    how many units of route before the boss's spot the rumour comes
//   reward    what a satisfied boss pays: Glow, pebbles, Growth, and gift: [ingredient id, how many] onto the pantry
//
//   thornback (a giant centipede of bramble segments, each segment a flame):
//     ahead, side      where it comes out of the undergrowth: this far ahead of the cafe, this far to one side
//     speed, segs, gap crawl speed, body segments (the head is extra) and the spacing between them
//     coil             when its head gets within `at` of the cafe it wraps round it at radius r: the cafe can't walk
//     squeeze          Glow a second per segment still wanting a drink, while coiled and not stunned
//     patience         seconds it stays coiled; then the segments still wanting split off as feral thornlings
//     chase            seconds it hunts for the cafe before it gives up and crawls off
//     hitR             how close a launched drink must land to a segment (the nearest one that wants it drinks it)
//     whiteHits        white hits (Waiter or launcher) that satisfy a segment
//     trim             a Waiter mace hit trims a segment's thorns: the whole body is stunned `stun` seconds, and the
//                      first trim of each segment drops a Thornrose sprig on the ground
//     sprigs           on coiling, `n` Thornrose sprigs sprout round it, `r` away; any sprig withers after `life` s.
//                      An avatar that forages (the Beast, the Waiter's sling) picks one up by walking over it.
//     head             the head wants this drink with this ingredient on top: a launched one landing on the head
//                      takes the ingredient from the pantry
//   hollow     Old Hollow (a walking stump, run by the core: patrons.js): topping, the garnish its rumour asks for
//              (it was the Counter's special request for it, retired with the ticket rail)
//   matriarch (a huge moth carrying a lantern hive, circled by Duskwing riders):
//     ahead, alt, speed       where she comes from, how high she flies, how fast
//     circle, siphon          radius she circles the cafe at and Glow a second she drinks from its lights, by
//                             [open, shut, resting]: dimming the lights (shutting up, or resting) keeps her wider
//     dive                    every `every` s she swoops down to `alt` and in to `r` from the cafe for `time` s:
//                             only then (or settled) can a drink reach her
//     catchR                  how close a launched drink must land to where she is over the ground
//     servings, want, topping glimmering drinks she needs: a launched `want` while the pantry holds a `topping`
//     riders                  Duskwing riders that come with her; one served full drops `riderDust` dust in the pantry
//     patience                seconds before she gives up circling and settles on the shell
//     settle                  settled: drinks `siphon` Glow a second until `shoo` hits (Waiter or white shots) drive her off
export const BOSSES = {
  rumour: 50,
  list: [
    { kind: 'thornback', at: 0.3 },
    { kind: 'hollow', at: 0.5 },
    { kind: 'matriarch', at: 0.78 },
  ],
  reward: {
    thornback: { glow: 30, pebbles: 6, growth: 10, gift: ['thornrose', 1] },
    hollow: { glow: 15, pebbles: 4, growth: 6, gift: ['ambersap', 1] },
    matriarch: { glow: 35, pebbles: 8, growth: 12, gift: ['starmoth', 2] },
  },
  thornback: {
    ahead: 34, side: 12, speed: 1.7, segs: 6, gap: 1.3,
    coil: { at: 7, r: 5.4 }, squeeze: 0.07, patience: 90, chase: 75,
    hitR: 2.2, whiteHits: 3,
    trim: { stun: 4, cd: 3 },
    sprigs: { n: 2, r: [9, 12], life: 70 },
    head: { want: 'ember', topping: 'thornrose' },
  },
  hollow: { topping: 'ambersap' },
  matriarch: {
    ahead: 42, alt: 7, speed: 4,
    circle: [9, 14, 22], siphon: [0.7, 0.3, 0], turn: 0.3,
    dive: { every: 9, time: 3.2, alt: 1.5, r: 5 },
    catchR: 3.4, servings: 3, want: 'dew', topping: 'starmoth',
    riders: 4, riderDust: 1,
    patience: 140,
    settle: { siphon: 1.4, shoo: 5 },
  },
};
