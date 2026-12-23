// The Learn guide's table of contents: sections in reading order, each with its articles (slug, title, icon).
// An article's text is src/learn/pages/<slug>.md. Add a new article here and as a file; test/learn checks both.
// Icons are the game's own line icons (src/game/icons.js). The Worker reads this file too, for page titles.
export const SITE = {
  title: 'Potion Cooks Learn',
  repo: 'https://github.com/mosscook/potion-cooks',
  branch: 'main',
};

export const SECTIONS = [
  { id: 'start', title: 'Start here', icon: 'play', blurb: 'What the game is, your first night, playing as a family, controls.', pages: [
    ['welcome', 'Welcome to Potion Cooks', 'spirit'],
    ['first-night', 'Your first night', 'play'],
    ['practice-lobby', 'The practice lobby', 'practice'],
    ['the-run', 'How a run works', 'mushroom'],
    ['playing-together', 'Playing together', 'crew'],
    ['watching', 'Watching the family play', 'watch'],
    ['controls', 'Controls', 'keys'],
    ['home-screen', 'Play fullscreen on iPad', 'share'],
  ] },
  { id: 'cafe', title: 'The cafe', icon: 'beetle', blurb: 'The walking beetle cafe and every station inside it.', pages: [
    ['cafe-beetle', 'The cafe beetle', 'beetle'],
    ['stations', 'Stations at a glance', 'automate'],
    ['steer', 'Steer and rest', 'steer'],
    ['bar', 'The Bar (prototype)', 'bar'],
    ['counter', 'The Counter and cafe mode', 'counter'],
    ['serving', 'Serving: the rack, regulars, guests', 'served'],
    ['brewing', 'Brewing', 'brew'],
    ['launch', 'Launch', 'launch'],
    ['map-station', 'The Map', 'map'],
    ['kite', 'The Kite', 'kite'],
    ['bots', 'Bots', 'automate'],
  ] },
  { id: 'outside', title: 'Outside', icon: 'exit', blurb: 'Step out of the hatch as the Beast, the Waiter or the Bird.', pages: [
    ['avatars', 'Avatars and the Exit hatch', 'exit'],
    ['beast', 'The Beast', 'beast'],
    ['waiter', 'The Waiter', 'waiter'],
    ['overseer', 'The Bird and towers', 'overseer'],
  ] },
  { id: 'forest', title: 'The forest', icon: 'mushroom', blurb: 'The route, what grows on it, and what hides in it.', pages: [
    ['the-route', 'The route to Mushroom Hollow', 'mushroom'],
    ['town', 'Mushroom Hollow, the town', 'talk'],
    ['pets', 'Pets', 'pet'],
    ['roads', 'Roads and towns: the Mistfen and Dewmere', 'map'],
    ['foraging', 'Foraging and ingredients', 'pack'],
    ['high-places', 'High places', 'legs'],
    ['brambles', 'Bramble mazes', 'feral'],
    ['energy-caches', 'Shrubs, hives and cracked stones', 'glow'],
    ['tracks', 'Tracks and buried stashes', 'treasure'],
    ['traps', 'Boobytraps', 'trap'],
    ['quests', 'Travellers and trinkets', 'talk'],
  ] },
  { id: 'patrons', title: 'Patrons', icon: 'spirit', blurb: 'The forest spirits you serve: how they behave, every kind, swarm waves.', pages: [
    ['patrons', 'How patrons behave', 'crave'],
    ['patron-kinds', 'Patron kinds', 'spirit'],
    ['swarm-waves', 'Swarm waves', 'wave'],
    ['bosses', 'Bosses', 'feral'],
  ] },
  { id: 'growth', title: 'Glow and growth', icon: 'glow', blurb: 'The shared Glow meter, and how the cafe grows up over many runs.', pages: [
    ['glow', 'Glow', 'glow'],
    ['growth', 'Growth, molts and evolutions', 'grow'],
    ['levels', 'Spirit levels', 'spirit'],
    ['life-stages', 'Life stages: larva to beetle', 'rest'],
    ['pebbles', 'Pebbles and the family save', 'pebble'],
  ] },
  { id: 'strategy', title: 'Strategy', icon: 'bounty', blurb: 'Who does what, what to do when, and the money lessons hiding in the game.', pages: [
    ['family-roles', 'Family roles', 'crew'],
    ['tactics', 'Tips and tactics', 'bounty'],
    ['spending-and-saving', 'Spending and saving', 'savings'],
  ] },
  { id: 'style', title: 'Your spirit and the look', icon: 'spirit', blurb: 'Make your own spirit, and the art and sound of the world.', pages: [
    ['spirit-maker', 'Make your spirit', 'spirit'],
    ['the-look', 'The look', 'beetle'],
    ['sound', 'Sound', 'sound'],
  ] },
  { id: 'builders', title: 'For builders', icon: 'automate', blurb: 'How the code fits together, for the people and agents building the game.', pages: [
    ['how-its-built', 'How the game is built', 'automate'],
    ['adding-a-feature', 'Adding a feature', 'grow'],
    ['online-play', 'Online play', 'crew'],
    ['testing', 'Tests and the iPad budget', 'served'],
    ['workshop', 'Workshop pages', 'keys'],
    ['editing-this-guide', 'Editing this guide', 'pin'],
  ] },
  { id: 'project', title: 'The project', icon: 'clock', blurb: 'What changed, what comes next, and the words we use.', pages: [
    ['whats-new', "What's new", 'clock'],
    ['roadmap', 'Roadmap', 'map'],
    ['glossary', 'Glossary', 'pin'],
  ] },
];

// every article in reading order: { slug, title, icon, section }
export const PAGES = SECTIONS.flatMap(s => s.pages.map(([slug, title, icon]) => ({ slug, title, icon, section: s.id })));
export const pageOf = slug => PAGES.find(p => p.slug === slug);
export const sectionOf = id => SECTIONS.find(s => s.id === id);
