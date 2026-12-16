// Game sounds: plays the sound bank (content/sounds.js) for sim events. Everything is synthesized live
// (audio/sfx.js), so there is nothing to load. iPad Safari starts audio on the first touch.
//
// Who hears what: cafe-wide moments (served, feral, rush, won...) play for everyone; a player's own moves
// (jumps, swings, station steps, "can't do that") play only for that player. Mute is remembered.
import { createSfx } from '../audio/sfx.js';
import { SOUNDS, SOUND_EVENTS } from '../content/sounds.js';

const KEY = 'potioncooks.muted';
// sim event type -> bank id
const ROUTE = {};
for (const e of SOUND_EVENTS) for (const t of e.also || [e.id]) ROUTE[t] = e.id;
// avatar moments the world hears from anyone (a hit lands on a patron); the rest only the player hears
const AV_SHARED = new Set(['hit']);

export function makeSound({ bank = SOUNDS } = {}) {
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch {}
  const sfx = createSfx({ bank });
  sfx.muted = muted;
  const played = [];   // recent plays, for tests

  function play(id, opts) {
    const v = sfx.play(id, opts);
    played.push(id); if (played.length > 50) played.shift();
    return v;
  }

  // one sim event; myPid = this client's player id
  function onEvent(e, myPid) {
    const mine = e.pid === myPid || e.by === myPid;
    if (e.type === 'av') {
      if (!mine && !AV_SHARED.has(e.act)) return;
      if (!ROUTE[e.act]) return;
      const vol = e.act === 'land' ? Math.min(1, 0.35 + (e.impact || 0) / 18) : e.act === 'loose' ? 0.6 + 0.4 * (e.power || 0) : 1;
      return play(ROUTE[e.act], { vol, pitch: e.act === 'hit' && e.power >= 1.4 ? -3 : 0 });
    }
    if (e.type === 'brewStep') { if (mine) play(e.good ? 'brewStep' : 'nope', e.good ? { pitch: (e.presses || 1) * 2 - 2 } : {}); return; }
    const id = ROUTE[e.type]; if (!id) return;
    if (e.pid && !mine && (id === 'nope' || id === 'entered' || id === 'brewStart')) return;   // someone else's own business
    if (e.type === 'snatched' || e.type === 'splash') return play(id, { vol: 0.7 });
    return play(id);
  }

  function setMuted(m) {
    muted = !!m; sfx.muted = muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch {}
    if (!muted) sfx.unlock();
  }
  return { onEvent, play, setMuted, get muted() { return muted; }, sfx, played };
}
