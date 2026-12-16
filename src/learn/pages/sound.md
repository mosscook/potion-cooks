---
summary: How the game's sound effects are made, and the generator page for making new ones.
status: live
code: src/audio/sfx.js, src/audio/sfx-gen.js, src/content/sounds.js, src/game/sound.js, src/sfx.html
updated: 2026-12-16
---
## Every sound is made live

Potion Cooks has **no sound files**. Every effect is synthesized as it plays, from a tiny recipe: tones, noise and buzzy "voices" through filters, echo and reverb. That means sounds cost nothing to download and can vary a little every time, so repeats never sound identical.

The sounds sit somewhere between **whimsical** (bright chimes and runs) and **eerie** (wobbly, detuned, echoing): a cosy cafe in a spooky forest.

## In the game

Every moment in the game has a sound: a serve, a feral turning, a stomp, a jump, a brew step. Moments that matter to the whole cafe (a serve, a swarm, a win) play for everyone; your own moves play just for you.

Press [[M]] or the sound button to turn sound on or off.

## The sound generator

The **sound generator** page ([potioncooks.com/sfx.html](/sfx.html)) rolls new sounds of a dozen kinds, along a mood slider from whimsical to eerie. You can nudge a sound, keep it, and assign it to a game moment. It writes the game's sound bank.

> [!build] For builders
> The engine, the generator and the recipe format are documented in the repository's `docs/sound.md`.
