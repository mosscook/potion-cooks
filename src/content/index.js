// All game content in one object. The sim takes this as an argument, so tests (and later a server)
// can run with other numbers without touching code.
import { DRINKS, FERAL, WHITE, WHITE_AMMO } from './drinks.js';
import { DECK_STATIONS } from './stations.js';
import { BOTS } from './bots.js';
import { BALANCE } from './balance.js';
import { ROUTE } from './route.js';
import { LOOKS } from './looks.js';
import { BEETLE_STYLES } from './beetles.js';
import { AVATARS } from './avatars.js';
import { PATRONS, PLAIN_PATRON, BROOD } from './patrons.js';
import { INGREDIENTS } from './ingredients.js';
import { EVOLUTIONS, BRANCHES, STAGES } from './evolutions.js';
import { ROADS } from './roads.js';

export { DRINKS, FERAL, WHITE, WHITE_AMMO, DECK_STATIONS, BOTS, BALANCE, ROUTE, LOOKS, BEETLE_STYLES, AVATARS, PATRONS, PLAIN_PATRON, BROOD, INGREDIENTS, EVOLUTIONS, BRANCHES, STAGES };
export const CONTENT = { drinks: DRINKS, white: WHITE, whiteAmmo: WHITE_AMMO, feral: FERAL, stations: DECK_STATIONS, bots: BOTS, balance: BALANCE, route: ROUTE, looks: LOOKS, beetles: BEETLE_STYLES, avatars: AVATARS, patrons: PATRONS, plainPatron: PLAIN_PATRON, brood: BROOD, ingredients: INGREDIENTS, evolutions: EVOLUTIONS, branches: BRANCHES, stages: STAGES, roads: ROADS };
