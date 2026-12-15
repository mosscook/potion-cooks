// Stations on the deck inside the beetle. x/z are deck coordinates (the deck is an ellipse 6 wide, 9 long; +z is the bow).
// A player stands on a pad and enters the station to work it. Only one player can work a station at a time.
export const DECK_STATIONS = [
  { id: 'steer', name: 'Steer', x: 0, z: 6.6, color: 0x7fe0d0, hint: 'Drag on the left to walk the beetle, use the right stick to look around. Leave to return to the deck.' },
  { id: 'launch', name: 'Launch', x: 0, z: 1.4, color: 0xff6f91, hint: 'Tap a spirit outside to lob a drink. White is always loaded; three white hits fill any spirit. The right stick or A/D swivels the view.' },
  { id: 'counter', name: 'Counter', x: -4.3, z: -0.6, color: 0xffc070, hint: 'Hand the matching drink to spirits at the window. The beetle stops and opens the cafe; you can serve once it is open.' },
  { id: 'brew', name: 'Brew', x: 3.6, z: -3.4, color: 0xc49bff, hint: 'Pick a drink. Each one brews with its own little game.' },
  { id: 'automate', name: 'Automate', x: -2.8, z: -6.0, color: 0x9fb4ff, hint: 'Bots work stations for you, but cost Glow to run.' },
];
