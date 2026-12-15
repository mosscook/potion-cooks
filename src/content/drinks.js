// Drinks the cafe brews. A spirit "wants" one of these by its index (0, 1, 2), and its outline is the drink's colour.
// Each drink has its own brewing mini game (see balance.js > brew). Plain data: no functions, JSON-compatible.
export const DRINKS = [
  { id: 'ember', name: 'Ember', color: 0xff8a3d, css: '#ff8a3d', game: 'stir' },
  { id: 'dew', name: 'Dew', color: 0x5cc8ff, css: '#5cc8ff', game: 'pour' },
  { id: 'moss', name: 'Moss', color: 0x8be36b, css: '#8be36b', game: 'pick' },
];
// The launcher's basic white brew (Moss, 2026-12-15): always loaded, no rack or brewing needed, costs a little
// Glow per shot, and any spirit is satisfied after enough white hits (balance.launch.white). Its ammo index is 3.
export const WHITE = { id: 'white', name: 'White', color: 0xf2efe6, css: '#f2efe6' };
export const WHITE_AMMO = 3;
// outline colour of a spirit that went feral
export const FERAL = 0x8a5ab0;
