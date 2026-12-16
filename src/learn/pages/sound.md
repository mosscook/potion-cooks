---
summary: How the game's sound effects and music are made, and the generator page for making new ones.
status: live
code: src/audio/sfx.js, src/audio/sfx-gen.js, src/audio/music.js, src/content/sounds.js, src/content/music.js, src/game/sound.js, src/sfx.html
updated: 2026-12-16
---
## Every sound is made live

Potion Cooks has **no sound files**. Every effect is synthesized as it plays, from a tiny recipe: tones, noise and buzzy "voices" through filters, echo and reverb. That means sounds cost nothing to download and can vary a little every time, so repeats never sound identical.

The sounds sit somewhere between **whimsical** (bright chimes and runs) and **eerie** (wobbly, detuned, echoing): a cosy cafe in a spooky forest.

## In the game

Every moment in the game has a sound: a serve, a feral turning, a stomp, a jump, a brew step, picking an ingredient, a feral thumping the cafe, a boss coiling or diving, a shadow hearing you in the brambles, a pause, a pebble earned. Moments that matter to the whole cafe (a serve, a swarm, a win, a boss) play for everyone; your own moves (picking, talking to townsfolk, shopping, climbing aboard) play just for you.

Quiet moments get quiet sounds: a patron leaving happy, a guest sitting down, the cafe opening when it stops.

Press [[M]] or the sound button to turn sound on or off. In town the button sits beside your pebbles.

## Music

**Mushroom Hollow** plays in town between runs: lofi with dusty drums, a sleepy electric piano, a kalimba hook with a few wrong-way-round notes, and a musical saw that wanders in for the middle. Little forest critters chirp and mumble now and then. Like the sound effects, it is played live from notes written as data (no music files), so each pass comes out a little different. It fades in when you reach town and out when you set off.

## The sound generator

The **sound generator** page ([potioncooks.com/sfx.html](/sfx.html)) rolls new sounds of a dozen kinds, along a mood slider from whimsical to eerie. You can nudge a sound, keep it, and assign it to a game moment. It writes the game's sound bank. Its **Music** tab plays the songs.

> [!build] For builders
> The engine, the generator and the recipe format are documented in the repository's `docs/sound.md`.
