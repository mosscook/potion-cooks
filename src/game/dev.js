// Dev toggles for testing (Moss, 2026-12-16), shown only when the page is opened with ?dev (e.g. /play/?dev, or
// index.html?solo&dev locally). Today one button, beside the sound button: force the Automate station open, with every
// bot switchable, even where the cafe hasn't got the bots yet (bots are upgrades), so they can all be tried on any cafe
// (sim/dev.js does the forcing).
//
// The choice is kept on this device (localStorage), so it stays on across runs and reloads until it is turned off.
// Each run starts without it, so whenever a run is on and the run's state differs from the choice, this sends the
// dev command (at most once a second); online, the room's sim takes it like any other command.
import { icon } from './icons.js';

export const devPage = (search = location.search) => /[?&]dev(=|&|$)/.test(search);
const KEY = 'potionCooks.dev.automate';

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
  return {
    // every frame: bring the run in line with the choice
    sync(S) {
      if (S?.phase !== 'play' || !S.dev || S.dev.unlock.includes('automate') === want) return;
      const now = performance.now(); if (now - sentAt < 1000) return;
      sentAt = now; send({ type: 'dev', unlock: 'automate', on: want });
    },
  };
}
