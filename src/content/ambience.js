// Where sounds come from and the sound of the night forest (Moss, 2026-12-17: "environmental immersiveness").
// Read by game/sound-place.js (pure: where a sound is, how loud and from which side you hear it, which places you
// are near) and audio/ambience.js (the forest's beds and calls, played live). First guesses, tune by ear.

// HEARING: how a sound at a place in the world reaches you (world units; a beetle is ~6 long).
//   near: full volume this close; past it the level falls as near / distance (rolloff 1), and fades to nothing
//   between fadeFrom and far (and a sound under `cut` is not played at all: a teammate foraging across the map
//   stays out of your ears). panWidth: how far left/right a sound can sit. behind: level of a sound right behind you.
//   cabin: within this of the beetle a sound is in or on the cafe, so the cabin walls don't muffle it.
//   heads-up events (waveWarn, boss) keep at least `cue` of their level however far away they are: you hear which
//   side they come from without losing them.
export const HEARING = {
  near: 7, fadeFrom: 70, far: 95, rolloff: 1, cut: 0.04,
  panWidth: 0.8, behind: 0.78,
  cabin: 5, cue: 0.75,
};

// The forest's beds (always-running loops, crossfaded by where you are) and calls (one-off sounds now and then).
//   level: the whole ambience under the sound effects. inside: its level while you are in the cabin (it is muffled too).
//   beds: wind (soft gusts), leaves (rustle), crickets, water (the creek), drone (the brambles' low hum), shimmer
//   (the glade's lantern tinkle). forest: the bed levels anywhere; each zone blends its own levels in by how close
//   you are (fade: from its edge to this far out). height: more wind and fewer crickets the higher you are (kite, crags).
//   steps: the beetle's footfalls (two a stride) by the ground under it; creak: chance a step also creaks.
export const AMBIENCE = {
  level: 0.5, inside: 0.6,
  beds: ['wind', 'leaves', 'crickets', 'water', 'drone', 'shimmer'],
  forest: { wind: 0.22, leaves: 0.28, crickets: 0.5, water: 0, drone: 0, shimmer: 0 },
  zones: {
    sand:    { fade: 10, beds: { wind: 0.42, leaves: 0.08, crickets: 0.25 } },
    creek:   { fade: 22, beds: { water: 0.7, crickets: 0.35, leaves: 0.2 } },
    bramble: { fade: 16, beds: { drone: 0.75, crickets: 0.08, leaves: 0.45, wind: 0.12, shimmer: 0 } },
    glade:   { fade: 9, beds: { shimmer: 0.6, crickets: 0.32, wind: 0.08, leaves: 0.18, drone: 0 } },
  },
  height: { from: 1.5, to: 12, wind: 0.75, crickets: -0.4, leaves: -0.2 },
  town: { wind: 0.06, leaves: 0.12, crickets: 0.22, water: 0, drone: 0, shimmer: 0 },
  // calls: every [min, max] seconds one of the place's calls plays somewhere around you (distance 0..1 = near..far)
  calls: {
    every: [3.5, 9],
    forest: ['owl', 'nightBird', 'twig', 'cricketSolo', 'owl', 'nightBird'],
    creek: ['frog', 'frog', 'plop', 'nightBird'],
    bramble: ['twig', 'whisperWind', 'twig', 'owl'],
    glade: ['chime', 'chime', 'nightBird', 'cricketSolo'],
    sand: ['twig', 'nightBird'],
    town: ['cricketSolo', 'owl'],
  },
  steps: { every: Math.PI, minSpeed: 0.25, vol: 0.5, creak: 0.22 },
};

// Warning sounds (game/sound-tells.js): hear trouble coming before you see it.
//   grumble: a patron in line with under `below` seconds of patience grumbles every every[1]..every[0] seconds (more
//   often as it runs out), up to `rise` semitones higher; only the `most` closest ones.
//   growl: once, as a craving spirit's need falls under `below` (it turns feral at 0).
//   sky: the nearest sky treasure within `within` twinkles every every[0]..every[1] seconds (when you are outside).
//   shadow: on foot within `near` of an awake bramble shadow: a heartbeat every beat[0] (at the edge) .. beat[1]
//   (right on you) seconds, and a whisper from the shadow every whisper[0..1] seconds.
//   loud: your own rolls and hard landings near the brambles (zone over `near`) play this much louder: they are
//   what the shadows hear (content/brambles.js hear.fast).
export const TELLS = {
  grumble: { below: 8, every: [0.9, 3.2], rise: 7, most: 2 },
  growl: { below: 14 },
  sky: { within: 34, every: [3, 5] },
  shadow: { near: 14, beat: [1.1, 0.42], whisper: [2.5, 5] },
  loud: { near: 0.3, boost: 1.7 },
};

