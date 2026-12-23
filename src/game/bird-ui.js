// The Bird's buttons (rules in sim/bird.js, sleepy.js, claw.js, towers.js). Round the right thumb: Potion in the
// corner (F, pad A), Twirl beside it (T, pad Y or RB), Climb above that (#bJump, held). Claw (C, pad X) and Perch
// (G, pad LB) come up only while there is something for them to do. Down the right edge, under the minimap, one winged
// seed a tower (1 to 4, the D-pad): locked, ready, out (dim, with its ring closed) or mending (its ring fills).
//
// The run's first tower is free: the first time you are out as the Bird a card offers the four, and a tap grows that
// one. Tapping a locked seed later opens the card again, where a level point buys the next (or another rank).
//
//   const bird = makeBirdUI({ world, send, twirl });      twirl() is the camera module's press (game/bird-out.js)
//   each frame: bird.sync(me, S)                          shows itself only while you are the Bird outside
//   bird.menu() -> the open card (for a controller's focus ring), or null
import { icon } from './icons.js';
import { sleepyCarry, clawTarget, nearPerch, seedOf, towerToken, trainProblem, birdCfg, rankOf, TOWER_KINDS } from '../sim/index.js';

const CSS = `
.bd{position:fixed;touch-action:none;color:var(--c);border-color:var(--c)}
.bd>.ic{width:52%;height:52%}
.bd svg.fillRing{position:absolute;inset:-3px;width:calc(100% + 6px);height:calc(100% + 6px);transform:rotate(-90deg);pointer-events:none}
.bd.go{background:color-mix(in srgb,var(--c) 30%,rgba(6,10,12,.6))}
.bd.wait>.ic{opacity:.4}
#bSleepy{--c:#eaf6ff;right:var(--R);bottom:var(--B);width:104px;height:104px}
#bSleepy .pips{position:absolute;bottom:-10px;left:50%;transform:translateX(-50%);display:flex;gap:4px}
#bSleepy .pips i{width:11px;height:11px;border-radius:50%;border:2px solid var(--c);background:#0b0f13;box-sizing:border-box}
#bSleepy .pips i.on{background:var(--c)}
#bSleepy .hot{position:absolute;right:-4px;top:-6px;min-width:26px;height:26px;padding:0 5px;border-radius:13px;background:#ffcf6b;color:#0a0c10;font:600 15px/26px "Pixelify Sans",system-ui;text-align:center;box-sizing:border-box}
#bSleepy .hot:empty{display:none}
#bTwirl{--c:#bfe8ff;right:calc(var(--R) + 124px);bottom:var(--B);width:84px;height:84px}
body[data-av=overseer] #bJump{right:calc(var(--R) + 120px);bottom:calc(var(--B) + 102px);width:76px;height:76px}
#bClaw{--c:#ffb27a;right:calc(var(--R) + 8px);bottom:calc(var(--B) + 126px);width:88px;height:88px;animation:p 1.1s infinite}
#bPerch{--c:#7fe0d0;right:calc(var(--R) + 226px);bottom:calc(var(--B) + 6px);width:84px;height:84px;animation:p 1.1s infinite}
#bClaw.busy,#bPerch.on{animation:none}
body[data-av=overseer] #swivel{right:calc(var(--R) + 214px);bottom:calc(var(--B) + 132px)}
#seedBtns{position:fixed;right:var(--R);top:calc(50% - 10px);transform:translateY(-50%);display:flex;flex-direction:column;gap:10px}
#seedBtns .bd{position:relative;width:60px;height:60px}
#seedBtns .bd.locked{border-style:dashed;opacity:.5}
#seedBtns .bd.locked.can{opacity:1;animation:p 1.1s infinite}
#seedBtns .bd.out{opacity:.55}
#seedBtns .lv{position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);display:flex;gap:3px}
#seedBtns .lv i{width:7px;height:7px;transform:rotate(45deg);background:var(--c)}
#seedBtns .lk{position:absolute;right:-6px;top:-6px;width:24px;height:24px;border-radius:50%;background:#0b0f13;color:var(--c);display:flex;align-items:center;justify-content:center}
#seedBtns .lk .ic{width:15px;height:15px}
#seedCard{position:fixed;left:50%;bottom:calc(var(--B) + 16px);transform:translateX(-50%);z-index:6;padding:14px;border-radius:18px;background:rgba(5,8,10,.94);border:2px solid #cfe6ff;display:flex;gap:12px;max-width:calc(100vw - 16px);box-sizing:border-box}
#seedCard .tile{width:148px;min-height:168px;padding:12px 10px;border-radius:14px;border:2px solid color-mix(in srgb,var(--c) 55%,transparent);background:color-mix(in srgb,var(--c) 7%,rgba(6,10,12,.6));color:var(--c);font:inherit;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer}
#seedCard .tile:not(:disabled){border-color:var(--c)}
#seedCard .tile:disabled{opacity:.5;cursor:default}
#seedCard .tile .ic{width:54px;height:54px}
#seedCard .tile b{font:600 19px "Pixelify Sans",system-ui}
#seedCard .tile small{font-size:13px;line-height:1.25;color:var(--ink);text-align:center}
#seedCard .tile .pips{display:flex;gap:5px;margin-top:auto}
#seedCard .tile .pips i{width:10px;height:10px;transform:rotate(45deg);border:2px solid currentColor;box-sizing:border-box}
#seedCard .tile .pips i.on{background:currentColor}
#seedCard .x{position:absolute;right:-14px;top:-22px;width:48px;height:48px;color:var(--dim);border-color:var(--line);background:#0b0f13}
@media (max-width:700px){#seedCard{gap:6px;padding:8px}#seedCard .tile{width:auto;flex:1;min-height:120px;padding:8px 4px}#seedCard .tile small{display:none}}
@media (max-height:520px){#seedBtns{flex-direction:row;gap:9px;right:calc(var(--R) + 268px);top:auto;bottom:calc(var(--B) + 4px);transform:none}#seedBtns .bd{width:44px;height:44px}
  #bSleepy{width:88px;height:88px}#bTwirl{right:calc(var(--R) + 102px);width:70px;height:70px}body[data-av=overseer] #bJump{right:calc(var(--R) + 100px);bottom:calc(var(--B) + 84px);width:64px;height:64px}
  #bPerch{right:calc(var(--R) + 186px);width:70px;height:70px}#bClaw{right:calc(var(--R) + 176px);bottom:calc(var(--B) + 84px);width:70px;height:70px}body[data-av=overseer] #swivel{right:calc(var(--R) + 262px);bottom:calc(var(--B) + 72px)}}
body.watching .bd,body.watching #seedCard{display:none!important}
`;
const RING = '<svg class="fillRing" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" stroke-width="2" pathLength="100" stroke-dasharray="0 100"/></svg>';
const CLAW_LABEL = { tower: 'Fetch the tower', trap: 'Pull up the trap', player: 'Pick them up', put: 'Set them down' };

