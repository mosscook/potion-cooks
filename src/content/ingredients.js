// Ingredients: what the Beast forages and the cafe brews with (Moss, 2026-12-16; design in the plan doc's Loop design tab).
// Each one grows in a habitat, is ripe in a window of the night, regrows after a gentle harvest, and adds a trait to a
// brew. Plain data: the rules live in src/sim/forage.js, the art in src/art/plants.js. Numbers are first guesses.
//
//   drink     the drink id it brews into (a matching ingredient makes the batch one bigger), or null for add-ins
//   trait     what it will add to a brew once recipes land (warm, calm, hearty, bright, fizz, thick, sharp, glimmer)
//   habitat   where it grows: sand (sand edges and sun-warmed rocks), creek (banks and low wet hollows), rock (against
//             boulders), clearing (open ground away from rocks), log (the log bridge and big border roots), high (on
//             top of the tall stumps and crags only the Beast can scramble up, route.perches), bramble (bramble
//             patches, none yet), gift (only dropped by served spirits, later)
//   ripe      [from, to] as a share of the night (0 dusk .. 1 small hours), see balance.forage.night
//   moonlit   only ripe while a moonbeam rests on it
//   regrow    seconds a gently picked plant takes to grow back
//   count     how many grow along the route
//   harvest   the harvest mini game it will use (tug, dig, shake, pop); every harvest is a single tap until those land
export const INGREDIENTS = [
  { id: 'emberberry', name: 'Emberberry', color: 0xff7a3a, css: '#ff7a3a', drink: 'ember', trait: 'warm',
    habitat: 'sand', ripe: [0, 0.6], regrow: 75, count: 10, harvest: 'tug' },
  { id: 'dewdrop', name: 'Dewdrop', color: 0x7fd8ff, css: '#7fd8ff', drink: 'dew', trait: 'calm',
    habitat: 'creek', ripe: [0.3, 1], regrow: 60, count: 10, harvest: 'shake' },
  { id: 'mossbulb', name: 'Mossbulb', color: 0x8be36b, css: '#8be36b', drink: 'moss', trait: 'hearty',
    habitat: 'rock', ripe: [0, 1], regrow: 120, count: 10, harvest: 'dig' },
  { id: 'moonpetal', name: 'Moonpetal', color: 0xe6dcff, css: '#e6dcff', drink: null, trait: 'bright',
    habitat: 'clearing', ripe: [0, 1], moonlit: true, regrow: 90, count: 6, harvest: 'tug' },
  { id: 'puffcap', name: 'Puffcap', color: 0xd9a6ff, css: '#d9a6ff', drink: null, trait: 'fizz',
    habitat: 'clearing', ripe: [0.25, 0.75], regrow: 80, count: 6, harvest: 'pop' },
  { id: 'ambersap', name: 'Amber sap', color: 0xffc45a, css: '#ffc45a', drink: null, trait: 'thick',
    habitat: 'log', ripe: [0, 1], regrow: 150, count: 5, harvest: 'shake' },
  { id: 'thornrose', name: 'Thornrose', color: 0xff5a8a, css: '#ff5a8a', drink: null, trait: 'sharp',
    habitat: 'high', ripe: [0, 1], regrow: 180, count: 4, harvest: 'tug', rare: true },   // up where only the Beast goes
  { id: 'starmoth', name: 'Starmoth dust', color: 0xfff2a8, css: '#fff2a8', drink: null, trait: 'glimmer',
    habitat: 'gift', ripe: [0, 1], regrow: 0, count: 0, harvest: null, rare: true },
];
export const INGREDIENT_IDS = INGREDIENTS.map(g => g.id);
export const HABITATS = ['sand', 'creek', 'rock', 'clearing', 'log', 'high', 'bramble', 'gift'];
