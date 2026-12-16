// Solo play's copy of the family's save (sim/progress.js). Online, the room keeps the save on the server
// (worker/room.js); playing alone (?solo, or no server) keeps it in this browser instead.
import { cleanSave } from '../sim/index.js';

const KEY = 'potion-cooks.save';
export function loadSave(world) { try { return cleanSave(JSON.parse(localStorage.getItem(KEY) || 'null'), world); } catch { return cleanSave(null, world); } }
export function storeSave(save) { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
