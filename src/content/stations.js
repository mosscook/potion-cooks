// Stations on the deck inside the beetle. x/z are deck coordinates (the cabin is an ellipse 7 wide, 10 long, +z is the bow,
// -x the beetle's right side where the counter window is). Layout from the cabin overhaul (Moss, 2026-12-15): art/cabin.js.
// A player stands on a pad and enters the station to work it. Only one player can work a station at a time.
export const DECK_STATIONS = [
  { id: 'steer', name: 'Steer', x: 0, z: 7.6, color: 0x7fe0d0, hint: 'Drag on the left to walk the beetle, the right stick looks around. Keyboard: WASD drives and the mouse looks (click to lock it). Leave to return to the deck.' },
  { id: 'launch', name: 'Launch', x: 0, z: 2.2, color: 0xff6f91, hint: 'Tap a spirit outside to lob a drink. White is always loaded; three white hits fill any spirit. The right stick swivels the launcher left and right and tilts the view up and down (A/D and the arrow keys too).' },
  { id: 'counter', name: 'Counter', x: -4.6, z: 0, color: 0xffc070, hint: 'Hand the matching drink to spirits at the window. The beetle stops and opens the cafe; you can serve once it is open. The right stick looks around.' },
  { id: 'brew', name: 'Brew', x: 4.0, z: -1.4, color: 0xc49bff, hint: 'Pick a drink. Each one brews with its own little game.' },
  { id: 'automate', name: 'Automate', x: -3.4, z: -5.0, color: 0x9fb4ff, hint: 'Bots work stations for you, but cost Glow to run.' },
  // the hatch: step out as your avatar (the Beast) and roam outside; Leave brings you back in. Any number of players.
  { id: 'exit', name: 'Exit', x: 3.6, z: -5.6, color: 0x9fb4ff, multi: true, hint: 'Run outside as the Beast or the Waiter (pick above). Left stick runs, right stick looks. The Waiter energizes spirits with its mace and bow.' },
];
