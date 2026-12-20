// Dev mode for testers (Moss 2026-12-16, made a panel 2026-12-19: "better, more extensible dev mode, and expand what
// can be managed in it").
//
// Turning it on: open the game once with ?dev (e.g. potioncooks.com/play/?dev, or index.html?solo&dev locally). The
// device remembers it (localStorage potionCooks.dev), so later visits come up in dev mode too, until "Dev mode off"
// in the panel (or ?dev=0). In dev mode the menu (game/menu.js) has a dashed wrench that opens the dev panel; ` (the
// backquote key) opens it too. Nobody else's screen changes: online the room's sim takes the dev commands from anyone.
//
// The panel is a list of controls in groups, read from a registry, so a feature adds its own without touching this
// file: CORE below (the cafe as a whole, and the page's own tools), plus every client feature's `dev` list
// (src/game/features/<f>.js: `client = { id, dev: [control, ...], ... }`). A control:
//
//   { id, group, label, icon, color?,                     id: unique; its button is [data-dev=<id>] (#dev-<id>)
//     kind: 'action' | 'toggle' | 'cycle',
//     run(ctx),                                            action: do it (usually ctx.send a sim command)
//     confirm: true,                                       action that can't be undone: 1st tap arms it (3 s), 2nd runs
//     options: ['Off', 'On', ...],                         cycle: the labels; the value is an index
//     get(S, ctx) -> bool | index,                         toggle/cycle: what the run has now
//     set(v, ctx),                                         toggle/cycle: make it so (send the command, or apply locally)
//     keep: true,                                          remembered on this device (localStorage potionCooks.dev.<id>)
//                                                          and brought back into every run: whenever a run is on and
//                                                          get() differs, set() is sent again (at most once a second)
//     local: true,                                         not part of the run (a page tool): the value is the kept one
//     when(ctx) -> bool }                                  shown only then (e.g. playing alone)
//   ctx = { send, S, me, world, online, toast, page: { speed, setSpeed, perf, setPerf, zoomLog } }
//
// Sim side: each dev command lives with the rules it bends, named dev*, in that feature's src/sim file (sim/dev.js
// for the cafe as a whole), with frozen: true so it works while paused. Toasts for them: game/features/dev.js.
import { icon } from './icons.js';

const ON_KEY = 'potionCooks.dev', KEY = id => `potionCooks.dev.${id}`;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
// is this page in dev mode? ?dev turns it on (and the device remembers), ?dev=0 off
export function devMode(search = location.search) {
  const m = /[?&]dev(?:=([^&]*))?(?:&|$)/.exec(search);
  if (m) { const on = m[1] !== '0' && m[1] !== 'off'; store.set(ON_KEY, on ? '1' : '0'); return on; }
  return store.get(ON_KEY) === '1';
}
export const devPage = devMode;   // (the old name)

