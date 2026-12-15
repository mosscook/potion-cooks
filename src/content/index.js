// All game content in one object. The sim takes this as an argument, so tests (and later a server)
// can run with other numbers without touching code.
import { DRINKS, FERAL } from './drinks.js';
import { DECK_STATIONS } from './stations.js';
import { BOTS } from './bots.js';
import { BALANCE } from './balance.js';
import { ROUTE } from './route.js';
import { LOOKS } from './looks.js';
import { BEETLE_STYLES } from './beetles.js';
import { AVATARS } from './avatars.js';

export { DRINKS, FERAL, DECK_STATIONS, BOTS, BALANCE, ROUTE, LOOKS, BEETLE_STYLES, AVATARS };
export const CONTENT = { drinks: DRINKS, feral: FERAL, stations: DECK_STATIONS, bots: BOTS, balance: BALANCE, route: ROUTE, looks: LOOKS, beetles: BEETLE_STYLES, avatars: AVATARS };
