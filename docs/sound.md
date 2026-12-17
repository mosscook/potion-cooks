# Sound

Every sound effect is synthesized live with Web Audio from a small plain-data **recipe**. There are no
sample files, so sounds cost nothing to download and can be tweaked, varied and pitched at runtime.

| File | What |
| --- | --- |
| `src/audio/sfx.js` | The engine: `render(ctx, recipe)`, `renderOffline(recipe)`, `validate(recipe)`, and `createSfx({ bank })`, the player the game will use. |
| `src/audio/sfx-gen.js` | The generator: `generate(kind, seed, mood)` rolls a recipe of one of 12 kinds; `mutate(recipe, amount, seed)` nudges one. |
| `src/content/sounds.js` | The game's sound bank: one recipe per sim event type (`served`, `feral`, `stomp`, ...). |
| `src/audio/music.js` | Music: `arrange(song, bar, seed)` (pure: the notes of a bar), `createMusic({ ctx })` (the live player), `renderSongOffline(song)`. |
| `src/content/music.js` | Songs as plain data (`SONGS`), and which song plays where (`MUSIC_FOR`, e.g. `town: 'hollow'`). |
| `src/sfx.html` | The generator page (artifact "Spirit cafe sound generator", `npm run build` -> `dist/sfx/`; on the site at `/sfx.html`). |

## Recipes

A recipe has 1 to 4 layers plus shared effects:

```js
{ kind: 'chime', seed: 4, mood: 0.35, dur: 0.6, gain: 0.7, vary: 0.4,
  layers: [{ type: 'tone', wave: 'triangle', pitch: 81, notes: [0, 4, 7], step: 0.07,
             fm: { ratio: 3.5, index: 1.2, decay: 0.1 }, env: { a: 0.004, hold: 0 }, level: 0.6 }],
  echo: { time: 0.18, fb: 0.35, mix: 0.25 }, verb: { size: 1.6, mix: 0.2 }, crush: 0, wobble: { rate: 7, depth: 0.3 } }
```

- **tone**: an oscillator (`sine`, `triangle`, `square`, `sawtooth`) at a MIDI `pitch`, stepping through `notes`
  (semitones) every `step` seconds, with optional `glide`, vibrato (`vib`), FM bell partials (`fm`) and `detune` chorus.
- **noise**: seeded white, pink or brown noise through a sweeping filter (`freq` to `freqEnd`).
- **voice**: a buzzy oscillator through two vowel formants (`vowels: 'aou'`), for spirit gibberish and moans.
- `env: { a, hold }`: attack in seconds, then hold for that fraction of the note before it fades.
- `vary`: random pitch spread (semitones) each time the game plays it, so repeats don't sound identical.
- `cooldown`: least time between two plays of the same bank sound (default 0.05 s).

**Mood** (0 whimsical to 1 eerie) steers the generator: bright pentatonic and lydian runs at one end;
whole-tone, hirajoshi and diminished scales, slow wobble, detune, grit and longer reverb at the other.

## In the game

`src/game/sound.js` (`makeSound()`) plays the bank for every sim event in `main.js`'s `onEvents`, solo or online:

- Cafe-wide moments (served, feral, rush, stomp, won...) play for everyone in the cafe.
- A player's own moves (avatar jumps, swings and shots, stepping onto a station, brew-game steps,
  "can't do that" refusals) play only for that player. Avatar hits on patrons play for everyone.
- An entry's `also` list in `sounds.js` maps more event types onto one sound (all the refusals -> `nope`).
- `PERSONAL` in `game/sound.js` lists bank sounds only their own player hears (refusals, stepping on, picking,
  unloading, caches, townsfolk talk, shopping, boarding, picking an evolution); `SOFT` plays some event types quieter.
