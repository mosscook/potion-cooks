# Sound

Every sound effect is synthesized live with Web Audio from a small plain-data **recipe**. There are no
sample files, so sounds cost nothing to download and can be tweaked, varied and pitched at runtime.

| File | What |
| --- | --- |
| `src/audio/sfx.js` | The engine: `render(ctx, recipe)`, `renderOffline(recipe)`, `validate(recipe)`, and `createSfx({ bank })`, the player the game will use. |
| `src/audio/sfx-gen.js` | The generator: `generate(kind, seed, mood)` rolls a recipe of one of 12 kinds; `mutate(recipe, amount, seed)` nudges one. |
| `src/content/sounds.js` | The game's sound bank: one recipe per sim event type (`served`, `feral`, `stomp`, ...). |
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
- The speaker button in the top bar, next to the route (or **M**), mutes; it is remembered in `localStorage`.
- `createSfx` unlocks on the first touch (iPad Safari needs one), caps live voices at 12, gives each sound a
  short cooldown, and runs everything through a compressor. On iPad, Web Audio follows the silent mode.

## Changing the bank

On the generator page, **Game sounds** lists each event: Play it, tap its name to edit it, or **Use mine** to
put the current sound in its place. Changes stay in that browser; **Copy changes** gives JSON to paste back
into `src/content/sounds.js`. `npm test` checks every bank recipe is valid and names an event the sim sends;
`test/browser/sfx.test.js` renders each one and checks it is audible and unclipped.
