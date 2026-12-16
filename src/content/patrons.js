// Patron types: the forest spirits who visit the cafe. Each one is the base ink spirit (art/ink.js) adapted to its
// nature, with its own way of moving, temperament, tactics and tastes. The stronger ones wear a form augmentation:
// a line-frame suit the spirit rides or hides in, like the player's avatars (Moss, 2026-12-15).
// Plain data: the art lives in art/patrons.js (makePatron(kind)); the sim does not spawn these yet, so the numbers
// below are first guesses for when it does.
//
//   tier       common | augmented | boss
//   move       how it gets about: float, hop, stilts, inch, roll, fly, stomp; speed in spirit units a second
//   tastes     weight per drink id (0 = refuses it); the first highest is its favourite and its outline colour
//   servings   drinks it needs before it is content
//   patience   seconds it waits before turning feral (or leaving, for the timid ones)
//   group      [min, max] it turns up in
//   tactics    what it does in play, in words
//   sim        the numbers src/sim/patrons.js plays it by: weight (how often it spawns, next to the plain patron's
//              balance.spirits.plainWeight), from (route progress 0..1 before it appears), pace (x the plain
//              patron's speeds), plus each kind's own tricks
export const PATRONS = [
  { id: 'drifter', name: 'Drifter', tier: 'common',
    blurb: 'A tall, slim wisp with no legs. It floats a little off the ground and trails three curls of smoke.',
    move: { kind: 'float', speed: 0.5 }, temper: 'timid',
    tastes: { dew: 3, white: 2, moss: 1, ember: 0 }, servings: 1, patience: 40, group: [3, 6],
    tactics: ['Drifts in loose schools that mill around the cafe.', 'Never turns feral: if it waits too long it just fades away, and the cafe loses the sale.', 'An Ember splash startles it off.'],
    sim: { weight: 4, from: 0, pace: 0.8, hover: 0.5 } },
  { id: 'hopper', name: 'Hopper', tier: 'common',
    blurb: 'Squat and crackly, all licks. Two big folded hind legs like a cricket, two little front ones. It only ever moves in hops.',
    move: { kind: 'hop', speed: 1.6, hop: 1.1 }, temper: 'twitchy',
    tastes: { ember: 4, white: 1, moss: 1, dew: 0 }, servings: 1, patience: 14, group: [2, 4],
    tactics: ['Hops the queue: it lands near the front of the line.', 'When feral it leaps onto the shell and rattles about until hit.', 'Hard to hit mid-hop; easy while it crouches between hops.'],
    sim: { weight: 3, from: 0, pace: 1.3, crouch: 0.3, air: 0.45 } },
  { id: 'strider', name: 'Strider', tier: 'common',
    blurb: 'A small, neat flame carried high on six long stilt legs with knees above its head.',
    move: { kind: 'stilts', speed: 0.7 }, temper: 'aloof',
    tastes: { moss: 3, dew: 2, ember: 1, white: 0 }, servings: 1, patience: 30, group: [1, 2],
    tactics: ['Keeps its distance from crowds and steps right over the queue.', 'Too tall for the serving window: only the launcher can reach it.', 'A snob: it refuses the basic White brew.'],
    sim: { weight: 2, from: 0.05, pace: 0.9, standOff: 8, needs: 'launch' } },   // needs: a station it can only be served from; it stays away while that station is locked (a larva has no launcher)
  { id: 'inchling', name: 'Inchling', tier: 'common',
    blurb: 'Four little flames in a row that move like an inchworm: the arch rolls from tail to head. Only the head has a mind eye.',
    move: { kind: 'inch', speed: 0.35, segments: 4 }, temper: 'stubborn',
    tastes: { dew: 3, moss: 2, white: 1, ember: 1 }, servings: 4, patience: 60, group: [1, 2],
    tactics: ['Each segment wants its own drink, so it takes a while to fill.', 'Fills several places in the queue.', 'When feral it clings to a beetle leg and slows the cafe down.'],
    sim: { weight: 1.5, from: 0.1, pace: 0.5, queueSlots: 2, clingSlow: 0.35 } },
  { id: 'pillbug', name: 'Pillbug knight', tier: 'augmented', augment: 'shell',
    blurb: 'A spirit wearing a banded pillbug shell, its flame poking out the front as the head. Scared, it curls into an armoured ball and rolls.',
    move: { kind: 'roll', speed: 0.8, rollSpeed: 3.5 }, temper: 'guarded',
    tastes: { ember: 3, white: 2, moss: 1, dew: 0 }, servings: 2, patience: 25, group: [1, 3],
    tactics: ['The shell turns aside drinks from behind or above: serve it from the front.', 'A miss makes it curl up for a few seconds.', 'When feral it rolls at the cafe and rams a leg.'],
    sim: { weight: 1.2, from: 0.15, pace: 0.9, curl: 3, rollPace: 1.6, ramHit: 1.5, bounce: 4 } },
  { id: 'duskwing', name: 'Duskwing rider', tier: 'augmented', augment: 'moth',
    blurb: 'A spirit riding a big line-frame moth with dusty wings and feathered antennae. It circles the lights and swoops.',
    move: { kind: 'fly', speed: 1.4, altitude: 1.6 }, temper: 'greedy',
    tastes: { dew: 3, white: 2, ember: 1, moss: 0 }, servings: 2, patience: 20, group: [1, 2],
    tactics: ['Drawn to the cafe lights: while craving it slowly drains Glow if it circles close.', 'Snatches launched drinks meant for others out of the air.', 'Only the launcher can serve it while it flies; it lands to queue when the cafe is open.'],
    sim: { weight: 1, from: 0.25, pace: 1.3, altitude: 2.6, circle: 7, lightRadius: 14, glowDrain: 0.3, snatch: 2.6 } },
  { id: 'hollow', name: 'Old Hollow', tier: 'boss', augment: 'stump',
    blurb: 'An old spirit living inside a hollow stump that walks on four root legs, moss and twigs on its crown. Its flame rises out of the top.',
    move: { kind: 'stomp', speed: 0.3 }, temper: 'grumpy',
    tastes: { moss: 4, ember: 2, dew: 1, white: 0 }, servings: 5, patience: 90, group: [1, 1],
    tactics: ['A big order: five drinks, mostly Moss.', 'Others follow it in: patrons near it wait longer while it is content.', 'Its stomp shakes the cafe so bots stumble, and when it turns feral the frenzy spreads far.'],
    sim: { weight: 0, boss: { at: 0.5, ahead: 38 }, pace: 0.45, calmRadius: 12, calmPatience: 0.5, stompRadius: 16, stompNeed: 25, stumble: 2.5 } },
  // the two bosses below are run by src/sim/bosses.js (numbers in content/bosses.js), not by the patron state machine
  { id: 'thornback', name: 'Thornback', tier: 'boss', augment: 'bramble',
    blurb: 'A giant centipede of bramble segments. Every segment is a flame in a collar of thorns, and the head wears a crown of them.',
    move: { kind: 'crawl', speed: 1.7, segments: 6 }, temper: 'prickly',
    tastes: { ember: 2, dew: 2, moss: 2, white: 1 }, servings: 7, patience: 90, group: [1, 1],
    tactics: ['Coils round the cafe so it can\'t walk, and squeezes Glow out of it.', 'Each segment wants its own drink, thrown from the launcher; the head wants an Ember with Thornrose on it.', 'The Waiter\'s mace trims a segment\'s thorns: the whole body flinches still, and a Thornrose sprig drops for the Beast.', 'Left too long, the hungry segments split off as feral thornlings.'],
    sim: { weight: 0, needs: 'launch' } },
  { id: 'matriarch', name: 'Lantern Matriarch', tier: 'boss', augment: 'moth',
    blurb: 'A huge moth carrying a glowing lantern hive under her body, circled by Duskwing riders.',
    move: { kind: 'fly', speed: 4, altitude: 2.2 }, temper: 'proud',
    tastes: { dew: 4, white: 0, ember: 0, moss: 0 }, servings: 3, patience: 140, group: [1, 1],
    tactics: ['Circles the cafe high up, drinking from its lights. Shut up or rest to keep her further out.', 'Only reachable when she dives: hit her with a Dew while the pantry holds Starmoth dust.', 'Her Duskwing riders drop Starmoth dust when served full.', 'Kept waiting, she settles on the shell and drinks hard until shooed off.'],
    sim: { weight: 0, needs: 'launch' } },
];
export const PATRON_IDS = PATRONS.map(p => p.id);