- Left silent on purpose (too frequent, or the bots' own business): `gait`, `grew`, `crew`, `crewMovingOn`,
  `navStop`/`navMoveOn`, `forageOut`/`foraged`/`foragePantryFull`, `towerHit`, `guestLeft`, `restEnd`, `lift`, `dev`.
- The speaker button in the top bar, next to the route (or **M**), mutes; it is remembered in `localStorage`.
- `createSfx` unlocks on the first touch (iPad Safari needs one), caps live voices at 12, gives each sound a
  short cooldown, and runs everything through a compressor. On iPad, Web Audio follows the silent mode.
- Nothing piles up: `render()` returns `free()` and, on a live context, unhooks every node it made once the
  sound's tail has rung out. Before this, each sound stayed wired to the bus and each echo left its feedback
  loop running for good, so a long session (four players' worth of events) slowly made the iPad stutter.
- The game player shares its reverb and echo (`sharedFx`): one convolver per room size (snapped to 0.25 s) and
  one echo loop per time/feedback setting, instead of building a convolver (an impulse-response FFT on the main thread)
  for every sound. Offline renders and the generator page keep their own exact fx.
  `test/audio/sfx-cleanup.test.js` plays 20 minutes of events on a fake graph and checks it stays small.

## Sound in the world

- **Where a sound comes from** (`src/game/sound-place.js`, pure, tested in Node): `sourceOf(e, S, myPid)` finds a
  sim event's place: its x/z, its spirit (`sid`, shadows too), its boss (`bid`), the other player who made it, or the
  cafe for cafe events. Your own moves, cafe-wide moments and hearsay (`rumour`) have no place and play centred as before.
  `hear(src, listener)` gives level (full within `near`, then near/distance, gone past `far`), pan (left/right of the
  way you face) and whether it is out in the world. Heads-up events (`waveWarn`, `boss`) stay loud from their side.
  Numbers: `HEARING` in `src/content/ambience.js`.
- **The listener** (`listenerNow` in main.js): your avatar or kite when you are out, else the beetle; facing the way
  the outside camera looks (the beetle's way in cabin views). In a cabin view the sfx player's outside bus closes a
  lowpass (`setMuffle`), so the world (and the ambience) sounds through the walls; sounds on the cafe don't.
- **Night forest ambience** (`src/audio/ambience.js`): six always-running beds (wind, leaves, crickets, creek
  water, the brambles' drone, the glade's tinkle) baked once into short loops, with levels from `bedLevels()` for
  where you are (glade, creek, brambles, sand zones and height, data in `AMBIENCE`), panned toward the creek /
  brambles / glade; plus a call (owl, night bird, frog, twig, chime...) every few seconds from the place you are in.
  Town has its own quiet set under the music.
- **Footfalls**: the beetle thuds at each footfall of its stride (`B.phase` passing a multiple of pi), splashing in
  the creek and hushing on the sand, sometimes with a creak; felt unmuffled aboard, heard from the beetle outside.
- `test/audio/sound-place.test.js` (places, hearing, zones, recipes) and `test/browser/sound-space.test.js`.

## Run music and warning sounds

- **Night Walk** (`SONGS.night`, `MUSIC_FOR.play`/`won`/`lost`) is an adaptive song: `song.moods` drops layers by mood
  (calm: piano + kalimba; busy: + bass, brushes, hats; wild: + kick, woodblock, musical saw). `musicMood(S, MOOD)`
  (game/sound-place.js) picks it: boss / swarm wave / `wildFerals` ferals near the cafe = wild; rush hour, a wave
  warning, any feral near, or `busyImpatient` patrons on the shell = busy. The client steps up at once and back down
  after `MOOD.hold` seconds; the scheduler is a bar ahead, so the next bar follows. `arrange(song, bar, seed, mood)`.
- **Stings** (`song.stings`): short phrases over the top from the next beat: `boss` on a boss arriving, `cleared` on
  `bossWon` / `waveCleared`, `won` reaching town. `music.sting(id)`; the generator page's Music tab has mood and
  sting buttons for the run song.
- **Warning sounds** (`game/sound-tells.js`, `TELLS` in content/ambience.js): a patron in line low on patience
  grumbles, faster and higher as it runs out (closest two only); a craving spirit growls once as it nears feral; the
  nearest sky treasure within reach twinkles every few seconds while you are outside. All placed through `hear()`.

## Shadows, ducking and voices

- **Bramble shadows** (`sound-tells.js`, `TELLS.shadow`): on foot (not aboard, not on the kite) within `near` of an
  awake shadow, a heartbeat in your head speeds up as it gets closer, and the shadow whispers from where it is.
  Near the brambles (`TELLS.loud`) your own rolls and hard landings play louder: that is the noise shadows hear.
- **Ducking**: `BIG` in game/sound.js lists the big moments (feral, boss, wave warning, wave, rush, feral hit, a
  boss won, a cleared wave, won/lost, molts, stomps) and how long they hold. They play straight to the sfx bus, and
  `sfx.duck()` turns the `small` bus (every other sound, the ambience) and the music bus down for that long.
- **A voice per spirit** (`src/game/spirit-voice.js`): `voiceOf(styleCode)` derives pitch (bigger, taller flames
  are lower), vowels (the base look), timbre (how it moves) and wobble (flicker); `say()` makes a few gibberish
  syllables, rising for a hello or question. `SPEAKS` in game/sound.js: a spirit speaks when it joins, pings the
  map, rings the bell, pauses or boards. Poking your spirit in the spirit maker (`onPoke`) makes it talk.

## Changing the bank

On the generator page, **Game sounds** lists each event: Play it, tap its name to edit it, or **Use mine** to
put the current sound in its place. Changes stay in that browser; **Copy changes** gives JSON to paste back
into `src/content/sounds.js`. `npm test` checks every bank recipe is valid and names an event the sim sends;
`test/browser/sfx.test.js` renders each one and checks it is audible and unclipped.

## Music

Songs are plain data in `src/content/music.js`, played live by `src/audio/music.js`; no audio files. A song has
8-bar **parts** (chords per bar with a bass note and a keys voicing, a kalimba `melody` and a musical-saw `lead` as
`[step, midi, length]` in 16th steps), two-bar **drum**, **comp** and **bass** patterns, an **intro** and a **form**
(the order the parts loop in). Form entries can `drop` layers, add the woodblock (`tok`), lift the kalimba an octave
(`up`), thin it out (`sparse`), or drop layers on the last bar (`dropLast`). `critters` are small sfx-generator
recipes dropped in quietly every few seconds.

- Instruments are tiny synths: FM electric piano with tremolo, plucky bass, kalimba (FM tine + echo), musical saw
  (gliding sine with vibrato), soft kick/snare/hat, woodblock, vinyl crackle. Everything goes through a lowpass,
  soft saturation and a slow pitch "wow" for the lofi feel.
- The scheduler runs every 200 ms and books a bar ahead (Web Audio clock), and jumps forward if the tab was asleep.
- Each bar has its own seeded variation (sparse kalimba, ghost hats), so passes differ a little.
- In the game, `makeSound().setMusicFor(S.phase)` is called each frame from `main.js`: `MUSIC_FOR[phase]` picks the
  song (only `town` has one now). It starts once audio is unlocked, follows mute, and fades out when the phase changes.
- Town hides the run's HUD, so `game/town-ui.js` has its own sound button (`#bTownSound`).
- To add a song: add it to `SONGS`, point a phase at it in `MUSIC_FOR`, and audition it on the sound generator's
  Music tab. `test/audio/music.test.js` checks the data; `test/browser/sfx.test.js` renders it offline and checks it is
  audible and unclipped.
