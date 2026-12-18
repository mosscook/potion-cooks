// Dev toggles for testing (Moss, 2026-12-16), shown only when the page is opened with ?dev (e.g. /play/?dev, or
// index.html?solo&dev locally). Buttons, beside the sound button: force the Automate station open, with every
// bot switchable, even where the cafe hasn't got the bots yet (bots are upgrades), so they can all be tried on any cafe
// (sim/dev.js does the forcing); call a boss right now (Thornback, then the Lantern Matriarch; sim/bosses.js); and give
// the Waiter's buddy ferry without the town upgrades: each press goes off -> the basket -> every level (sim/ferry.js);
// and start the cafe over as a larva with no evolutions, its save too (two taps: sim/dev.js devReset).
//
// The choice is kept on this device (localStorage), so it stays on across runs and reloads until it is turned off.
// Each run starts without it, so whenever a run is on and the run's state differs from the choice, this sends the
// dev command (at most once a second); online, the room's sim takes it like any other command.
import { icon } from './icons.js';

export const devPage = (search = location.search) => /[?&]dev(=|&|$)/.test(search);
const KEY = 'potionCooks.dev.automate', FERRY_KEY = 'potionCooks.dev.ferry';

export function makeDevToggles({ send, row }) {
  if (!devPage()) return { sync() {} };
  let want = false, sentAt = -1e9;
  try { want = localStorage.getItem(KEY) === '1'; } catch {}
  const b = document.createElement('button');
  b.className = 'btn'; b.id = 'bDevAutomate'; b.setAttribute('aria-label', 'Dev: all bots, without upgrades');
  b.innerHTML = icon('automate');
  b.style.cssText = 'width:56px;height:56px;pointer-events:auto;flex:none;border-style:dashed';
  const show = () => { b.setAttribute('aria-pressed', String(want)); b.style.color = b.style.borderColor = want ? '#9fb4ff' : 'var(--dim)'; };
  b.addEventListener('click', () => { want = !want; sentAt = -1e9; try { localStorage.setItem(KEY, want ? '1' : '0'); } catch {} show(); });
  row.appendChild(b); show();
  // a second button calls a boss now (sim/bosses.js bossCall): Thornback, then the Lantern Matriarch, in turn
  const BOSSES = ['thornback', 'matriarch']; let nextBoss = 0;
  const bb = document.createElement('button');
  bb.className = 'btn'; bb.id = 'bDevBoss'; bb.setAttribute('aria-label', 'Dev: call a boss');
  bb.innerHTML = icon('feral');
  bb.style.cssText = 'width:56px;height:56px;pointer-events:auto;flex:none;border-style:dashed;color:#ffd36b;border-color:#ffd36b';
  bb.addEventListener('click', () => { send({ type: 'bossCall', kind: BOSSES[nextBoss] }); nextBoss = (nextBoss + 1) % BOSSES.length; });
  row.appendChild(bb);
  // a third cycles the buddy ferry: off, the basket, every upgrade (kept on this device like the Automate choice)
  let ferry = 0, ferrySent = -1e9;
  try { ferry = Math.min(2, Math.max(0, localStorage.getItem(FERRY_KEY) | 0)); } catch {}
  const bf = document.createElement('button');
  bf.className = 'btn'; bf.id = 'bDevFerry';
  bf.innerHTML = icon('buddy');
  bf.style.cssText = 'width:56px;height:56px;pointer-events:auto;flex:none;border-style:dashed';
  const showF = () => { bf.setAttribute('aria-label', `Dev: buddy ferry ${['off', 'on', 'all upgrades'][ferry]}`); bf.dataset.lv = ferry; bf.style.color = bf.style.borderColor = ['var(--dim)', '#9fb4ff', '#ffd36b'][ferry]; };
  bf.addEventListener('click', () => { ferry = (ferry + 1) % 3; ferrySent = -1e9; try { localStorage.setItem(FERRY_KEY, String(ferry)); } catch {} showF(); });
  row.appendChild(bf); showF();
  // a fourth starts the cafe over (Moss, 2026-12-18): back to the larva, no evolutions or Growth, and the family's save
  // with it (sim/dev.js devReset). Not undoable, so the first tap only arms it (red) and a second within 3 s resets.
  const br = document.createElement('button');
  br.className = 'btn'; br.id = 'bDevReset'; br.setAttribute('aria-label', 'Dev: reset the cafe to a larva');
  br.innerHTML = icon('larva');
  br.style.cssText = 'width:56px;height:56px;pointer-events:auto;flex:none;border-style:dashed';
  let armed = 0;
  const showR = () => { br.dataset.armed = armed ? '1' : ''; br.style.color = br.style.borderColor = armed ? '#ff6b6b' : 'var(--dim)'; br.style.background = armed ? 'rgba(255,107,107,.18)' : ''; };
  br.addEventListener('click', () => {
    if (armed) { clearTimeout(armed); armed = 0; send({ type: 'devReset' }); }
    else armed = setTimeout(() => { armed = 0; showR(); }, 3000);
    showR();
  });
  row.appendChild(br); showR();
  return {
    // every frame: bring the run in line with the choice
    sync(S) {
      if (S?.phase !== 'play') return;
      const now = performance.now();
      if (S.ferry && (S.ferry.dev | 0) !== ferry && now - ferrySent >= 1000) { ferrySent = now; send({ type: 'devFerry', lv: ferry }); }
      if (!S.dev || S.dev.unlock.includes('automate') === want) return;
      if (now - sentAt < 1000) return;
      sentAt = now; send({ type: 'dev', unlock: 'automate', on: want });
    },
  };
}
