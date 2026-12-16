// Where this device keeps its player's spirit style (content/spirit-style.js) and the styles kept in the maker's
// wardrobe. localStorage, so the spirit maker page and the game share it when they are served from the same site
// (potioncooks.com/spirit and /play), and the maker inside the game always does.
import { decodeStyle, encodeStyle, STYLE_DEFAULT, cleanName } from '../content/spirit-style.js';

const KEY = 'potion-cooks.spirit', KEPT = 'potion-cooks.spirit.kept', NAME = 'potion-cooks.name';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

// this device's style code (the starter look when nothing is saved yet)
export function savedStyleCode() { const c = get(KEY); return c && decodeStyle(c) ? c : encodeStyle(STYLE_DEFAULT); }
export const hasSavedStyle = () => !!(get(KEY) && decodeStyle(get(KEY)));
export function saveStyleCode(code) { return decodeStyle(code) ? put(KEY, code) : false; }
// the wardrobe: up to 12 kept codes, newest first
export function keptStyles() { try { const a = JSON.parse(get(KEPT) || '[]'); return Array.isArray(a) ? a.filter(c => decodeStyle(c)).slice(0, 12) : []; } catch { return []; } }
export function setKeptStyles(list) { return put(KEPT, JSON.stringify(list.slice(0, 12))); }
// this device's player name ('' until they type one)
export const savedName = () => cleanName(get(NAME) || '');
export const saveName = name => put(NAME, cleanName(name));
