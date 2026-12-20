// The boss kit (Moss 2026-12-20: "Rethink bosses around 4 players and the various stations and avatars. How can they
// have phases and ecosystems and multiple focus points. Come up with a framework/strategy that could spawn new bosses
// over time"). The design: the "Boss framework" doc (https://claude.ai/artifact/Xpox81rGtHnnHDTuR2uBwK). Rules in
// src/sim/boss-kit.js, the generator in src/sim/boss-gen.js, the models in src/art/boss-kit.js.
//
// A boss is data: a body plan, two or three phases in order, and what it wants. Each phase lists focus points (the
// glowing parts the family works on), pressures (what the boss does to the cafe meanwhile) and an ecosystem (what it
// brings to the ground round it). A focus point opens when its `need` fills; its keys say how:
//
//   keys      verb -> how much of it opens the focus point once (amounts scale with the family's size: scale below)
//     hover   seconds an air seat (the UFO in either form, or a Kite flyer) spends within reach.air of it
//     stand   seconds a ground avatar (the Beast or the Waiter) spends within reach.ground of it
//     hit     { n, by }: hits of those kinds (Waiter mace/arrow/bomb/squirt, Beast tail/pounce); a hard hit counts 2
//     white   white shots landing within reach.land of it
//     serve   { special, plain }: how much one launched drink of the boss's colour counts, topped with its topping (a
//             special from the Bar, or from the pantry with no Bar) or plain
//     soothe  UFO sleepy brew splashes within reach.soothe
//   hidden    true: it can't be worked until it is spotted (an air seat within spot.air, a camouflaged Beast within
//             spot.camo, or a waymark within spot.mark)
//   seat      who it is meant for (its quick key): 'air', 'ground' or 'inside'. Every phase must give each seat a job
//             (the framework's first rule; sim/boss-kit.js seatsOf checks it, and the tests check every boss)
//
//   pressure  siphon   Glow a second for each focus point still closed
//             hold     the look whose focus points pin the cafe still while any is closed (roots)
//             stomp    { every, warn, r, hit, stagger }: every `every` s a ring drops on the cafe after `warn` s. Caught
//                      inside, the cafe loses `hit` Glow and a drink off the rack; dodged (the Steer's job), the boss
//                      staggers for `stagger` s and every key counts double
//   eco       brood    { kind, every, max, need, relight, drop }: small patrons of that kind walk out of it every
//                      `every` s (at most `max` at once). While any is left hungry, every `relight` s one opened
//                      focus point of a relightable look closes again. Served full, one drops a `drop` sprig.
//             sprouts  { n, r, life }: the boss's topping sprouts round it as the phase starts (for the Beast to pick)
//   stance    { mode: 'circle' | 'stand' | 'kneel' | 'close', r, turn }: where it keeps itself while the phase lasts
//   patience  seconds the phase lasts before the boss loses interest and wanders off (cleared phases still pay)
//   reward    { glow, pebbles, growth } paid when the phase clears; the boss's gift [ingredient, n] when the last does
export const BOSSKIT = {
  rumour: 50,               // how far ahead (route units) word of a boss comes
  ahead: 36, side: 12,      // where it comes out of the trees: ahead of the cafe and to one side
  chase: 70,                // a boss left further than this from the cafe for `lost` s gives up
  lost: 20,
  leave: 10,                // seconds it takes to walk off
  // the bosses that walk the roads, each once a run, by route progress. Wild ones are rolled by the generator.
  list: [{ id: 'wickhorn', at: 0.62 }],
  wild: { on: false, at: 0.9 },   // a rolled boss once a run (off: try it from the ?dev panel's Roll a boss)
  // how the needs scale with the people in the room: 1, 2, 3, 4+ players
  scale: [0.6, 0.8, 1, 1.15],
  reach: { air: 3.6, ground: 2.8, land: 2.6, soothe: 3.2 },
  spot: { air: 10, camo: 7, mark: 5 },
  dodge: { stagger: 5 },
  // where each seat's verbs belong (for the coverage rule)
  seats: { hover: 'air', soothe: 'air', spot: 'air', stand: 'ground', hit: 'ground', serve: 'inside', white: 'inside', dodge: 'steer' },

  // ---------------------------------------------------------------- body plans
  // slots: named places on the body in body space (x right, y up, z toward the cafe), one entry per focus point that
  // can sit there. kneel: how far the body sinks in a kneeling stance (the hooves stay). speed: walking speed.
  bodies: {
    stag: { name: 'stag', speed: 2.4, kneel: 1.1, nouns: ['horn', 'hart', 'antler'],
      slots: { crown: [[-1.5, 6.3, 0.9], [1.5, 6.3, 0.9], [-2.5, 5.5, 0.2], [2.5, 5.5, 0.2]], heart: [[0, 2.9, 1.5]],
        hooves: [[-0.8, 0.3, 2.0], [0.8, 0.3, 2.0]], maw: [[0, 3.7, 3.2]], back: [[-0.6, 3.6, -1.0], [0.6, 3.5, -2.0]] } },
    toad: { name: 'toad', speed: 1.7, kneel: 0.5, nouns: ['maw', 'croak', 'belly'],
      slots: { crown: [[-1.3, 3.7, 0.2], [1.3, 3.7, 0.2], [0, 4.0, -0.9], [0, 3.5, 1.1]], heart: [[0, 1.5, 2.4]],
        hooves: [[-2.0, 0.3, 1.6], [2.0, 0.3, 1.6]], maw: [[0, 2.5, 2.8]], back: [[-1.1, 3.1, -1.7], [1.1, 3.1, -1.7]] } },
  },

  // ---------------------------------------------------------------- focus point looks (the parts library)
  // slot: where it sits; seat: its quick key's seat; keys: the default keys; relight: brood can close it again
  looks: {
    candle: { slot: 'crown', seat: 'air', relight: true, keys: { hover: 2.5, hit: { n: 2, by: ['arrow', 'bomb', 'squirt'] }, white: 3 } },
    pod: { slot: 'crown', seat: 'air', keys: { soothe: 1, hover: 3.5, white: 3 } },
    root: { slot: 'hooves', seat: 'ground', keys: { stand: 3, hit: { n: 4, by: ['mace', 'tail', 'pounce', 'bomb'] }, white: 5 } },
    burr: { slot: 'back', seat: 'ground', keys: { hit: { n: 3, by: ['mace', 'tail', 'pounce', 'arrow', 'bomb'] }, stand: 4, white: 4 } },
    lantern: { slot: 'heart', seat: 'inside', hidden: true, keys: { serve: { special: 1, plain: 0.34 }, white: 6 } },
    maw: { slot: 'maw', seat: 'inside', keys: { serve: { special: 1, plain: 0.34 } } },
  },

  // ---------------------------------------------------------------- the named bosses
  bosses: {
    // Old Wickhorn: a great stag whose antlers burn like candle wicks. Restless and sleepless, it drinks the light of
    // anything that walks its woods. What it wants is to sleep: Dew with a Dozy poppy on top.
    wickhorn: {
      name: 'Old Wickhorn', body: 'stag', size: 1.35, drink: 'dew', topping: 'dozypoppy', color: 0xffd98a,
      gift: ['dozypoppy', 2],
      phases: [
        { id: 'lit', name: 'Lit antlers', stance: { mode: 'circle', r: 14, turn: 0.06 }, patience: 90,
          // snuff the four candles (UFO or Kite hovers by one; Waiter arrows; three white shots from the launcher)
          foci: [{ look: 'candle', i: 0 }, { look: 'candle', i: 1 }, { look: 'candle', i: 2 }, { look: 'candle', i: 3 }],
          pressure: { siphon: 0.1, stomp: { every: 12, warn: 3.2, r: 3.2, hit: 5 } },
          // wax moths flutter out to the cafe; hungry ones relight a candle, fed ones drop a Dozy poppy
          eco: { brood: { kind: 'hopper', every: 8, max: 3, need: 22, relight: 10, drop: 'dozypoppy' } },
          reward: { glow: 10, pebbles: 2, growth: 3 } },
        { id: 'rooted', name: 'Rooted', stance: { mode: 'kneel' }, patience: 80,
          // it kneels and roots its hooves under the cafe; its heart lantern hides in its chest
          foci: [{ look: 'root', i: 0 }, { look: 'root', i: 1 }, { look: 'lantern', i: 0 }],
          pressure: { siphon: 0.05, hold: 'root' },
          eco: { sprouts: { n: 3, r: [4, 7], life: 70 } },
          reward: { glow: 10, pebbles: 2, growth: 4 } },
        { id: 'thirst', name: 'Thirsty', stance: { mode: 'close', r: 9 }, patience: 75,
          // weary, it comes close: two specials to its maw, its burrs brushed out, the poppy pods on its antlers lulled
          foci: [{ look: 'maw', i: 0, need: 2 }, { look: 'burr', i: 0 }, { look: 'burr', i: 1 }, { look: 'pod', i: 0 }, { look: 'pod', i: 1 }],
          pressure: { siphon: 0.06, stomp: { every: 10, warn: 2.8, r: 3, hit: 6 } },
          reward: { glow: 20, pebbles: 4, growth: 6 } },
      ],
    },
  },

  // ---------------------------------------------------------------- the generator's library (sim/boss-gen.js)
  // phase templates: foci are [look, min, max] (how many of that look), numbers are [min, max] ranges
  gen: {
    openers: {
      lit: { name: 'Lit', stance: { mode: 'circle', r: [12, 15], turn: [0.04, 0.08] }, patience: [80, 95],
        foci: [['candle', 2, 4]], pressure: { siphon: [0.06, 0.12], stomp: { every: [10, 14], warn: [2.8, 3.4], r: [2.8, 3.4], hit: [4, 6] } },
        eco: { brood: { every: [7, 10], max: [2, 3], need: [18, 26], relight: [9, 13] } } },
      spores: { name: 'Spore-heavy', stance: { mode: 'stand', r: [11, 13] }, patience: [80, 95],
        foci: [['pod', 2, 3], ['burr', 1, 2]], pressure: { siphon: [0.05, 0.1] }, eco: { sprouts: { n: [2, 3], r: [4, 7], life: [60, 80] } } },
      bristle: { name: 'Bristling', stance: { mode: 'circle', r: [11, 14], turn: [0.05, 0.09] }, patience: [75, 90],
        foci: [['burr', 2, 2], ['candle', 1, 2]], pressure: { siphon: [0.05, 0.08], stomp: { every: [9, 12], warn: [2.8, 3.4], r: [2.8, 3.4], hit: [4, 6] } },
        eco: { brood: { every: [8, 11], max: [2, 3], need: [18, 26], relight: [10, 14] } } },
    },
    middles: {
      rooted: { name: 'Rooted', stance: { mode: 'kneel' }, patience: [70, 85],
        foci: [['root', 2, 2], ['lantern', 1, 1]], pressure: { siphon: [0.03, 0.06], hold: 'root' }, eco: { sprouts: { n: [2, 4], r: [4, 7], life: [60, 80] } } },
    },
    finals: {
      thirst: { name: 'Thirsty', stance: { mode: 'close', r: [8, 10] }, patience: [65, 80],
        foci: [['maw', 1, 1], ['burr', 1, 2], ['pod', 1, 2]], pressure: { siphon: [0.04, 0.07], stomp: { every: [8, 11], warn: [2.6, 3.2], r: [2.8, 3.2], hit: [5, 7] } } },
    },
    maw: [1, 3],                       // servings the final maw needs (more further along the road)
    brood: ['hopper', 'drifter', 'inchling'],
    reward: { glow: [8, 22], pebbles: [2, 4], growth: [3, 6] },
    // a topping's name piece, for a rolled boss's name ("Old Hushhorn")
    names: { dozypoppy: 'Hush', starmoth: 'Glimmer', thornrose: 'Bramble', emberberry: 'Cinder', moonpetal: 'Moon', puffcap: 'Puff',
      ambersap: 'Amber', mossbulb: 'Moss', dewdrop: 'Drizzle', firecress: 'Flare', fiddlehead: 'Curl', bramblenut: 'Burr' },
    colors: [0xffd98a, 0xc49bff, 0x8be3c8, 0xff9f8a, 0x9fd0ff],
  },
};
