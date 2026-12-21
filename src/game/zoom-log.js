// The Zoom log: chasing page zoom on a real iPad, where it can't be reproduced from a desk.
//
// The zoom guard (../zoom-guard.js, on every page) keeps the last touches and what it did with each, and whenever the
// page does end up zoomed it saves them on the device (localStorage potionCooks.zoomLog, the last five times). This is
// the card that shows them. It opens from a dashed magnifier in the menu, which is there only once a zoom has been saved
// on this device (a player who never meets the bug never sees it; a Home Screen web app has no address bar to add ?dev
// to), and from the Dev panel's Zoom log at any time (?dev), where it also shows the touches of the last few seconds.
// Copy puts the text on the clipboard to send on; Clear forgets the saved zooms, and the menu's button goes.
//
//   const zoomLog = makeZoomLog({ menu, toast, dev })   dev: in dev mode a toast says when a zoom was logged
//   zoomLog.open()   zoomLog.el (the card while open, for the gamepad)
import { icon } from './icons.js';

const STYLE = `
#zoomCard{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;width:min(720px,calc(100vw - 24px));height:min(560px,calc(100vh - 24px));display:flex;flex-direction:column;gap:8px;
  padding:12px 12px 14px;border-radius:18px;background:rgba(5,8,10,.96);border:2px dashed #ffd36b;box-sizing:border-box;pointer-events:auto}
#zoomCard[hidden]{display:none}
#zoomHead{display:flex;align-items:center;gap:8px;min-height:44px;margin-right:52px;color:#ffd36b;font:600 18px "Pixelify Sans",system-ui}
#zoomHead .ic{width:26px;height:26px}
#zoomText{flex:1;min-height:0;margin:0;padding:8px;border-radius:10px;border:2px solid var(--line);background:#02060a;color:var(--ink);font:12px/1.35 ui-monospace,Menlo,monospace;
  white-space:pre;overflow:auto;overscroll-behavior:contain;-webkit-user-select:text;user-select:text;touch-action:pan-x pan-y}
#zoomCard .row{display:flex;gap:8px}
#zoomCard .pill{height:48px;cursor:pointer;font:600 15px "Pixelify Sans",system-ui;color:var(--ink)}
#bZoomClose{position:absolute;right:10px;top:10px;width:48px;height:48px;color:var(--dim);border-color:var(--line)}
body.watching #zoomCard,body.watching #bZoomLog{display:none!important}
`;

export function makeZoomLog({ menu, toast, dev = false }) {
  const Z = window.__zoom;
  if (!Z) return { open() {}, el: null };   // a page without the guard
  document.head.appendChild(document.createElement('style')).textContent = STYLE;
  const btn = document.createElement('button');
  btn.className = 'btn sys dev'; btn.id = 'bZoomLog'; btn.setAttribute('aria-label', 'Zoom log'); btn.innerHTML = icon('zoom');
  menu.buttons.appendChild(btn);
  const card = document.createElement('div');
  card.id = 'zoomCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Zoom log');
  card.innerHTML = `<div id="zoomHead">${icon('zoom')}Zoom log</div><pre id="zoomText" tabindex="0" aria-label="Zoom log"></pre>
    <div class="row"><button class="pill" id="bZoomCopy">Copy</button><button class="pill" id="bZoomClear">Clear</button></div>
    <button class="btn" id="bZoomClose" aria-label="Close" data-close>${icon('close')}</button>`;
  document.body.appendChild(card);
  const text = card.querySelector('#zoomText');
  const show = () => { btn.hidden = !Z.reports.length; };
  const open = (on = true) => { card.hidden = !on; if (on) { menu.toggle(false); text.textContent = Z.text(); text.scrollTop = 0; } };
  btn.addEventListener('click', () => open());
  card.querySelector('#bZoomClose').addEventListener('click', () => open(false));
  card.querySelector('#bZoomClear').addEventListener('click', () => { Z.clear(); show(); text.textContent = Z.text(); });
  card.querySelector('#bZoomCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text.textContent); toast?.('Zoom log copied', '#ffd36b'); }
    catch {   // no clipboard access: select it all, so the system's own Copy has it
      const r = document.createRange(), sel = getSelection(); r.selectNodeContents(text); sel.removeAllRanges(); sel.addRange(r);
      let ok = false; try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ }
      toast?.(ok ? 'Zoom log copied' : 'Log selected: copy it from the menu', '#ffd36b');
    }
  });
  addEventListener('keydown', e => { if (!card.hidden && e.code === 'Escape') open(false); });
  // the guard says when it has saved one
  addEventListener('pagezoom', () => { show(); if (dev) toast?.('Page zoom logged (menu: Zoom log)', '#ffd36b'); });
  show();
  return { open, get el() { return card.hidden ? null : card; } };
}
