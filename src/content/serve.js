// Serving at the Counter (Moss, 2026-12-16: "the counter/server experience is a bit lackluster... make it better and
// more significant", then "Let's do them all!"). Four parts, all first guesses:
//
//   ORDERS (sim/orders.js): the Counter worker taps a patron in line to take its order, and a ticket clips onto the
//   rail by the cauldron, where the Brewer sees it. Some orders are special requests: a drink topped with an
//   ingredient from the pantry (foraged by the Beast), or the Old Hollow's long order. Handing a bottle to a patron
//   (drag it onto them) is the proper way to serve; each kind takes it its own way. Serving the right drinks in a row
//   builds a streak; the bell calms the whole line; a taster sip buys one patron time.
//     rail: tickets at once · patience: seconds a patron's patience goes up when its order is taken · ticket: extra
//     tip for serving a ticketed patron · handed: extra tip for handing it over (drag) instead of a button · catch:
//     extra tip for handing a Hopper its drink mid-hop · wrongPatience: patience lost when handed the wrong drink
//     special: chance an order is a special request, by patron kind (spirit = the plain patron); tip: x the tip when
//       it comes with its topping; growth, pebbles: extra on top; toppings: what each kind likes on top (ingredient ids)
//     streak: window (seconds a streak waits for the next serve), tipPer (extra tip per step), max (steps that count)
//     bell: cooldown, patience (seconds added to everyone waiting; patrons sipping on the shell climb back down)
//     taster: glow (cost), once per patron; patience back to full
//     shy: a Pillbug in line curls up now and then (chance a second, seconds): curled, it won't take a drink
export const ORDERS = {
  rail: 6, patience: 8, ticket: 4, handed: 2, catch: 4, wrongPatience: 4,
  special: {
    chance: { spirit: 0.15, drifter: 0.3, hopper: 0.3, inchling: 0.35, pillbug: 0.45, duskwing: 0.45, hollow: 1 },
    tip: 2, growth: 2, pebbles: 1,
    toppings: {
      spirit: ['emberberry', 'dewdrop', 'mossbulb'], drifter: ['moonpetal'], hopper: ['puffcap'], inchling: ['ambersap'],
      pillbug: ['mossbulb', 'ambersap'], duskwing: ['moonpetal', 'starmoth'], hollow: ['ambersap', 'thornrose'], strider: ['thornrose'],
    },
  },
  streak: { window: 22, tipPer: 1, max: 8 },
  bell: { cooldown: 35, patience: 10 },
  taster: { glow: 1 },
  shy: { chance: 0.06, curl: 1.8 },
};

// Regulars (sim/regulars.js): patrons with names who come back run after run for "the usual". The family's save
// remembers how often each one has been served. Served full, a regular tells a rumour about what lies ahead (the Map
// uncovers it and shows a pin), and on every giftEvery-th visit leaves a gift (Starmoth dust, or pebbles when the
// pantry is full).
//   first, every: seconds before the first regular and between them · ahead: how far ahead of the cafe one turns up
//   perRun: regulars at most in one run · rumour: [near, far] how far ahead a rumour can be about, reveal: radius the
//   Map uncovers there · pins: rumours on the Map at once · giftEvery, gift (ingredient id), giftPebbles
//   cast: who they are (kind from content/patrons.js, usual: drink id, topping: ingredient id)
export const REGULARS = {
  first: 35, every: [70, 110], ahead: [26, 40], perRun: 3,
  rumour: [25, 150], reveal: 12, pins: 6,
  giftEvery: 2, gift: 'starmoth', giftPebbles: 3,
  cast: [
    { name: 'Pip', kind: 'hopper', usual: 'ember', topping: 'puffcap' },
    { name: 'Wisp', kind: 'drifter', usual: 'dew', topping: 'moonpetal' },
    { name: 'Old Fen', kind: 'pillbug', usual: 'moss', topping: 'mossbulb' },
    { name: 'Tansy', kind: 'spirit', usual: 'ember', topping: 'emberberry' },
    { name: 'Mothmother', kind: 'duskwing', usual: 'dew', topping: 'moonpetal' },
    { name: 'Inky', kind: 'inchling', usual: 'moss', topping: 'ambersap' },
    { name: 'Sorrel', kind: 'spirit', usual: 'dew', topping: 'dewdrop' },
    { name: 'Bramble', kind: 'hopper', usual: 'moss', topping: 'puffcap' },
  ],
};

// Lingering guests (sim/linger.js): a patron served full at the window while the cafe is open stays a while on a
// stool. Its warm glow trickles a little Glow into the sac and calms ferals that come close.
//   time: seconds it stays · seats: stools (beetle-local [along, out], as the world view places them) · glowPerSec:
//   Glow each guest brings in · calmRadius, calmPerSec: ferals this close to the cafe calm this much faster (per guest)
//   skip: kinds too big or restless to sit
export const LINGER = {
  time: 14, glowPerSec: 0.12, calmRadius: 11, calmPerSec: 6, seatY: 0.7,
  seats: [[-4.4, 3.8], [-4.1, 5.1], [-3.8, 6.4]],
  skip: ['hollow', 'strider', 'duskwing'],
};