export function makeBirdUI({ world, send, twirl, host = document.body }) {
  if (!document.getElementById('bd-css')) { const st = document.createElement('style'); st.id = 'bd-css'; st.textContent = CSS; document.head.append(st); }
  const SL = world.content.balance.sleepy, stats = world.content.balance.levels.stats;
  const defs = TOWER_KINDS.map(k => stats.find(s => s.id === k));
  const o = { active: false };
  let asked = false, open = false, cardKey = '', runT = -1;
  const btn = (id, ic, label, press, at = host) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn bd'; if (id) b.id = id; b.hidden = true;
    b.setAttribute('aria-label', label); b.innerHTML = icon(ic) + RING; at.append(b);
    let flash = 0;
    b.press = () => { if (!o.active || b.hidden) return; press(b); b.classList.add('go'); clearTimeout(flash); flash = setTimeout(() => b.classList.remove('go'), 150); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.press(); });
    b.addEventListener('click', e => { if (e.detail === 0) b.press(); });   // pressed by a key or a controller, not a pointer
    b.ring = b.querySelector('.fillRing circle'); b.fill = -1;
    b.setRing = v => { const f = Math.round(Math.max(0, Math.min(1, v)) * 100); if (f !== b.fill) { b.fill = f; b.ring.setAttribute('stroke-dasharray', `${f} 100`); } };
    return b;
  };
  const show = (b, on) => { if (b.hidden === on) b.hidden = !on; };
  const potion = btn('bSleepy', 'sleepy', 'Drop a potion', () => send({ type: 'sleepyDrop' }));
  potion.insertAdjacentHTML('beforeend', `<span class="pips">${'<i></i>'.repeat(SL.carry)}</span><span class="hot"></span>`);
  const pips = [...potion.querySelectorAll('.pips i')], hot = potion.querySelector('.hot');
  const twirlB = btn('bTwirl', 'twirl', 'Twirl', () => twirl());
  const claw = btn('bClaw', 'claw', 'Claw', () => send({ type: 'claw' }));
  const perch = btn('bPerch', 'perch', 'Perch', () => send({ type: 'perch' }));
  const col = document.createElement('div'); col.id = 'seedBtns'; col.hidden = true; col.setAttribute('role', 'group'); col.setAttribute('aria-label', 'Towers'); host.append(col);
  let S = null, me = null;
  const seeds = defs.map((d, i) => {
    const b = btn('bSeed' + (i + 1), d.icon, d.name, () => {
      if (seedOf(S, me.id, d.id).st === 'locked') { open = true; cardKey = ''; } else send({ type: 'tower', kind: d.id });
    }, col);
    b.style.setProperty('--c', d.c); b.dataset.kind = d.id; b.insertAdjacentHTML('beforeend', `<span class="lv"></span><span class="lk">${icon('lock')}</span>`);
    b.lv = b.querySelector('.lv'); b.lk = b.querySelector('.lk'); b.hidden = false; return b;
  });
  // the card: the four towers, what each does, its ranks
  const card = document.createElement('div'); card.id = 'seedCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Pick a tower'); host.append(card);
  card.addEventListener('pointerdown', e => e.stopPropagation());
  card.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { open = false; return; }
    const t = e.target.closest('[data-kind]'); if (!t || t.disabled || !S) return;
    send({ type: 'train', stat: t.dataset.kind }); open = false;
  });
  function drawCard() {
    const key = defs.map(d => rankOf(S, me.id, d.id) + (trainProblem(S, world, me.id, d.id) || '')).join('/'); if (key === cardKey) return; cardKey = key;
    card.innerHTML = defs.map(d => { const r = rankOf(S, me.id, d.id), no = trainProblem(S, world, me.id, d.id);
      return `<button class="tile" data-kind="${d.id}" style="--c:${d.c}"${no ? ' disabled' : ''} aria-label="${d.name}, ${r} of ${d.max}">${icon(d.icon)}<b>${d.name}</b><small>${d.desc}</small><span class="pips">${Array.from({ length: d.max }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('')}</span></button>`; }).join('')
      + `<button class="btn x" data-close aria-label="Close">${icon('close')}</button>`;
  }
  const KEYS = { KeyF: potion, KeyT: twirlB, KeyC: claw, KeyG: perch, Digit1: seeds[0], Digit2: seeds[1], Digit3: seeds[2], Digit4: seeds[3] };
  addEventListener('keydown', e => {
    if (!o.active || e.repeat) return;
    if (open && e.code === 'Escape') { open = false; return; }
    KEYS[e.code]?.press();
  });

  o.hide = () => { if (!o.active) return; o.active = false; open = false; for (const b of [potion, twirlB, claw, perch, col, card]) b.hidden = true; };
  o.menu = () => (open && o.active ? card : null);
  o.sync = (m, s) => {
    me = m; S = s;
    if (S?.time < runT) asked = false; runT = S?.time ?? -1;   // a new run: its first tower is to be picked again
    if (S?.phase !== 'play' || me?.mode !== 'exit' || me.av?.kind !== 'overseer') { o.hide(); return; }
    if (!o.active) { o.active = true; for (const b of [potion, twirlB, col]) b.hidden = false; }
    const token = towerToken(S, world, me.id), av = me.av;
    if (token && !asked) { asked = true; open = true; cardKey = ''; }
    // potion: its pips, the next one brewing, and the streak the next drop has going
    const c = sleepyCarry(S, world, me.id);
    pips.forEach((p, i) => { if (p.classList.contains('on') !== i < c.n) p.classList.toggle('on', i < c.n); });
    potion.classList.toggle('wait', c.n < 1); potion.setRing(c.n < SL.carry && c.t > 0 ? 1 - c.t / SL.refill : 0);
    const ht = c.s > 1 ? '×' + c.s : ''; if (hot.textContent !== ht) hot.textContent = ht;
    // twirl: its ring fills as it comes back
    const cd = av.twirlCD || 0, full = birdCfg(S, world, me, world.content.avatars.overseer).twirl.cooldown;
    twirlB.classList.toggle('wait', cd > 0); twirlB.setRing(cd > 0 ? 1 - cd / full : 0);
    // the claw, while there is something under it; perch, close to the cafe
    const at = av.claw ? null : clawTarget(S, world, me);
    show(claw, !!av.claw || !!at); claw.classList.toggle('busy', !!av.claw);
    if (at && claw.what !== at.what) { claw.what = at.what; claw.setAttribute('aria-label', CLAW_LABEL[at.what]); }
    show(perch, !!av.perch || nearPerch(S, world, me)); perch.classList.toggle('on', !!av.perch);
    // the seeds
    seeds.forEach((b, i) => {
      const d = defs[i], q = seedOf(S, me.id, d.id), key = q.st + q.lvl + (q.st === 'locked' && !trainProblem(S, world, me.id, d.id));
      if (b.key !== key) {
        b.key = key; for (const k of ['locked', 'out']) b.classList.toggle(k, q.st === k); b.classList.toggle('wait', q.st === 'mend'); b.T = q.t || 1;   // (how long this mend takes: its first count)
        b.classList.toggle('can', key.endsWith('true')); b.lk.hidden = q.st !== 'locked'; b.lk.style.display = q.st === 'locked' ? '' : 'none';
        b.lv.innerHTML = '<i></i>'.repeat(q.lvl || 0); b.setAttribute('aria-label', q.st === 'locked' ? `${d.name} (locked)` : q.st === 'out' ? `${d.name} (out)` : `Drop the ${d.name.toLowerCase()}`);
      }
      b.setRing(q.st === 'out' ? 1 : q.st === 'mend' ? 1 - q.t / b.T : 0);
    });
    if (open) drawCard(); if (card.hidden === open) card.hidden = !open;
  };
  return o;
}