// ---------------------------------------------------------------- the cafe as a whole, and the page's own tools
const GLOW = '#ffcf6b', GROW = '#b6f08c', BLUE = '#9fb4ff', RED = '#ff6b6b', TEAL = '#7fe0d0', DIM = '#8ea3a6';
export const CORE = [
  { id: 'automate', group: 'Cafe', label: 'All bots', icon: 'automate', color: BLUE, kind: 'toggle', keep: true,
    get: S => !!S.dev?.unlock?.includes('automate'), set: (on, c) => c.send({ type: 'dev', unlock: 'automate', on: !!on }) },
  { id: 'glow', group: 'Cafe', label: 'Fill Glow', icon: 'glow', color: GLOW, kind: 'action', run: c => c.send({ type: 'devGlow', fill: true }) },
  { id: 'keepGlow', group: 'Cafe', label: 'Glow stays full', icon: 'glow', color: GLOW, kind: 'toggle', keep: true,
    get: S => !!S.dev?.keepGlow, set: (on, c) => c.send({ type: 'devGlow', keep: !!on }) },
  { id: 'rack', group: 'Cafe', label: 'Fill the rack', icon: 'ember', color: '#ff9a5a', kind: 'action', run: c => c.send({ type: 'devRack' }) },
  { id: 'pantry', group: 'Cafe', label: 'Fill the pantry', icon: 'pantry', color: '#c9e27a', kind: 'action', run: c => c.send({ type: 'devPantry' }) },
  { id: 'growth', group: 'Cafe', label: 'Growth ready', icon: 'grow', color: GROW, kind: 'action', run: c => c.send({ type: 'devGrowth' }) },
  { id: 'stage', group: 'Cafe', label: 'Next life stage', icon: 'beetle', color: GROW, kind: 'action', run: c => c.send({ type: 'devStage' }) },
  { id: 'pebbles', group: 'Cafe', label: '+10 pebbles', icon: 'pebble', color: '#d9c9a8', kind: 'action', run: c => c.send({ type: 'devPebbles', n: 10 }) },
  { id: 'reset', group: 'Cafe', label: 'Reset to larva', icon: 'larva', color: RED, kind: 'action', confirm: true, run: c => c.send({ type: 'devReset' }) },
  { id: 'skip', group: 'Run', label: 'Skip ahead 50 m', icon: 'skip', color: TEAL, kind: 'action', run: c => c.send({ type: 'devSkip', d: 50 }) },
  { id: 'clear', group: 'Run', label: 'Send spirits home', icon: 'served', color: '#ffc070', kind: 'action', run: c => c.send({ type: 'devClear' }) },
  { id: 'speed', group: 'Page', label: 'Speed', icon: 'clock', color: TEAL, kind: 'cycle', local: true, keep: true, options: ['1x', '2x', '4x'],
    when: c => !c.online, set: (v, c) => c.page.setSpeed([1, 2, 4][v] || 1) },
  { id: 'perf', group: 'Page', label: 'Frame stats', icon: 'keys', color: TEAL, kind: 'toggle', local: true, keep: true, set: (on, c) => c.page.setPerf(!!on) },
  // the touches the zoom guard kept, and every time the page ended up zoomed on this device (game/zoom-log.js)
  { id: 'zoomlog', group: 'Page', label: 'Zoom log', icon: 'zoom', color: GLOW, kind: 'action', run: c => c.page.zoomLog?.() },
  { id: 'off', group: 'Page', label: 'Dev mode off', icon: 'close', color: DIM, kind: 'action', run: () => {
    store.set(ON_KEY, '0'); const u = new URL(location.href); u.searchParams.delete('dev'); location.replace(u); } },
];
const GROUP_ORDER = ['Cafe', 'Run', 'Spirits', 'Page'];

const STYLE = `
#devCard{position:fixed;right:var(--R);top:var(--T);bottom:var(--B);z-index:7;width:min(380px,calc(100vw - 24px));display:flex;flex-direction:column;gap:8px;padding:12px 12px 14px;
  border-radius:18px;background:rgba(5,8,10,.94);border:2px dashed #ffd36b;box-sizing:border-box;pointer-events:auto}
#devCard[hidden]{display:none}
#devHead{display:flex;align-items:center;gap:8px;min-height:44px;margin-right:52px;color:#ffd36b;font:600 18px "Pixelify Sans",system-ui}
#devHead .ic{width:26px;height:26px}
#bDevClose{position:absolute;right:10px;top:10px;width:48px;height:48px;color:var(--dim);border-color:var(--line)}
#devList{overflow:auto;display:flex;flex-direction:column;gap:10px;padding-right:2px}
#devList h3{margin:4px 2px 0;font:600 13px "Pixelify Sans",system-ui;color:var(--dim);letter-spacing:.06em;text-transform:uppercase}
#devList .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dv{display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 10px;border-radius:12px;background:rgba(6,10,12,.6);border:2px solid color-mix(in srgb,var(--c) 45%,transparent);
  color:var(--c);font:600 14px/1.15 "Pixelify Sans",system-ui;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dv .ic{width:24px;height:24px;flex:none}
.dv span{flex:1;color:var(--ink)}
.dv em{font-style:normal;font-size:13px;color:var(--dim)}
.dv:active{transform:scale(.97)}
.dv:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.dv.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 20%,rgba(6,10,12,.6))}.dv.on em{color:var(--c)}
.dv[data-armed="1"]{border-color:#ff6b6b;background:rgba(255,107,107,.2);color:#ff6b6b}
body.watching #devCard{display:none!important}
`;

