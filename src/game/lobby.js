// The practice lobby on screen (sim/lobby.js; Moss 2026-12-17, it replaces the potioncooks.com landing page): the small
// logo top left, buttons for the Learn guide, the practice card (game/practice.js) and the tutorial (game/tutorial.js),
// the big countdown while everyone stands on the start pad, the spirit maker opening when your avatar steps onto the
// mirror's dais, and full daylight. Everything here shows only while the state has S.lobby, so a /play/ page that
// joins a family in the lobby gets it too.
import * as THREE from 'three';
import { U, BEND, HAZE, setDaylight } from '../art/paper.js';
import { makeLogo } from '../art/logo.js';
import { onPad } from '../sim/lobby.js';
import { makePractice } from './practice.js';
import { makeTutorial } from './tutorial.js';
import { icon } from './icons.js';

const $ = id => document.getElementById(id);
const LOGO_BOX = { w: 214, h: 58 };   // CSS px, top left

export function makeLobbyHud({ world, send, toast, row, before, onWardrobe }) {
  const L = world.content.balance.lobby;
  // the buttons, in the top bar beside sound and pause: Learn (a link, in a new tab so the lobby keeps going), practice, tutorial
  const mk = (tag, id, label, ic, attrs = {}) => {
    const el = Object.assign(document.createElement(tag), { id, className: 'btn lobbyBtn' }); el.setAttribute('aria-label', label); el.innerHTML = icon(ic);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    row.insertBefore(el, before); return el;
  };
  const learn = mk('a', 'bLearn', 'Learn', 'learn', { href: '/learn/', target: '_blank', rel: 'noopener' });
  const bPractice = mk('button', 'bPractice', 'Practice switches', 'practice');
  const bTutor = mk('button', 'bTutor', 'Tutorial', 'tutor');
  const practice = makePractice({ world, send }), tutorial = makeTutorial({ toast });
  bPractice.addEventListener('click', () => { tutorial.toggle(false); practice.toggle(); });
  bTutor.addEventListener('click', () => { practice.toggle(false); tutorial.toggle(); });
  for (const el of [learn, bPractice, bTutor]) el.hidden = true;

  // ---- the logo: its own little scene, drawn last into a box top left, over the finished frame
  const logo = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(20, LOGO_BOX.w / LOGO_BOX.h, 1, 80), mark: makeLogo({ layout: 'row', intro: true }), t: 0 };
  logo.cam.position.set(0, 0, 30); logo.scene.add(logo.mark.root);
  { const hW = 2 * 30 * Math.tan(THREE.MathUtils.degToRad(10)), wW = hW * LOGO_BOX.w / LOGO_BOX.h;   // the view's height and width at the logo
    logo.mark.root.scale.setScalar(Math.min(wW * 0.94 / logo.mark.width, hW * 0.9 / logo.mark.height)); }
  const logoEl = $('lobbyLogo');
  function drawLogo(renderer, H, dt) {
    if (!on) return;
    logo.t += dt; logo.mark.tick(logo.t, dt);
    const r = logoEl.getBoundingClientRect(), x = r.left, y = H - r.top - r.height;
    const fog = [U.fogNear.value, U.fogFar.value], bend = BEND.value, auto = renderer.autoClear;
    U.fogNear.value = 1e4; U.fogFar.value = 2e4; BEND.value = 0; renderer.autoClear = false;
    renderer.setScissorTest(true); renderer.setScissor(x, y, r.width, r.height); renderer.setViewport(x, y, r.width, r.height);
    renderer.clearDepth(); renderer.render(logo.scene, logo.cam);
    renderer.setScissorTest(false); renderer.autoClear = auto; BEND.value = bend; [U.fogNear.value, U.fogFar.value] = fog;
  }

  // ---- every frame
  let on = false, wardT = 0, wardArmed = true, lastCount = '';
  const countEl = $('lobbyCount');
  function frame(S, me, dt, { maker }) {
    const now = !!S?.lobby && S.phase === 'play';
    if (now !== on) {
      on = now; document.body.classList.toggle('lobby', on); logoEl.hidden = !on;
      for (const el of [learn, bPractice, bTutor]) el.hidden = !on;
      if (on) { logo.t = 0; logo.mark.restart(); }
    }
    // daylight: fades in over a second in the lobby, back to night for the run
    const day = setDaylight(U.day.value + ((on ? 1 : 0) - U.day.value) * Math.min(1, dt * 2.5) + (on ? 1e-3 : -1e-3));
    practice.sync(S); tutorial.sync(on && !maker);
    if (!on) { countEl.hidden = true; return day; }
    // the countdown: everyone on the start pad
    const X = S.lobby, n = X.pad > 0 && !X.go ? Math.ceil(L.count - X.pad - 1e-9) : 0, key = X.go ? 'go' : String(n);
    if (key !== lastCount) { lastCount = key; countEl.hidden = !n && !X.go; countEl.textContent = X.go ? '✦' : String(n); countEl.classList.remove('tick'); void countEl.offsetWidth; countEl.classList.add('tick'); }
    // the mirror: standing on its dais a moment opens the spirit maker; step off and back on to open it again
    const av = me?.mode === 'exit' && me.av, at = !!av && onPad(world, 'wardrobe', av.x, av.z);
    if (!at) { wardT = 0; wardArmed = true; }
    else if (wardArmed && !maker && (wardT += dt) > 0.5) { wardArmed = false; onWardrobe(); }
    return day;
  }
  return { frame, drawLogo, practice, tutorial, get on() { return on; }, get daylight() { return U.day.value; }, get logoBox() { const r = logoEl.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } };
}
// the colours a page copies out of the haze, refreshed after daylight changed (game/main.js)
export function hazeTo(renderer, scenes) { renderer.setClearColor(HAZE, 1); for (const s of scenes) if (s?.fog) s.fog.color.copy(HAZE); }
