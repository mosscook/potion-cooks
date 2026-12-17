// Music: songs as plain data, played live by src/audio/music.js (no audio files). Times are in 16th-note
// steps (16 to a bar of 4/4). Notes are MIDI numbers (60 = middle C).
//
// A song has parts (8 bars each) and a form (the order parts play in, then it loops back to the start).
//   chords[bar]: { bass: root note, keys: [notes of the chord voicing] }
//   melody: [[step, note, length in steps]] on the kalimba; lead: the same on the wobbly saw (musical saw)
//   drums: 16-step strings per bar (a digit is how hard, 1 soft..9 hard, '.' a rest), two bars that alternate
//   comp/bass: per-bar patterns, two that alternate. Bass notes: R root, 5 fifth, O octave, A a half step
//   under the next bar's root (a chromatic walk-up), b the flat seventh.
// A form entry can add or drop layers: drop: ['drums'] for a breather, tok: true for the woodblock, up: 12 for
// the kalimba an octave up, sparse: 0..1 chance each kalimba note is left out (a little different each pass).
// critters: now and then a tiny forest sound from the sfx generator (kind/seed/mood) drifts by, quietly.

export const SONGS = {
  hollow: {
    name: 'Mushroom Hollow',
    about: 'Lofi for the town between runs: dusty drums, a sleepy electric piano, a kalimba hook with a few wrong-way-round notes, and a musical saw that wanders in for the middle.',
    bpm: 76, swing: 0.62, gain: 0.5,
    drums: {
      kick:  ['9.....6..7......', '9.....6...7..5..'],
      snare: ['....7.......7...', '....7.......7..3'],
      hat:   ['5.3.6.3.5.3.6.3.', '5.3.6.3.5.3.6.35'],
      tok:   ['......6.....4...', '...5......6.....'],
    },
    comp: [[[0, 6, 0.8], [7, 7, 0.6]], [[0, 3, 0.7], [3, 5, 0.55], [10, 6, 0.6]]],
    bass: [[[0, 'R', 5, 0.9], [6, 'R', 2, 0.55], [8, '5', 4, 0.7], [14, 'A', 2, 0.5]], [[0, 'R', 3, 0.85], [3, 'O', 2, 0.5], [8, 'b', 3, 0.65], [11, '5', 3, 0.6], [14, 'A', 2, 0.5]]],
    parts: {
      A: {
        chords: [
          { name: 'Fmaj9', bass: 41, keys: [57, 60, 64, 67] },
          { name: 'Am7', bass: 45, keys: [55, 57, 60, 64] },
          { name: 'Bbmaj9', bass: 46, keys: [57, 60, 62, 65] },
          { name: 'Bbm6', bass: 46, keys: [55, 58, 61, 65] },
          { name: 'Fmaj9/C', bass: 48, keys: [57, 60, 64, 67] },
          { name: 'D7#9', bass: 50, keys: [54, 60, 65, 69] },
          { name: 'Gm9', bass: 43, keys: [58, 62, 65, 69] },
          { name: 'C13b9', bass: 48, keys: [58, 61, 64, 69] },
        ],
        melody: [
          [0, 72, 2], [3, 69, 2], [6, 72, 2], [8, 76, 5], [14, 74, 2],
          [16, 72, 3], [19, 67, 2], [22, 69, 6],
          [32, 74, 2], [35, 77, 2], [38, 81, 3], [42, 79, 2], [44, 77, 4],
          [48, 77, 2], [50, 76, 2], [52, 73, 3], [56, 72, 6],
          [64, 72, 2], [67, 69, 2], [70, 72, 2], [72, 76, 4], [76, 79, 2],
          [80, 78, 2], [82, 77, 2], [84, 74, 3], [88, 72, 4],
          [96, 70, 2], [98, 74, 2], [100, 77, 2], [102, 81, 4], [108, 79, 2],
          [112, 78, 2], [114, 76, 2], [116, 73, 2], [118, 70, 2], [120, 69, 6],
        ],
      },
      B: {
        chords: [
          { name: 'Dbmaj9', bass: 49, keys: [53, 56, 60, 63] },
          { name: 'Ebmaj9', bass: 51, keys: [55, 58, 62, 65] },
          { name: 'Fmaj9', bass: 41, keys: [57, 60, 64, 67] },
          { name: 'Am7', bass: 45, keys: [55, 57, 60, 64] },
          { name: 'Gm9', bass: 43, keys: [58, 62, 65, 69] },
          { name: 'Bbm6', bass: 46, keys: [55, 58, 61, 65] },
          { name: 'E7#5', bass: 40, keys: [56, 60, 62, 64] },
          { name: 'C9sus', bass: 48, keys: [58, 62, 65, 67] },
        ],
        melody: [[4, 84, 1], [6, 87, 1], [10, 80, 2], [36, 86, 1], [38, 89, 2], [68, 84, 1], [70, 81, 1], [74, 88, 2], [100, 86, 1], [102, 89, 1], [106, 82, 2], [118, 79, 1], [120, 84, 2]],
        lead: [
          [0, 75, 8], [8, 72, 6],
          [16, 74, 8], [24, 77, 6],
          [32, 76, 12], [44, 72, 4],
          [48, 76, 6], [54, 79, 8],
          [64, 77, 8], [72, 74, 6],
          [80, 73, 6], [86, 70, 8],
          [96, 72, 6], [102, 68, 8],
          [112, 74, 4], [116, 77, 4], [120, 79, 8],
        ],
      },
    },
    intro: { part: 'A', bars: 2, drop: ['drums', 'bass', 'kalimba'] },
    form: [
      { part: 'A' },
      { part: 'A', tok: true, sparse: 0.2 },
      { part: 'B', tok: true },
      { part: 'A', up: 12, sparse: 0.35, dropLast: ['drums'] },
    ],
    critters: { every: [7, 16], level: 0.22, sounds: [
      { kind: 'bubble', seed: 3, mood: 0.25 }, { kind: 'murmur', seed: 5, mood: 0.15 },
      { kind: 'blip', seed: 9, mood: 0.6 }, { kind: 'bubble', seed: 11, mood: 0.5 }, { kind: 'murmur', seed: 21, mood: 0.4 },
    ] },
  },
  // Runs (Moss, 2026-12-17: "music during runs that follows the action"). One song in three moods: the game picks
  // the mood from what is going on (game/sound-place.js musicMood) and the next bar follows. A mood drops layers
  // (calm: piano and kalimba; busy: bass, brushes and hats come in; wild: the kick, woodblock and the musical saw).
  // stings: short phrases played over the top at the next beat for big moments ([step, inst, note, len, vel]).
  night: {
    name: 'Night Walk',
    about: 'Wandering music for the runs, in D dorian: a sleepy piano, a kalimba that tiptoes, and, when the forest gets busy, brushes, a walking bass and finally the kick and the musical saw.',
    bpm: 72, swing: 0.58, gain: 0.34,
    drums: {
      kick:  ['9.......6.......', '9.....5...6.....'],
      snare: ['....6.......6...', '....6.......6..2'],
      hat:   ['4.2.4.2.4.2.4.2.', '4.2.4.2.4.2.4.24'],
      tok:   ['.......5.......3', '...4.......5....'],
    },
    comp: [[[0, 6, 0.7]], [[0, 4, 0.6], [8, 6, 0.5]]],
    bass: [[[0, 'R', 6, 0.85], [8, '5', 4, 0.65], [14, 'A', 2, 0.5]], [[0, 'R', 4, 0.8], [6, 'O', 2, 0.5], [8, 'b', 4, 0.6], [14, 'A', 2, 0.5]]],
    parts: {
      A: {
        chords: [
          { name: 'Dm9', bass: 38, keys: [53, 57, 60, 64] },
          { name: 'Bbmaj7', bass: 46, keys: [50, 53, 57, 62] },
          { name: 'Gm9', bass: 43, keys: [58, 62, 65, 69] },
          { name: 'A7b9', bass: 45, keys: [55, 58, 61, 64] },
          { name: 'Dm9', bass: 38, keys: [53, 57, 60, 64] },
          { name: 'Fmaj7/C', bass: 48, keys: [52, 57, 60, 64] },
          { name: 'Ebmaj7#11', bass: 39, keys: [55, 58, 62, 69] },
          { name: 'A7sus', bass: 45, keys: [55, 57, 62, 64] },
        ],
        melody: [
          [0, 74, 2], [4, 77, 2], [8, 76, 4], [14, 72, 2],
          [16, 74, 6], [24, 69, 4],
          [32, 70, 2], [36, 74, 2], [40, 77, 4], [46, 76, 2],
          [48, 74, 8],
          [64, 72, 2], [67, 74, 2], [70, 77, 3], [76, 81, 4],
          [80, 79, 2], [83, 77, 2], [86, 76, 6],
          [96, 75, 2], [99, 74, 2], [102, 70, 4], [108, 79, 4],
          [112, 76, 4], [118, 73, 2], [120, 74, 6],
        ],
        lead: [[0, 62, 8], [16, 65, 8], [32, 67, 8], [48, 69, 12], [64, 65, 8], [80, 67, 8], [96, 63, 8], [112, 61, 8]],
      },
      B: {
        chords: [
          { name: 'Bbmaj9', bass: 46, keys: [57, 60, 62, 65] },
          { name: 'Am7', bass: 45, keys: [55, 57, 60, 64] },
          { name: 'Gm9', bass: 43, keys: [58, 62, 65, 69] },
          { name: 'Fmaj9', bass: 41, keys: [57, 60, 64, 67] },
          { name: 'Bbm6', bass: 46, keys: [55, 58, 61, 65] },
          { name: 'Am7', bass: 45, keys: [55, 57, 60, 64] },
          { name: 'Gm9', bass: 43, keys: [58, 62, 65, 69] },
          { name: 'A7#5', bass: 45, keys: [55, 61, 65, 67] },
        ],
        melody: [
          [0, 77, 3], [4, 81, 2], [8, 79, 6],
          [16, 76, 4], [22, 72, 4],
          [32, 74, 2], [35, 77, 2], [38, 81, 4], [44, 84, 2],
          [48, 81, 6],
          [64, 77, 3], [68, 76, 3], [72, 74, 6],
          [80, 73, 2], [82, 74, 2], [84, 77, 4],
          [96, 79, 4], [102, 74, 4], [108, 72, 2],
          [112, 73, 4], [116, 76, 4], [120, 79, 6],
        ],
        lead: [[0, 69, 8], [8, 72, 6], [16, 74, 10], [28, 72, 4], [32, 77, 8], [40, 76, 6], [48, 74, 12], [64, 72, 8], [72, 70, 6], [80, 69, 10], [96, 70, 8], [104, 74, 6], [112, 73, 8], [120, 76, 8]],
      },
    },
    intro: { part: 'A', bars: 2, drop: ['drums', 'bass', 'kalimba'] },
    form: [
      { part: 'A', sparse: 0.3 },
      { part: 'A' },
      { part: 'B' },
      { part: 'A', up: 12, sparse: 0.4 },
    ],
    moods: {
      calm: { drop: ['kick', 'snare', 'hat', 'tok', 'bass', 'lead'] },
      busy: { drop: ['kick', 'tok', 'lead'] },
      wild: { drop: [], tok: true },
    },
    stings: {
      // a boss arrives: a low falling minor line on the saw over a big kick
      boss: [[0, 'kick', 0, 1, 1], [0, 'lead', 74, 3, 1], [3, 'lead', 70, 3, 1], [6, 'lead', 67, 3, 1], [9, 'lead', 61, 8, 1], [0, 'bass', 38, 6, 1], [9, 'bass', 37, 8, 1], [9, 'kick', 0, 1, 0.8]],
      // a boss won over or a wave cleared: a rising kalimba flourish
      cleared: [[0, 'kalimba', 74, 1, 0.9], [1, 'kalimba', 77, 1, 0.9], [2, 'kalimba', 81, 1, 0.9], [3, 'kalimba', 84, 2, 1], [5, 'kalimba', 86, 4, 1], [3, 'keys', 62, 6, 0.7], [3, 'keys', 65, 6, 0.7], [3, 'keys', 69, 6, 0.7]],
      // home to town: the hook, bright
      won: [[0, 'kalimba', 74, 2, 1], [2, 'kalimba', 77, 2, 1], [4, 'kalimba', 81, 2, 1], [6, 'kalimba', 86, 6, 1], [0, 'keys', 57, 8, 0.8], [0, 'keys', 62, 8, 0.8], [0, 'keys', 65, 8, 0.8], [0, 'keys', 69, 8, 0.8], [0, 'bass', 38, 8, 0.9]],
    },
  },
};

// which song plays where (game/sound.js setMusic)
export const MUSIC_FOR = { town: 'hollow', play: 'night', won: 'night', lost: 'night' };
// how the game picks the run's mood (game/sound-place.js musicMood): ferals within `near` of the cafe count; this many
// make it wild (a boss or a swarm wave always does); `hold` seconds before the music calms down a step again
export const MOOD = { near: 40, wildFerals: 3, busyImpatient: 2, hold: 8 };
