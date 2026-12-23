// Favours and seats (the unified design's "Patrons that link", Moss 2026-12-20: "patron favours, new kinds OK").
// Each patron kind has a best seat and a favour (content/patrons.js seat, favour). A patron is delighted by a
// three-star bottle at the Bar, by being served full from its best seat away from the Bar, or (a regular) by its
// favourite garnish; then it does its favour for the family, once. Each favour helps a different seat, so a good serve
// reaches the people outside. Rules in sim/favours.js; numbers are first guesses for playtests.
//
//   seats     the places a person plays from, in the seat colours every screen uses (no icons on the map: Moss
//             2026-12-20): inside (the Bar and the launcher) pink, ground (the Beast and the Waiter) orange, air (the
//             Bird and the Kite) lilac, and the Steer, who drives; icon: its picture in the guide and the viewer
//   seatTip   x the tip for a serve from the kind's best seat. The Bar's own stars are its bonus (content/bar.js tip),
//             so the Bar is left out; away from it, a kind served the way it likes best tips more
//   favourite regulars: a bottle at the Bar garnished with the regular's favourite garnish (content/serve.js cast
//             topping) delights it, stars or not
//   list      the favours: id, the seat it helps, its picture (game/icons.js), and its numbers:
//     stay    the plain spirit stays on its stool `times` as long, trickling Glow (sim/linger.js)
//     fog     a Drifter lights the fog `r` round the cafe on the Map
//     fetch   a Hopper fetches one ripe plant of its home garnish, within `r` of the cafe, to the pantry
//     sweep   an Inchling sweeps away the nearest set boobytrap within `r` of the cafe (sim/traps.js)
//     guard   a Pillbug knight keeps watch: the next feral that comes within `r` of the cafe gets rolled at and stunned
//             for `stun` s and calmed by `calm`; up to `max` guards wait at once, each one for `time` s
//     pods    a Strider shows the next swarm nest on the Map: the fog lifts `r` round it, pods and all (sim/waves.js)
//     dust    a Duskwing rider drops `n` Starmoth dust in the pantry (pebbles instead when it is full)
export const FAVOURS = {
  seats: {
    bar: { name: 'Bar', icon: 'bar', css: '#ff6f91', color: 0xff6f91, side: 'inside' },
    launch: { name: 'Launcher', icon: 'launch', css: '#ff6f91', color: 0xff6f91, side: 'inside' },
    ground: { name: 'Ground', icon: 'beast', css: '#ffb36b', color: 0xffb36b, side: 'ground' },
    air: { name: 'Air', icon: 'overseer', css: '#c49bff', color: 0xc49bff, side: 'air' },
    steer: { name: 'Steer', icon: 'steer', css: '#7fe0d0', color: 0x7fe0d0, side: 'steer' },
  },
  seatTip: { launch: 1.25, ground: 1.25, air: 1.25 },
  favourite: true,
  list: {
    stay: { seat: 'bar', icon: 'rest', name: 'Stays a while', times: 2 },
    fog: { seat: 'steer', icon: 'map', name: 'Lights the fog', r: 30 },
    fetch: { seat: 'bar', icon: 'pantry', name: 'Fetches a plant', r: 60 },
    sweep: { seat: 'ground', icon: 'trap', name: 'Sweeps a trap', r: 40 },
    guard: { seat: 'launch', icon: 'shell', name: 'Guards the cafe', r: 9, stun: 4, calm: 40, max: 3, time: 120 },
    pods: { seat: 'air', icon: 'wave', name: 'Shows the next nest', r: 6 },
    dust: { seat: 'bar', icon: 'starmoth', name: 'Drops Starmoth dust', n: 1, pebbles: 2 },
  },
};