// menu: game/menu.js (the wrench goes in its row); controls: CORE plus the features'; ctx: see the top
export function makeDev({ menu, controls, ctx }) {
  if (!devMode()) return { sync() {}, menu: () => null, toggle() {}, on: false };
  const style = document.createElement('style'); style.textContent = STYLE; document.head.appendChild(style);
  const byId = new Map(); for (const k of controls) if (k?.id && !byId.has(k.id)) byId.set(k.id, k);
  const list = [...byId.values()];
  // what each kept control wants (kept on this device), and when it last asked the run for it
  const want = {}, sentAt = {};
  for (const k of list) if (k.keep) { const v = store.get(KEY(k.id)); want[k.id] = k.kind === 'toggle' ? v === '1' : Math.max(0, Math.min((k.options?.length || 1) - 1, v | 0)); }
  for (const k of list) if (k.local && k.set) k.set(want[k.id], ctx);   // page tools take effect at once

  const open = document.createElement('button');   // the wrench, in the menu
  open.className = 'btn sys dev'; open.id = 'bDev'; open.setAttribute('aria-label', 'Dev panel'); open.innerHTML = icon('dev');
  menu.buttons.appendChild(open);
  const card = document.createElement('div');
  card.id = 'devCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Dev');
  card.innerHTML = `<div id="devHead">${icon('dev')}Dev</div><div id="devList"></div><button class="btn" id="bDevClose" aria-label="Close" data-close>${icon('close')}</button>`;
  document.body.appendChild(card);
  const listEl = card.querySelector('#devList');
  const groups = [...new Set([...GROUP_ORDER, ...list.map(k => k.group || 'Other')])].filter(g => list.some(k => (k.group || 'Other') === g));
  listEl.innerHTML = groups.map(g => `<section data-group="${g}"><h3>${g}</h3><div class="grid">${list.filter(k => (k.group || 'Other') === g).map(k =>
    `<button class="dv" id="dev-${k.id}" data-dev="${k.id}" style="--c:${k.color || '#e9f3f1'}" aria-label="${k.label}">${icon(k.icon)}<span>${k.label}</span><em></em></button>`).join('')}</div></section>`).join('');
  const btn = id => listEl.querySelector(`[data-dev="${id}"]`);

  const toggle = (on = card.hidden) => { card.hidden = !on; if (on) { menu.toggle(false); draw(); } };
  open.addEventListener('click', () => toggle(true));
  card.querySelector('#bDevClose').addEventListener('click', () => toggle(false));
  addEventListener('keydown', e => { if (e.code === 'Backquote' && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) toggle(); });

  // the value a control shows: what's kept for a kept one (the run catches up), else what the run has
  const value = k => k.keep ? want[k.id] : k.get ? k.get(ctx.S, ctx) : null;
  const armed = {};
  listEl.addEventListener('click', e => {
    const b = e.target.closest('[data-dev]'); if (!b) return;
    const k = byId.get(b.dataset.dev); if (!k) return;
    if (k.kind === 'action') {
      if (k.confirm && !armed[k.id]) { armed[k.id] = setTimeout(() => { armed[k.id] = 0; draw(); }, 3000); draw(); return; }
      clearTimeout(armed[k.id]); armed[k.id] = 0; k.run?.(ctx);
    } else {
      const cur = value(k), next = k.kind === 'toggle' ? !cur : ((cur | 0) + 1) % (k.options?.length || 2);
      if (k.keep) { want[k.id] = next; store.set(KEY(k.id), k.kind === 'toggle' ? (next ? '1' : '0') : String(next)); sentAt[k.id] = -1e9; }
      if (k.local || !k.keep) k.set?.(next, ctx);
      if (k.local) ctx.toast?.(`Dev: ${k.label} ${k.kind === 'toggle' ? (next ? 'on' : 'off') : k.options[next]}`, k.color);
    }
    draw();
  });

  // the panel's values, while it is open (cheap: a few dozen buttons, written only when they change)
  function draw() {
    if (card.hidden) return;
    for (const k of list) {
      const b = btn(k.id), shown = !k.when || k.when(ctx);
      if (b.hidden === shown) b.hidden = !shown;
      const v = k.kind === 'action' ? null : value(k);
      const em = k.kind === 'toggle' ? (v ? 'On' : 'Off') : k.kind === 'cycle' ? (k.options?.[v | 0] ?? '') : armed[k.id] ? 'Again' : '', e = b.querySelector('em');
      if (e.textContent !== em) e.textContent = em;
      const on = k.kind === 'toggle' ? !!v : k.kind === 'cycle' && (v | 0) > 0;
      if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
      const ar = armed[k.id] ? '1' : ''; if (b.dataset.armed !== ar) b.dataset.armed = ar;
      if (k.kind !== 'action' && b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on));
    }
  }

  return {
    on: true,
    toggle,
    get open() { return !card.hidden; },
    menu: () => card.hidden ? null : card,
    // every frame: bring the run in line with what's kept, and keep the panel's values current
    sync(S) {
      if (S?.phase === 'play') {
        const now = performance.now();
        for (const k of list) {
          if (!k.keep || k.local || !k.get || !k.set || (k.when && !k.when(ctx))) continue;
          const have = k.get(S, ctx), w = want[k.id];
          if ((k.kind === 'toggle' ? !!have === !!w : (have | 0) === (w | 0)) || now - (sentAt[k.id] ?? -1e9) < 1000) continue;
          sentAt[k.id] = now; k.set(w, ctx);
        }
      }
      draw();
    },
  };
}
