// Mushroom Hollow, the town at the end of the route (Moss 2026-12-16: "a little rpg town with shops and npcs for the
// players to individually run around in"). Reaching town ends the run; from the end card the family goes into town,
// where each player walks their own spirit round the square, talks to the townsfolk and spends the family's pebbles
// in the shops. Everyone boarding the cafe again sets off on the next run. Rules: src/sim/town.js.
//
import { PETS } from './pets.js';

// Town units: +z is north (away from the gate), +x is west (the camera looks north, so +x is screen left, like the
// cabin). The sim reads this as balance.town (merged into BALANCE through content/features.js).
//
//   walk          the spirits' walking speed and how quickly they turn, the round town's edge (radius), and
//                 how far you can be from someone to talk (talkReach) or from a shopkeeper to buy (shopReach)
//   gate          where everyone appears, the parked cafe (x, z, h: heading, r: how much room it takes), the spot by its nose where you board,
//                 and the gap in the fence (dir: its angle round the town, gap: half its width, posts: the gateposts);
//                 sign: the signpost by the gate, pointing down the roads out of town (game/town-ui.js picks one)
//   well, trees, pond   [x, z, r]: things nobody walks through (sim/town.js townSpots adds the houses and stalls)
//   garden        the vegetable rows (x, z, w, d): walk-through
//   shops         one per shopkeeper: the house (x, z, r, cap: its cap colour; face: the way its door looks, south
//                 toward the camera unless given), the keeper (an npc id, at the stall in front of the door) and the
//                 items sold. An item has levels, bought in order; each level has a price in pebbles and fx: added
//                 on the cafe's numbers (sim/growth.js cafeStats): added for sizes (pack, rack, pantry, glowMax), times
//                 for rates (walk: Glow the beetle burns walking). needs: another item the family must own first. Ferry fx
//                 (ferry, ferrySpeed x, ferryLoad +) are the Waiter's buddy's, read by sim/ferry.js, not cafeStats; beastJumps
//                 (+) are the Beast's air jumps, read by sim/town.js avatarUpgrades
//                 pen: [x, z, r], a little fenced pen beside the stall (the pet shop's critters play in it; nobody
//                 walks through it). A pet item (pet: true, one level, no fx) is a pet the family owns (content/pets.js)
//   houses        plain houses (no shop): x, z, r, cap, face
//   npcs          the townsfolk: kind (a patron rig, content/patrons.js, or 'spirit' for a plain ink spirit), colour,
//                 where they stand (at) or walk (route, in a loop, waiting `wait` seconds at each point), speed,
//                 and what they say, one line per talk, round and round (lines). A keeper's first line greets you
//                 as its shop opens.
export const TOWN = {
  id: 'hollow', name: 'Mushroom Hollow',
  walk: { speed: 5.2, turn: 10, radius: 25, talkReach: 2.6, shopReach: 3.2, pad: 0.45 },
  // the road comes in from the east (screen right), where the cafe parks facing into town (h: heading, +x = west)
  gate: { spawn: [-10, -5], cafe: { x: -18.6, z: -8, h: Math.PI / 2, r: 3.2 }, board: [-12.6, -8], boardReach: 2.2,
    dir: Math.PI, gap: 5, posts: [[-24.3, -12.6], [-24.3, -3.4]], sign: [-15.6, -12.4] },
  well: [0, 0, 1.7],                                              // in the middle of the square
  trees: [[16.5, -19.5, 1.4], [-2, -21, 1.3], [12, -20, 1.5], [22, 4, 1.4], [-22, 8, 1.6], [-6, 22, 1.5], [7, 22, 1.4], [-14, -19, 1.2]],
  pond: [-6, -14, 2.7],
  garden: { x: 9, z: -13, w: 6, d: 3.6 },                         // rows of sprouts (walk-through)
  shops: [
    { id: 'weaver', name: "Auntie Loop's packs", keeper: 'loop', icon: 'pack', x: -11, z: 9, r: 3.2, cap: 0xc49bff,
      items: [
        { id: 'pack', name: 'Bigger pack', icon: 'pack', what: 'Ingredients carried at once',
          levels: [{ price: 12, fx: { pack: 2 } }, { price: 30, fx: { pack: 3 } }, { price: 60, fx: { pack: 3 } }, { price: 100, fx: { pack: 4 } }] },
        // the Waiter's buddy ferries what it picks back to the pantry (Moss, 2026-12-17; sim/ferry.js, content/ferry.js)
        { id: 'ferry', name: 'Buddy basket', icon: 'buddy', what: "The Waiter's buddy flies what it picks home",
          levels: [{ price: 15, fx: { ferry: 1 } }] },
        { id: 'ferrySpeed', name: 'Buddy wings', icon: 'buddy', what: 'The buddy flies faster', needs: 'ferry',
          levels: [{ price: 20, fx: { ferrySpeed: 1.35 } }, { price: 40, fx: { ferrySpeed: 1.3 } }, { price: 70, fx: { ferrySpeed: 1.3 } }] },
        // the Beast's double jump (Moss, 2026-12-18: "Give beast a double jump upgrade"; sim/avatar.js air jump)
        { id: 'springPaws', name: 'Spring paws', icon: 'jump', what: 'The Beast can jump again in the air',
          levels: [{ price: 25, fx: { beastJumps: 1 } }] },
        { id: 'ferryLoad', name: 'Bigger basket', icon: 'pack', what: 'The buddy carries more a trip', needs: 'ferry',
          levels: [{ price: 20, fx: { ferryLoad: 1 } }, { price: 45, fx: { ferryLoad: 1 } }, { price: 80, fx: { ferryLoad: 2 } }] },
      ] },
    { id: 'potter', name: "Sir Pell's pots", keeper: 'pell', icon: 'brew', x: 11, z: 9, r: 3.2, cap: 0xff9f6b,
      items: [
        { id: 'rack', name: 'Longer shelf', icon: 'counter', what: 'Drinks on the rack',
          levels: [{ price: 15, fx: { rack: 2 } }, { price: 35, fx: { rack: 2 } }, { price: 70, fx: { rack: 2 } }] },
        { id: 'jars', name: 'Pantry jars', icon: 'pantry', what: 'Ingredients the pantry holds',
          levels: [{ price: 10, fx: { pantry: 4 } }, { price: 25, fx: { pantry: 4 } }, { price: 50, fx: { pantry: 6 } }] },
      ] },
    { id: 'lamps', name: "Mothwick's lamps", keeper: 'wick', icon: 'glow', x: 0, z: 15.5, r: 3.0, cap: 0xffcf6b,
      items: [
        { id: 'oil', name: 'Slow-burn oil', icon: 'beetle', what: 'Less Glow burned walking',
          levels: [{ price: 10, fx: { walk: 0.92 } }, { price: 25, fx: { walk: 0.92 } }, { price: 50, fx: { walk: 0.9 } }] },
        { id: 'wick', name: 'Long wick', icon: 'sac', what: 'Glow the sac holds',
          levels: [{ price: 20, fx: { glowMax: 8 } }, { price: 45, fx: { glowMax: 10 } }, { price: 90, fx: { glowMax: 12 } }] },
      ] },
    // little critters that tag along after a spirit, just for company (Moss, 2026-12-20; content/pets.js, sim/pets.js)
    { id: 'pets', name: "Tansy's pet burrow", keeper: 'tansy', icon: 'pet', x: 18, z: -3, r: 2.6, cap: 0xff7aa8, pen: [21.2, -8.6, 2.0],
      items: PETS.list.map(p => ({ id: p.id, name: p.name, icon: 'pet', what: p.what, pet: true, levels: [{ price: p.price, fx: {} }] })) },
  ],
  houses: [
    { id: 'teahouse', x: 19, z: 13, r: 3.0, cap: 0x7fe0d0 },
    { id: 'home', x: -19.5, z: 13, r: 2.4, cap: 0x6fa8ff },
  ],
  npcs: [
    // shopkeepers stand at their stalls (sim/town.js puts each in front of its house, facing the square)
    { id: 'loop', name: 'Auntie Loop', kind: 'inchling', lines: [
      'Thread by thread, a pack gets roomy.',
      'A bigger pack means fewer trips back to the hatch. Your Beast will thank you.',
      'I knit by moonlight. Sunlight makes my stitches shy.',
      'Every pebble you bring, I weave into another pocket.',
      "That little light by your Waiter's shoulder? Give it a basket and it will fly your pickings home.",
      'Spring paws, knitted with a cricket\'s hop in every stitch. Your Beast can jump again in mid air.'] },
    { id: 'pell', name: 'Sir Pell', kind: 'pillbug', lines: [
      'Hm! Sturdy shelves for sturdy bottles.',
      'A longer shelf holds more drinks before the rush.',
      'I curl up when I am nervous. Pots never do. That is why I make them.',
      'Jars for the pantry! Keep your berries and bulbs till you need them.'] },
    { id: 'wick', name: 'Mothwick', kind: 'duskwing', lines: [
      'Ooh, your cafe glows so nicely. May I just sit by it a moment?',
      'Slow-burn oil for your lamps: the beetle walks further on the same Glow.',
      'A long wick lets the sac hold more light. Lovely, lovely light.',
      'I promise I only nibble the old lamps.'] },
    { id: 'tansy', name: 'Tansy', kind: 'spirit', color: 0xffb3d9, lines: [
      'Welcome to the burrow! Every critter here hatched under a mushroom, and every one wants a spirit of its own.',
      'A pet tags along wherever you go: round town, about the cafe, even out in the forest.',
      "Pets don't fetch or carry or fight. They are very, very good at keeping you company.",
      'The pillpup rolls up into a ball when it has to hurry. Nobody taught it that.',
      'The emberkin is a spark from an old lantern. It likes to circle somewhere warm, like your head.',
      'Your family shares its pets, so everyone can take the same one along. No squabbling!'] },
    // townsfolk out and about
    { id: 'steep', name: 'Old Steep', kind: 'drifter', at: [15.4, 8.2], lines: [
      'Sit a while. The forest can wait a cup.',
      'They say the spirits deeper in the woods want stranger drinks each night.',
      'When the Glow runs low, rest in a hollow. Even beetles need a nap.',
      'I drifted here forty winters ago and never drifted off again.'] },
    { id: 'pip', name: 'Pip', kind: 'hopper', route: [[-4, -4], [4, -4], [5, 4], [-4, 5]], speed: 3.4, wait: 0.4, lines: [
      'Tag! You are it!',
      'Bet you cannot hop as high as me.',
      'Skip says the well is bottomless. I dropped a pebble in. Still waiting.',
      'When I grow up I want to ride on the cafe beetle!'] },
    { id: 'skip', name: 'Skip', kind: 'hopper', route: [[4, 5], [-4, 5], [-4, -4], [4, -4]], speed: 3.2, wait: 0.6, lines: [
      'Pip is it. Shh, do not tell!',
      'The well is bottomless. Pip does not believe me.',
      'Your spirit has a nice flame. Can I touch it? Ow. Warm.'] },
    { id: 'stilts', name: 'Stilts', kind: 'strider', route: [[-1, -10], [8, -9.5], [15, -7], [8, -9.5]], speed: 1.6, wait: 2.5, lines: [
      'From up here I can see your cafe parked at the gate.',
      'Tall folk like me cannot reach a cafe window. Toss a drink our way.',
      'Mind your step. Everything down there is so small.'] },
    { id: 'nib', name: 'Nib', kind: 'inchling', route: [[14.5, 3], [13.5, -9.5], [9, -4]], speed: 1.1, wait: 3, lines: [
      'Auntie Loop is my aunt. She says I wriggle too much to knit.',
      'Have you been north of the square? Nothing there yet but trees.',
      'Inch by inch, that is how I go.'] },
    { id: 'puff', name: 'Puff', kind: 'spirit', color: 0x9ff5e6, route: [[-6, 4.5], [-9, -3], [-1, -10], [5, -16], [6, -6]], speed: 1.8, wait: 2, lines: [
      'Pebbles, pebbles, the shops all want pebbles.',
      'Every spirit you serve till it is full leaves you a pebble.',
      'Clearing a wave pays pebbles too. Saving Glow for the trip pays more when you arrive.'] },
  ],
};
