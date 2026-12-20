// Ingredients: what the Beast forages and the cafe brews with (Moss, 2026-12-16; design in the plan doc's Loop design tab).
// Each one grows in a habitat, is ripe in a window of the night, regrows after a gentle harvest, and adds a trait to a
// brew. Plain data: the rules live in src/sim/forage.js, the art in src/art/plants.js. Numbers are first guesses.
//
//   drink     the drink id it brews into (a matching ingredient makes the batch one bigger), or null for add-ins
//   trait     what it adds to a brew as a garnish at the Bar: the moods it fixes (content/bar.js moods)
//   nature    warm, cool or any: how it serves the drink (unified design, Moss 2026-12-20: the garnish's nature takes the
//             place of the hot and iced buttons). A chilly patron wants a warm garnish, a toasty one a cool one. Every
//             mood has at least one warm and one cool fix (test/sim/bar.test.js checks it)
//   habitat   where it grows: sand (sand edges and sun-warmed rocks), creek (banks and low wet hollows), rock (against
//             boulders), clearing (open ground away from rocks), log (the log bridge and big border roots), high (on
//             top of the tall stumps and crags only the Beast can scramble up, route.perches), bramble (bramble
//             patches: deep inside the mazes, where the shadow spirits sleep), fern (the fern beds, route.ferns, most of
//             them in the Fernwood before the town), gift (only dropped by served spirits, later)
//   ripe      [from, to] as a share of the night (0 dusk .. 1 small hours), see balance.forage.night
//   moonlit   only ripe while a moonbeam rests on it
//   regrow    seconds a gently picked plant takes to grow back
//   count     how many grow along the route
//   harvest   the harvest mini game it will use (tug, dig, shake, pop); every harvest is a single tap until those land
// New ones go at the end (the pantry and packs hold ingredients by their place in this list). Moss 2026-12-19: "add
// more foraging items": Firecress, Fiddlehead, Dozy poppy and Bramblenut.
export const INGREDIENTS = [
  { id: 'emberberry', name: 'Emberberry', color: 0xff7a3a, css: '#ff7a3a', drink: 'ember', trait: 'warm', nature: 'warm',
    habitat: 'sand', ripe: [0, 0.6], regrow: 75, count: 10, harvest: 'tug' },
  { id: 'dewdrop', name: 'Dewdrop', color: 0x7fd8ff, css: '#7fd8ff', drink: 'dew', trait: 'calm', nature: 'cool',
    habitat: 'creek', ripe: [0.3, 1], regrow: 60, count: 10, harvest: 'shake' },
  { id: 'mossbulb', name: 'Mossbulb', color: 0x8be36b, css: '#8be36b', drink: 'moss', trait: 'hearty', nature: 'warm',
    habitat: 'rock', ripe: [0, 1], regrow: 120, count: 10, harvest: 'dig' },
  { id: 'moonpetal', name: 'Moonpetal', color: 0xe6dcff, css: '#e6dcff', drink: null, trait: 'bright', nature: 'cool',
    habitat: 'clearing', ripe: [0, 1], moonlit: true, regrow: 90, count: 6, harvest: 'tug' },
  { id: 'puffcap', name: 'Puffcap', color: 0xd9a6ff, css: '#d9a6ff', drink: null, trait: 'fizz', nature: 'cool',
    habitat: 'clearing', ripe: [0.25, 0.75], regrow: 80, count: 6, harvest: 'pop' },
  { id: 'ambersap', name: 'Amber sap', color: 0xffc45a, css: '#ffc45a', drink: null, trait: 'thick', nature: 'cool',
    habitat: 'log', ripe: [0, 1], regrow: 150, count: 5, harvest: 'shake' },
  { id: 'thornrose', name: 'Thornrose', color: 0xff5a8a, css: '#ff5a8a', drink: null, trait: 'sharp', nature: 'any',
    habitat: 'high', ripe: [0, 1], regrow: 180, count: 6, harvest: 'tug', rare: true },   // up where only the Beast goes
  { id: 'starmoth', name: 'Starmoth dust', color: 0xfff2a8, css: '#fff2a8', drink: null, trait: 'glimmer', nature: 'any',
    habitat: 'gift', ripe: [0, 1], regrow: 0, count: 0, harvest: null, rare: true },
  { id: 'firecress', name: 'Firecress', color: 0xff4f4f, css: '#ff4f4f', drink: 'ember', trait: 'spicy', nature: 'warm',
    habitat: 'creek', ripe: [0, 0.7], regrow: 70, count: 6, harvest: 'tug' },          // peppery red cress on the creek banks
  { id: 'fiddlehead', name: 'Fiddlehead', color: 0x4fe8c0, css: '#4fe8c0', drink: 'moss', trait: 'fresh', nature: 'cool',
    habitat: 'fern', ripe: [0, 0.55], regrow: 85, count: 9, harvest: 'tug' },          // curled fern tips: pick before they unroll
  { id: 'dozypoppy', name: 'Dozy poppy', color: 0x7f8cff, css: '#7f8cff', drink: 'dew', trait: 'sleepy', nature: 'warm',
    habitat: 'clearing', ripe: [0.45, 1], regrow: 100, count: 7, harvest: 'pop' },     // nods open only late in the night
  { id: 'bramblenut', name: 'Bramblenut', color: 0xd09a5c, css: '#d09a5c', drink: null, trait: 'crunchy', nature: 'warm',
    habitat: 'bramble', ripe: [0, 1], regrow: 140, count: 10, harvest: 'shake', rare: true },   // deep in the thickets, by the shadows
];
export const INGREDIENT_IDS = INGREDIENTS.map(g => g.id);
export const HABITATS = ['sand', 'creek', 'rock', 'clearing', 'log', 'high', 'bramble', 'fern', 'gift'];
