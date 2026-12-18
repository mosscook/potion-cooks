// Where a sound happens and how it reaches you (Moss, 2026-12-17). Pure: plain state in, plain numbers out, no
// Web Audio, so Node tests read it directly. game/sound.js uses it for every sim event and every frame.
//
//   sourceOf(e, S, myPid) -> { x, y, z, cue? } | null       null: not a place in the world (your own moves, the
//                                                           cafe-wide moments, hearsay), played as before, centred
//   hear(src, L, S, H) -> { vol, pan, outside }             L: the listener (see below), H: content HEARING
//   zonesAt(world, L, Z) -> { glade, creek, bramble, sand: 0..1, dirs: { water, drone, shimmer }: {x, z} | null }
//   bedLevels(zones, L, A, town) -> { wind, leaves, ... }   the ambience beds for where you are (content AMBIENCE)
//
// The listener: { x, y, z, fx, fz, inside, ground }: where you hear from (your avatar out in the world, or the beetle
// while you are aboard), the way you face on the ground (fx, fz: unit vector), whether you are in the cabin, and the
// ground height under you (for the wind up high).

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fin = v => typeof v === 'number' && Number.isFinite(v);

// hearsay: an event that names a place it isn't happening at
const HEARSAY = new Set(['rumour', 'bossRumour']);
// heads-up events whose place says which way trouble is coming: heard from that side however far
const CUES = new Set(['waveWarn', 'boss']);
// things that happen in or on the cafe itself, though the event names no place
const AT_CAFE = new Set(['brewed', 'bot', 'cafeOpen', 'cafeClosed', 'forageIn', 'ferried', 'moltStart', 'molted', 'metaStart', 'metamorphosed',
  'metaStopped', 'growthReady', 'metaReady', 'bell', 'askBrew', 'empty', 'marked', 'unmarked']);

function spiritAt(S, sid) {
  if (sid == null) return null;
  if (sid < 0) for (const P of S.brambles || []) { const sh = P.shadows?.find(o => o.id === sid); if (sh) return sh; }
  return S.spirits?.find(o => o.id === sid) || null;
}
function playerAt(S, pid) {
  const p = S.players?.[pid]; if (!p) return null;
  if (p.av && fin(p.av.x)) return { x: p.av.x, y: p.av.y ?? 0, z: p.av.z };
  return { x: S.beetle.x, y: (S.beetle.y || 0) + 1.5, z: S.beetle.z };   // aboard
}

export function sourceOf(e, S, myPid) {
  if (!S || S.phase !== 'play' || !e || HEARSAY.has(e.type)) return null;
  const cue = CUES.has(e.type) || undefined;
  if (fin(e.x) && fin(e.z) && !(e.type === 'marked' || e.type === 'unmarked' || e.type === 'markReached')) return { x: e.x, y: fin(e.y) ? e.y : null, z: e.z, cue };
  const s = spiritAt(S, e.sid); if (s && fin(s.x)) return { x: s.x, y: s.y ?? null, z: s.z, cue };
  if (e.bid != null) { const b = S.bosses?.list?.find(o => o.id === e.bid); if (b && fin(b.x)) return { x: b.x, y: b.y ?? null, z: b.z, cue }; }
  const who = e.pid ?? (typeof e.by === 'string' ? e.by : null);
  if (who != null && who !== myPid) return playerAt(S, who);
  if (AT_CAFE.has(e.type)) return { x: S.beetle.x, y: (S.beetle.y || 0) + 1, z: S.beetle.z };
  return null;
}

// How a sound at src reaches the listener: level (0..1, 0 = don't bother playing it), pan (-1 left .. 1 right) and
// whether it is out in the world (through the cabin walls when you are inside) rather than in the cafe.
export function hear(src, L, S, H) {
  if (!src || !L) return { vol: 1, pan: 0, outside: false };
  const dx = src.x - L.x, dz = src.z - L.z, d = Math.hypot(dx, dz);
  let vol = d <= H.near ? 1 : (H.near / d) ** H.rolloff;
  if (d > H.fadeFrom) vol *= clamp(1 - (d - H.fadeFrom) / (H.far - H.fadeFrom), 0, 1);
  let pan = 0;
  if (d > 0.01) {
    const ux = dx / d, uz = dz / d, front = ux * L.fx + uz * L.fz, right = -(ux * L.fz) + uz * L.fx;   // right = (-fz, fx)
    pan = clamp(right * H.panWidth * Math.min(1, d / 2.5), -1, 1);
    if (front < 0) vol *= 1 + (H.behind - 1) * -front;
  }
  if (src.cue) vol = Math.max(vol, H.cue);
  if (vol < H.cut) vol = 0;
  const B = S?.beetle, outside = !B || Math.hypot(src.x - B.x, src.z - B.z) > H.cabin;
  return { vol: +vol.toFixed(3), pan: +pan.toFixed(3), outside };
}

