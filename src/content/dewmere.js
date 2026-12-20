// Dewmere, the town at the end of the Mistfen (Moss 2026-12-20: "Add a new town at the end"). A village of mushroom
// houses round a big pond, with its own shops and townsfolk; the same kind of town as Mushroom Hollow (content/town.js
// explains every field) and the same rules (sim/town.js). Its items are its own (item ids are the family's, across all
// towns, in the save): two of them tie into the Mistfen's puddles and wisps (sim/puddles.js, sim/wisps.js).
//
//   palette   the town's ground colours (art/town.js): the moss round the edge, the clearing, the square
//   pond      [x, z, r]: here the pond fills the middle of the square (no well)
export const DEWMERE = {
  id: 'dewmere', name: 'Dewmere',
  walk: { speed: 5.2, turn: 10, radius: 25, talkReach: 2.6, shopReach: 3.2, pad: 0.45 },
  gate: { spawn: [-10, -5], cafe: { x: -18.6, z: -8, h: Math.PI / 2, r: 3.2 }, board: [-12.6, -8], boardReach: 2.2,
    dir: Math.PI, gap: 5, posts: [[-24.3, -12.6], [-24.3, -3.4]], sign: [-15.6, -12.4] },
  well: null,
  pond: [1, 1.5, 4.6],
  trees: [[18, -13, 1.4], [-3, -21, 1.3], [12, -20, 1.5], [22, 5, 1.4], [-21, 9, 1.6], [-7, 22, 1.5], [8, 22, 1.4]],
  palette: { moss: 0x1b4a4e, clearing: 0x27605c, square: 0x5d7090 },
  shops: [
    { id: 'wader', name: "Granny Wade's boots", keeper: 'wade', icon: 'jump', x: -11, z: 10, r: 3.2, cap: 0x7fd6ff,
      items: [
        { id: 'waders', name: 'Wader boots', icon: 'legs', what: 'Walk through puddles without slowing',
          levels: [{ price: 18, fx: { waders: 1 } }] },
        { id: 'wispJar', name: 'Wisp jar', icon: 'glow', what: 'More Glow from every wisp you catch',
          levels: [{ price: 20, fx: { wispGlow: 2 } }, { price: 45, fx: { wispGlow: 3 } }] },
        { id: 'reedPack', name: 'Reed satchel', icon: 'pack', what: 'Ingredients carried at once',
          levels: [{ price: 90, fx: { pack: 3 } }, { price: 150, fx: { pack: 4 } }] },
      ] },
    { id: 'kettles', name: "Lune's kettles", keeper: 'lune', icon: 'brew', x: 11, z: 10, r: 3.2, cap: 0xb6f08c,
      items: [
        { id: 'rainBarrel', name: 'Rain barrel', icon: 'sac', what: 'Glow the sac holds',
          levels: [{ price: 35, fx: { glowMax: 10 } }, { price: 80, fx: { glowMax: 14 } }] },
        { id: 'reedRack', name: 'Reed rack', icon: 'counter', what: 'Drinks on the rack',
          levels: [{ price: 60, fx: { rack: 2 } }, { price: 110, fx: { rack: 2 } }] },
        { id: 'deepJars', name: 'Deep jars', icon: 'pantry', what: 'Ingredients the pantry holds',
          levels: [{ price: 40, fx: { pantry: 6 } }, { price: 85, fx: { pantry: 8 } }] },
      ] },
  ],
  houses: [
    { id: 'teahouse', x: 0, z: 16, r: 3.0, cap: 0x9fe0ff },
    { id: 'boathouse', x: 19.5, z: -3, r: 2.4, cap: 0x8fe07a },
    { id: 'stilthouse', x: 19, z: 13, r: 2.6, cap: 0xc49bff },
  ],
  npcs: [
    { id: 'wade', name: 'Granny Wade', kind: 'strider', lines: [
      'Mind the puddles, dearie. Or buy my boots and never mind them again.',
      'Wader boots! Your Beast and your Waiter splash on through, quick as dry land.',
      'A wisp in a jar glows twice as bright. Ask anyone in Dewmere.',
      'Reeds make the best satchels. They never mind getting wet.'] },
    { id: 'lune', name: 'Lune', kind: 'duskwing', lines: [
      'Rain is just Glow that fell asleep. A barrel wakes it back up.',
      'A reed rack holds two more bottles. Reeds are stronger than they look.',
      'Deep jars for a deep pantry. The fen is full of good things.',
      'I came for the moonlight on the pond, and stayed for the kettles.'] },
    { id: 'ferry', name: 'Old Ferry', kind: 'drifter', at: [6.8, -2.6], lines: [
      'I row folk round the pond. Nobody needs rowing. I row them anyway.',
      'The wisps out in the fen are lost little lights. Catch one and it warms your sac.',
      'Back up the road is Mushroom Hollow. Tell Old Steep that Ferry says hello.',
      'Rain or not, the cafe always comes. That is why we love it.'] },
    { id: 'plink', name: 'Plink', kind: 'hopper', route: [[-6, -6], [7, -6], [8, 7], [-6, 8]], speed: 3.4, wait: 0.5, lines: [
      'Splash! Did you see that one?',
      'Plonk says frogs are just hoppers who like baths.',
      'The puddles out there are the best. The deepest one is by the mud flat.'] },
    { id: 'plonk', name: 'Plonk', kind: 'hopper', route: [[8, 7], [-6, 8], [-6, -6], [7, -6]], speed: 3.1, wait: 0.7, lines: [
      'Plink is splashing again. Typical.',
      'Have you ever caught a wisp? They tickle.',
      'I counted the lily pads. Then they moved.'] },
    { id: 'dabble', name: 'Dabble', kind: 'inchling', route: [[16, 2], [15, -9], [9, -10]], speed: 1.1, wait: 3, lines: [
      'Everything in Dewmere is a little bit damp. I like it.',
      'The mist rolls in every night. It smells like tea.',
      'Inch by inch, splash by splash.'] },
    { id: 'drop', name: 'Drop', kind: 'spirit', color: 0x9fe0ff, route: [[-8, 4], [-9, -4], [-2, -9], [-4, -16], [-12, -12]], speed: 1.7, wait: 2, lines: [
      'You came all the way through the Mistfen? In this drizzle?',
      'Every road runs both ways. Back to the Hollow whenever you like: the signpost by the gate.',
      'Pebbles spend the same here as anywhere.'] },
  ],
};
