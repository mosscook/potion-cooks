// Travelling between roads, on the page (sim/travel.js has the rules; content/roads.js the roads). A page builds the
// world of one road (makeWorld(contentFor(key))): every view, the minimap and the sounds are made from it once. When
// the family heads down another road (or into a town on another road's world), the page shows a travel card and
// loads itself again with that road's world: a loading moment between places, like a game's next area.
//
//   bootTrip()          what the page was reloaded for ({ key, phase } to start alone; null if nothing), taken once
//   roadParam()         ?road=KEY in the address: open straight onto that road (a tester, or a test)
//   lastRoad() / keepRoad(key)   the road this tab was last on (online: the room's), so a reload stays on it
//   travel(key, phase, to)   show the card for town `to` and reload into road `key` (phase: start that, alone; null
//                       online, where the room's state takes the page wherever the family is)
import { isRoad } from '../content/roads.js';
import { icon } from './icons.js';

const GO = 'potion-cooks.go', ROAD = 'potion-cooks.road';
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } }, del(k) { try { sessionStorage.removeItem(k); } catch { /* */ } } };

export function bootTrip() {
  const raw = ss.get(GO); ss.del(GO); if (!raw) return null;
  try { const t = JSON.parse(raw); return t && isRoad(t.key) ? t : null; } catch { return null; }
}
export function roadParam(search = location.search) { const m = /[?&]road=([^&]+)/.exec(search); const k = m && decodeURIComponent(m[1]); return k && isRoad(k) ? k : null; }
export function lastRoad() { const k = ss.get(ROAD); return isRoad(k) ? k : null; }
export function keepRoad(key) { if (isRoad(key)) ss.set(ROAD, key); }

const CSS = `#travelCard{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(6,10,14,.82);color:var(--ink,#e9f3f1);
  font:600 26px "Pixelify Sans",system-ui;gap:14px;opacity:0;transition:opacity .25s;pointer-events:all}
#travelCard.on{opacity:1}
#travelCard .ic{width:44px;height:44px;color:#ffcf6b;animation:p 1.1s infinite}
#travelCard small{display:block;font:500 16px system-ui,-apple-system,sans-serif;color:#8ea3a6;margin-top:4px}`;
let card = null;
export function showTravelCard(title, sub = '') {
  if (typeof document === 'undefined') return;
  if (!card) {
    document.head.appendChild(document.createElement('style')).textContent = CSS;
    card = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'travelCard' }));
    card.setAttribute('role', 'status');
  }
  card.innerHTML = `${icon('map')}<div><span></span><small></small></div>`;
  card.querySelector('span').textContent = title; card.querySelector('small').textContent = sub;
  card.hidden = false; requestAnimationFrame(() => card.classList.add('on'));
}
export function hideTravelCard() { if (!card) return; card.classList.remove('on'); setTimeout(() => { if (card && !card.classList.contains('on')) card.hidden = true; }, 300); }

let going = false;
export function travel(key, phase, title, sub) {
  if (going || !isRoad(key)) return false;
  going = true; keepRoad(key);
  if (phase) ss.set(GO, JSON.stringify({ key, phase }));
  showTravelCard(title, sub);
  setTimeout(() => location.reload(), 450);
  return true;
}
export const travelling = () => going;
