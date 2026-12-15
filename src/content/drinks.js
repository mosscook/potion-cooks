// Drinks the cafe brews. A spirit "wants" one of these by its index (0, 1, 2), and its outline is the drink's colour.
// Each drink has its own brewing mini game (see balance.js > brew). Plain data: no functions, JSON-compatible.
export const DRINKS = [
  { id: 'ember', name: 'Ember', color: 0xff8a3d, css: '#ff8a3d', game: 'stir' },
  { id: 'dew', name: 'Dew', color: 0x5cc8ff, css: '#5cc8ff', game: 'pour' },
  { id: 'moss', name: 'Moss', color: 0x8be36b, css: '#8be36b', game: 'pick' },
];
// outline colour of a spirit that went feral
export const FERAL = 0x8a5ab0;