// The ambience's one-off recipes (same recipe format as content/sounds.js, see audio/sfx.js).
export const AMBIENT_SOUNDS = {
  owl: { dur: 1.1, gain: 0.06, vary: 1.5, layers: [{ type: 'voice', wave: 'sine', pitch: 64, notes: [0, -2, 0], step: 0.32, vowels: 'uuo', glide: -1, env: { a: 0.06, hold: 0.4 }, level: 0.6, vib: { rate: 5, depth: 0.15 } }], verb: { size: 2.2, mix: 0.35 } },
  nightBird: { dur: 0.55, gain: 0.35, vary: 3, layers: [{ type: 'tone', wave: 'sine', pitch: 91, notes: [0, 5, 2], step: 0.12, glide: 3, glideEach: true, env: { a: 0.01, hold: 0.2 }, level: 0.5 }], verb: { size: 1.6, mix: 0.3 } },
  twig: { dur: 0.09, gain: 1, vary: 4, layers: [{ type: 'noise', color: 'white', filter: 'bandpass', freq: 2400, freqEnd: 1400, q: 2.5, env: { a: 0.001, hold: 0 }, level: 0.6 }, { type: 'tone', wave: 'triangle', pitch: 78, glide: -12, env: { a: 0.001, hold: 0 }, level: 0.25, dur: 0.04 }] },
  cricketSolo: { dur: 0.6, gain: 0.25, vary: 1, layers: [{ type: 'tone', wave: 'sine', pitch: 109, notes: [0, 0, 0, 0, 0, 0], step: 0.06, env: { a: 0.004, hold: 0.3 }, level: 0.5 }] },
  frog: { dur: 0.32, gain: 0.3, vary: 3, layers: [{ type: 'voice', wave: 'square', pitch: 45, notes: [0, 3], step: 0.13, vowels: 'ou', env: { a: 0.01, hold: 0.5 }, level: 0.45 }] },
  plop: { dur: 0.18, gain: 0.45, vary: 4, layers: [{ type: 'tone', wave: 'sine', pitch: 70, glide: 9, env: { a: 0.002, hold: 0 }, level: 0.6 }], verb: { size: 0.8, mix: 0.2 } },
  whisperWind: { dur: 1.6, gain: 1.2, vary: 2, layers: [{ type: 'noise', color: 'pink', filter: 'bandpass', freq: 600, freqEnd: 1500, q: 4, env: { a: 0.6, hold: 0.2 }, level: 1.4 }, { type: 'voice', wave: 'sawtooth', pitch: 50, notes: [0, 1, -1], step: 0.5, vowels: 'aio', env: { a: 0.4, hold: 0.3 }, level: 0.08 }], verb: { size: 2.6, mix: 0.4 } },
  chime: { dur: 1.4, gain: 0.55, vary: 5, layers: [{ type: 'tone', wave: 'sine', pitch: 93, notes: [0, 7], step: 0.18, env: { a: 0.002, hold: 0 }, level: 0.45, fm: { ratio: 3.5, index: 0.4, decay: 0.3 } }], verb: { size: 2.4, mix: 0.4 } },
  // the beetle's footfalls: soft ground, the creek, sand; and a chitin creak now and then
  step: { dur: 0.22, gain: 0.32, vary: 1.5, cooldown: 0.12, layers: [{ type: 'tone', wave: 'sine', pitch: 33, glide: -6, env: { a: 0.004, hold: 0.05 }, level: 0.8 }, { type: 'noise', color: 'brown', filter: 'lowpass', freq: 380, freqEnd: 120, env: { a: 0.002, hold: 0 }, level: 0.5, dur: 0.16 }] },
  stepWater: { dur: 0.3, gain: 1, vary: 2, cooldown: 0.12, layers: [{ type: 'noise', color: 'pink', filter: 'bandpass', freq: 900, freqEnd: 2600, q: 1.6, env: { a: 0.005, hold: 0.1 }, level: 0.55 }, { type: 'tone', wave: 'sine', pitch: 62, glide: 10, env: { a: 0.003, hold: 0 }, level: 0.25, dur: 0.12, at: 0.04 }] },
  stepSand: { dur: 0.24, gain: 0.7, vary: 1.5, cooldown: 0.12, layers: [{ type: 'noise', color: 'white', filter: 'bandpass', freq: 3400, freqEnd: 1800, q: 0.9, env: { a: 0.02, hold: 0.1 }, level: 0.35 }, { type: 'tone', wave: 'sine', pitch: 34, glide: -5, env: { a: 0.004, hold: 0 }, level: 0.4, dur: 0.15 }] },
  // warnings: an impatient grumble (pitched up as patience runs out), a hungry growl, a sky treasure's twinkle
  grumble: { dur: 0.45, gain: 0.5, vary: 1, cooldown: 0.25, layers: [{ type: 'voice', wave: 'sawtooth', pitch: 55, notes: [0, -1, 1, -2], step: 0.09, vowels: 'oau', env: { a: 0.02, hold: 0.5 }, level: 0.3, vib: { rate: 9, depth: 0.3 } }] },
  growl: { dur: 0.8, gain: 0.5, vary: 1.5, cooldown: 0.4, layers: [{ type: 'voice', wave: 'sawtooth', pitch: 41, notes: [0, 1, -1], step: 0.22, glide: -3, vowels: 'aou', env: { a: 0.08, hold: 0.5 }, level: 0.45, vib: { rate: 26, depth: 0.5 } }, { type: 'noise', color: 'brown', filter: 'lowpass', freq: 420, freqEnd: 200, env: { a: 0.1, hold: 0.4 }, level: 0.35 }], crush: 0.35 },
  skyTwinkle: { dur: 0.9, gain: 0.5, vary: 2, cooldown: 1, layers: [{ type: 'tone', wave: 'sine', pitch: 96, notes: [0, 4, 7, 12], step: 0.07, env: { a: 0.003, hold: 0 }, level: 0.4, fm: { ratio: 2.7, index: 0.3, decay: 0.2 } }], verb: { size: 1.8, mix: 0.35 }, echo: { time: 0.18, fb: 0.35, mix: 0.25 } },
  heartbeat: { dur: 0.42, gain: 0.8, vary: 0, cooldown: 0.3, layers: [{ type: 'tone', wave: 'sine', pitch: 31, glide: -4, env: { a: 0.005, hold: 0.1 }, level: 0.9, dur: 0.14 }, { type: 'tone', wave: 'sine', pitch: 29, glide: -4, env: { a: 0.005, hold: 0.1 }, level: 0.65, dur: 0.16, at: 0.19 }] },
  shadowWhisper: { dur: 1.3, gain: 0.9, vary: 2, cooldown: 1, layers: [{ type: 'noise', color: 'white', filter: 'bandpass', freq: 2600, freqEnd: 1700, q: 3, env: { a: 0.25, hold: 0.3 }, level: 0.5 }, { type: 'voice', wave: 'sawtooth', pitch: 57, notes: [0, -1, 2, -2, 0], step: 0.2, vowels: 'iyei', env: { a: 0.15, hold: 0.4 }, level: 0.06 }], verb: { size: 1.4, mix: 0.3 }, wobble: { rate: 5, depth: 0.4 } },
  creak: { dur: 0.5, gain: 0.35, vary: 3, cooldown: 0.4, layers: [{ type: 'tone', wave: 'sawtooth', pitch: 52, notes: [0, 1, 0, 2, 1], step: 0.07, glide: 2, env: { a: 0.03, hold: 0.5 }, level: 0.25, vib: { rate: 22, depth: 0.4 } }, { type: 'noise', color: 'pink', filter: 'bandpass', freq: 1300, q: 6, env: { a: 0.05, hold: 0.4 }, level: 0.15 }] },
};
