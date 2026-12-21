// Stations on the deck inside the beetle. x/z are deck coordinates (the cabin is an ellipse 7 wide, 10 long, +z is the bow,
// -x the beetle's right side where the counter window is). Layout from the cabin overhaul (Moss, 2026-12-15): art/cabin.js.
// A player stands on a pad and enters the station to work it. Only one player can work a station at a time.
export const DECK_STATIONS = [
  { id: 'steer', name: 'Steer', x: 0, z: 7.6, color: 0x7fe0d0 },
  { id: 'launch', name: 'Launch', x: 0, z: 2.2, color: 0xff6f91 },
  // the Bar (Moss, 2026-12-20; sim/bar.js): brew to order at the window, read the patron, slide the bottle down the bar.
  // It takes the Counter's place and the Brew nook's job, so those two have no pad on the deck (hidden): the sim
  // keeps them for the bots (the Servor at the window, the Brewor at its kettle) and for older saves and tests.
  { id: 'bar', name: 'Bar', x: -4.6, z: 0, color: 0xffb36b },
  { id: 'counter', name: 'Counter', x: -4.6, z: 0, color: 0xffc070, hidden: true },
  // the cauldron stands just right of the counter (Moss 2026-12-20: "swap brew with automate station to be to the right of
  // the counter"): the Bar's brew spot, a step from the window (sim/bar.js barSpot)
  { id: 'brew', name: 'Brew', x: -3.3, z: -3.4, color: 0xc49bff, hidden: true },
  { id: 'automate', name: 'Automate', x: 3.6, z: -2.4, color: 0x9fb4ff },
  // the hatch: step out as your avatar (the Beast) and roam outside; Leave brings you back in. Any number of players.
  { id: 'exit', name: 'Exit', x: 3.6, z: -5.6, color: 0x9fb4ff, multi: true },
  // the plan table in the middle of the room: the map of the route, fogged where nobody has been, and the markers
  // the Steer player follows one at a time (Moss, 2026-12-16). Any number of players can plan together.
  { id: 'map', name: 'Map', x: 0, z: -3.6, color: 0x8be36b, multi: true },
  // the kite reel by the front right wall: float up on a string tied to the cafe's back and look around, out of
  // everything's reach (Moss, 2026-12-16; sim/kite.js). Any number of players can fly a kite at once.
  { id: 'kite', name: 'Kite', x: -3.3, z: 4.5, color: 0xf4e27a, multi: true },
];