// --------------------------------------------------------------- the places you can be near
const smooth = (edge, fade, d) => d <= edge ? 1 : d >= edge + fade ? 0 : 1 - (d - edge) / fade;
function rectDist(b, x, z) {   // 0 inside the patch's box
  const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1);
  return { d: Math.hypot(x - cx, z - cz), x: cx, z: cz };
}
export function zonesAt(world, L, Z) {
  const R = world.route, out = { glade: 0, creek: 0, bramble: 0, sand: 0, dirs: { water: null, drone: null, shimmer: null } };
  if (!L) return out;
  if (R.glade) {
    const d = Math.hypot(L.x - R.glade.x, L.z - R.glade.z);
    out.glade = smooth(R.glade.r, Z.glade.fade, d); if (out.glade > 0) out.dirs.shimmer = { x: R.glade.x, z: R.glade.z };
  }
  if (R.creek) {
    const d = Math.abs(L.z - R.creek.z);
    out.creek = smooth(R.creek.half, Z.creek.fade, d); if (out.creek > 0) out.dirs.water = { x: L.x, z: R.creek.z };
  }
  let best = null;
  for (const b of world.brambles || []) { const r = rectDist(b, L.x, L.z); if (!best || r.d < best.d) best = r; }
  if (best) { out.bramble = smooth(0, Z.bramble.fade, best.d); if (out.bramble > 0) out.dirs.drone = { x: best.x, z: best.z }; }
  if (R.sand) {
    const n = Math.hypot((L.x - R.sand.x) / R.sand.rx, (L.z - R.sand.z) / R.sand.rz), edge = Math.min(R.sand.rx, R.sand.rz);
    out.sand = smooth(0, Z.sand.fade, Math.max(0, n - 1) * edge);
  }
  return out;
}
// the beds' levels: the forest's, each nearby place blended in by how close you are, more wind up high
export function bedLevels(zones, L, A, town = false) {
  if (town) return { ...A.town };
  const lv = { ...A.forest };
  for (const id of ['sand', 'creek', 'bramble', 'glade']) {
    const w = zones[id] || 0, Zb = A.zones[id]?.beds; if (!(w > 0) || !Zb) continue;
    for (const k of Object.keys(Zb)) lv[k] = lv[k] * (1 - w) + Zb[k] * w;
  }
  const up = L && fin(L.ground) ? clamp((L.y - L.ground - A.height.from) / (A.height.to - A.height.from), 0, 1) : 0;
  if (up > 0) for (const k of ['wind', 'crickets', 'leaves']) lv[k] = Math.max(0, lv[k] + (A.height[k] || 0) * up);
  for (const k of A.beds) lv[k] = +clamp(lv[k] ?? 0, 0, 1).toFixed(3);
  return lv;
}
// the place whose calls play: the closest one you are well inside, else the forest
export function callZone(zones, town = false) {
  if (town) return 'town';
  let best = 'forest', w = 0.5;
  for (const id of ['glade', 'bramble', 'creek', 'sand']) if ((zones[id] || 0) > w) { best = id; w = zones[id]; }
  return best;
}

// --------------------------------------------------------------- the run's music mood (content/music.js MOOD)
// 'calm' | 'busy' | 'wild' from what is going on: a boss or a swarm wave is wild, so is a pack of ferals near the
// cafe; rush hour, a wave on its way, any feral close by or a grumbling line is busy.
export function musicMood(S, M) {
  if (!S || S.phase !== 'play') return 'calm';
  if (S.bosses?.list?.length || S.waves?.active) return 'wild';
  const B = S.beetle; let ferals = 0, imp = 0;
  for (const s of S.spirits || []) {
    if (s.state === 'feral' && Math.hypot(s.x - B.x, s.z - B.z) < M.near) ferals++;
    else if (s.state === 'impatient') imp++;
  }
  if (ferals >= M.wildFerals) return 'wild';
  if (S.crowd?.rush || S.waves?.warn || ferals > 0 || imp >= M.busyImpatient) return 'busy';
  return 'calm';
}
