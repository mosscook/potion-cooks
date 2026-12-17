// The practice card (Moss, 2026-12-17: "access to toggle on and off all bots and upgrades" in the practice lobby):
// the cafe's life stage, every bot and every upgrade (evolution) as switches, for this practice only. Each tap sends the
// sim's practice command (sim/lobby.js); the card reads the switches back from the state. Icons first: a name and what it
// does show in the line at the bottom for the last switch touched.
import { icon } from './icons.js';
import { BRANCH_CSS } from '../content/evolutions.js';

const $ = id => document.getElementById(id);

export function makePractice({ world, send }) {
  const C = world.content, card = $('practiceCard'), list = $('practiceList'), info = $('practiceInfo');
  const STAGES = Object.entries(C.stages || {}), BOTS = C.bots, EVOS = (C.evolutions || []).filter(e => !e.soon && !e.bot);
  const btn = (attrs, ic, label, color) => `<button class="btn sw" ${attrs} aria-label="${label}" aria-pressed="false" style="--c:${color}">${icon(ic)}</button>`;
  const row = (ic, label, inner) => `<div class="prow"><span class="plab" aria-label="${label}">${icon(ic)}</span><div class="pcell">${inner}</div></div>`;
  list.innerHTML = [
    row('grow', 'Life stage', STAGES.map(([id, s]) => btn(`data-stage="${id}"`, id === 'larva' ? 'larva' : 'beetle', s.name, '#b6f08c')).join('')),
    row('automate', 'Bots', BOTS.map(b => btn(`data-bot="${b.id}"`, b.icon || b.station, b.name, b.css)).join('')),
    row('practice', 'Upgrades', EVOS.map(e => btn(`data-evo="${e.id}"`, e.icon || e.branch, e.name, BRANCH_CSS[e.branch] || '#b6f08c')).join('')),
  ].join('');
  let S = null, open = false;
  const tell = el => {
    const b = el.dataset.bot && BOTS.find(o => o.id === el.dataset.bot), e = el.dataset.evo && EVOS.find(o => o.id === el.dataset.evo), st = el.dataset.stage && C.stages[el.dataset.stage];
    const [name, desc, col] = b ? [b.name, `A bot at the ${C.stations.find(s => s.id === b.station)?.name || b.station}`, b.css] : e ? [e.name, e.desc, BRANCH_CSS[e.branch]] : st ? [st.name, st.start ? 'Where every family starts' : 'Grown up, with a launcher', '#b6f08c'] : [];
    if (name) { info.innerHTML = `<b>${name}</b><small>${desc}</small>`; info.style.color = col; }
  };
  list.addEventListener('click', e => {
    const el = e.target.closest('.sw'); if (!el || !S?.lobby) return; tell(el);
    const on = el.getAttribute('aria-pressed') !== 'true';
    if (el.dataset.bot) send({ type: 'practice', bot: el.dataset.bot, on });
    else if (el.dataset.evo) send({ type: 'practice', evo: el.dataset.evo, on });
    else if (el.dataset.stage) send({ type: 'practice', stage: el.dataset.stage });
  });
  list.addEventListener('pointerover', e => { const el = e.target.closest('.sw'); if (el && e.pointerType === 'mouse') tell(el); });
  $('bPracticeClose').addEventListener('click', () => toggle(false));
  function toggle(v = !open) { open = !!v && !!S?.lobby; card.hidden = !open; }
  let last = '';
  function sync(state) {
    S = state; if (!S?.lobby) { if (open) toggle(false); return; }
    if (!open) return;
    const key = S.prog.stage + '|' + S.prog.evo.join(',') + '|' + BOTS.map(b => +!!S.cafe.bots[b.id]).join('');
    if (key === last) return; last = key;
    for (const el of list.querySelectorAll('.sw')) {
      const on = el.dataset.bot ? !!S.cafe.bots[el.dataset.bot] : el.dataset.evo ? S.prog.evo.includes(el.dataset.evo) : S.prog.stage === el.dataset.stage;
      el.setAttribute('aria-pressed', String(on)); el.classList.toggle('on', on);
    }
  }
  return { toggle, sync, get open() { return open; } };
}
