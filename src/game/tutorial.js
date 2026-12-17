// The tutorial menu (Moss, 2026-12-17: "begin the scaffolding for a guided tutorial menu"): a card listing the lessons
// (content/tutorial.js) with how far you have got in each, and the lesson you picked as a small chip at the top of the
// screen showing its next step. Steps tick off from the sim's events (and the page's own: maker). Progress is kept on
// this device (localStorage potion-cooks.tutorial). Shown in the practice lobby only.
import { icon } from './icons.js';
import { LESSONS, stepDone } from '../content/tutorial.js';

const $ = id => document.getElementById(id);
const KEY = 'potion-cooks.tutorial';
function load() { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return { done: v.done && typeof v.done === 'object' ? v.done : {}, active: typeof v.active === 'string' ? v.active : null }; } catch { return { done: {}, active: null }; } }

export function makeTutorial({ toast }) {
  const card = $('tutorCard'), list = $('tutorList'), chip = $('tutorChip');
  const st = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode: this visit only */ } };
  const doneOf = id => (st.done[id] ||= []);
  const lesson = id => LESSONS.find(l => l.id === id) || null;
  const next = l => l.steps.find(s => !doneOf(l.id).includes(s.id)) || null;
  let open = false, shown = false, lastChip = '';
  function draw() {
    list.innerHTML = LESSONS.map(l => {
      const d = doneOf(l.id).length, n = l.steps.length, all = d >= n;
      return `<button class="btn lesson${all ? ' done' : ''}${st.active === l.id ? ' active' : ''}" data-l="${l.id}" aria-label="${l.title}">`
        + `${icon(l.icon)}<b>${l.title}</b><span class="dots">${l.steps.map((s, i) => `<i class="${i < d ? 'on' : ''}"></i>`).join('')}</span></button>`;
    }).join('');
  }
  list.addEventListener('click', e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    const l = lesson(b.dataset.l);
    if (!next(l)) st.done[l.id] = [];   // a finished lesson starts again
    st.active = l.id; save(); draw(); toggle(false); lastChip = '';
  });
  $('bTutorClose').addEventListener('click', () => toggle(false));
  chip.addEventListener('click', () => toggle(true));
  function toggle(v = !open) { open = !!v && shown; card.hidden = !open; if (open) draw(); }
  // a sim (or page) event: does it finish the active lesson's next step?
  function onEvent(e, me) {
    const l = lesson(st.active); if (!l) return;
    const s = next(l); if (!s || !stepDone(s, e, me)) return;
    doneOf(l.id).push(s.id); lastChip = '';
    if (!next(l)) { toast(`${l.title}: done`, '#b6f08c'); st.active = null; }
    save(); if (open) draw();
  }
  // every frame: shown only in the lobby; the chip shows the active lesson's next step
  function sync(on) {
    shown = !!on; if (!shown && open) toggle(false);
    const l = shown && lesson(st.active), s = l && next(l), key = s ? l.id + s.id : '';
    chip.hidden = !s;
    if (key !== lastChip) { lastChip = key; if (s) chip.innerHTML = `${icon(s.icon || l.icon)}<span><small>${l.title}</small>${s.text}</span>`; }
  }
  return { toggle, onEvent, sync, get open() { return open; }, get state() { return structuredClone(st); },
    start(id) { if (lesson(id)) { st.active = id; st.done[id] = []; save(); lastChip = ''; } } };
}
