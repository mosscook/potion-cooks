// The live 3D models the Learn guide can show (drawn by models.js, which loads three.js only when a page has one).
// Pure data, so Node tests can check every {{model id}} a page asks for. Id -> what it shows (its alt text).
// Add a model: a line here and a builder in MODELS in models.js (the browser test builds every id listed here).
import { CONTENT } from '../content/index.js';

const C = CONTENT;   // plants: every ingredient that grows (a gift has no plant; art/plants.js PLANT_IDS)
export const MODEL_NAMES = {
  beetle: 'The Cozy cafe beetle walking, with spirits at the helm, the launcher and the counter',
  'beetle-open': 'The Cozy cafe beetle parked with its cafe open and the hatch down',
  larva: 'The larva cafe: a soft segmented grub with a Glow sac on its tail',
  cabin: 'Inside the beetle: every station with spirits and bots at work',
  spirit: 'A plain ink spirit',
  patrons: 'Every patron kind in a line',
  bosses: 'Thornback the bramble centipede and the Lantern Matriarch moth side by side',
  ...Object.fromEntries(C.patrons.map(p => ['patron:' + p.id, `A ${p.name} patron`])),
  bottles: 'The four potion bottles',
  ...Object.fromEntries([...C.drinks, C.white].map(d => ['bottle:' + d.id, `A bottle of ${d.name}`])),
  ...Object.fromEntries(C.bots.map(b => ['golem:' + b.id, `The ${b.name}, a stone golem bot`])),
  ...Object.fromEntries(C.ingredients.filter(g => g.habitat !== 'gift').map(g => ['plant:' + g.id, `A ripe ${g.name} plant`])),
  caches: 'The three energy caches: a glowing shrub, a hanging hive and a cracked stone',
  traps: 'The three boobytraps: a Tangleroot in the leaf litter, a Tripsilk thread between two twigs and a spiky Burrshot pod',
  beast: 'The Beast avatar with its cargo pack',
  waiter: 'The Waiter avatar with its mace and brew tank',
  overseer: 'The Bird: an owl with big paper feathers and one long streamer tail, its four winged seeds round it',
  kite: 'A spirit flying as a diamond kite on its string, with a tail of bows',
  'tower:kettle': 'A Kettle tower, opening from its winged seed',
  'tower:net': 'A Net tower, opening from its winged seed',
  'tower:beacon': 'A Beacon tower and its beam of light',
  'tower:scout': 'A Scout: a lamp on wings',
  sky: 'The three sky treasures: a dandelion puff of Glow, a maple seed with a pebble and a bottle of brew in a bubble',
  mines: 'A floating thistle mine on its crown of down, and one of the Bird\'s bottles of white brew',
  tracks: 'A trail of three-toed burrower prints winding to the mound of its buried stash',
  trinkets: 'Every trinket: a moon marble, a copper button, dew spectacles, a cork bobber, a silver bell, a snail horn, an acorn key, a moth-silk scarf and a star seed',
  pets: `Every pet at Tansy's pet burrow in a line: ${C.balance.pets.list.map(p => 'a ' + p.name.toLowerCase()).join(', ')}`,
  ...Object.fromEntries(C.balance.pets.list.map(p => ['pet:' + p.id, `A ${p.name.toLowerCase()} pet: ${p.what}`])),
  traveller: 'Tink the inchling traveller at a camp beside the path, a lantern on a crooked stick, a copper button turning over its head',
  shadow: 'A shadow spirit on patrol',
  'bramble-heart': 'A bramble heart in its thorny cradle',
  lobby: 'The practice lobby stations: the start pad ringed with lamp stones counting down, and the wardrobe mirror',
  glade: 'The Lantern Glade: a ring of lantern mushrooms round the start, a root gate hung with lanterns, the glow spring and a log bench',
  nest: 'A swarm nest: a dark mound ringed with thorny stalks, its pods showing the next wave, one egg per spirit in the colour of the drink it will want',
  logo: 'The Potion Cooks logo',
};
export const MODEL_IDS = Object.keys(MODEL_NAMES);
// the two bosses too big for the patron line-up (they get their own 'bosses' model)
export const BIG_BOSSES = ['thornback', 'matriarch'];
