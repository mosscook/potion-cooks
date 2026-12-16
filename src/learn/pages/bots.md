---
summary: The stone golem bots that work stations nobody is working, and what each one costs.
status: live
code: src/content/bots.js, src/sim/sim.js, src/art/golems.js
updated: 2026-12-16
---
## Stone golems

Bots are little **stone golems**: rough stones stacked into bodies, each with a glowing rune in its job's colour. They work the stations nobody else is working. Switch them on and off at the :automate: Automate station, one toggle per bot.

Every bot costs Glow **every second it is on**, so switch them off when a person takes over.

{{bots}}

## What each one does

### Navigator
A tall standing stone with a compass disc and a floating lantern stone. It walks the beetle along the **safe path** when nobody steers. It stops to open the cafe when a line of three builds up or four spirits crave nearby, for most groups, for every swarm, and now and then on its own. It holds the cafe open for 8 to 24 seconds (longer for a swarm, until it thins out).

### Servor
Squat, with a tabletop slab and a tray of cups. It serves the window from the rack, one drink every 1.6 seconds, while the cafe is open.

### Brewor
A boulder with a glowing belly and a ladle arm. When the rack drops below 8 it brews 2 of whatever the spirits want most, and it keeps a reserve of Glow back.

### Launchor
Low and braced, with a stone throwing arm and a sling cup. It lobs drinks at craving and feral spirits **6 to 28** away, **ferals first**, and leads moving targets. It keeps one of a drink back if someone at the window wants it.

## A family of bots

With all four bots on, the cafe can almost play itself, but it costs nearly 0.9 Glow a second and the bots aren't as good as people. Use them to fill gaps. The **Tireless** evolution makes bots 30% cheaper. See [Growth](growth).

> [!note] Larva
> A larva cafe has no bot dock. Automate opens when the cafe becomes a beetle.

## The Foragor

> [!plan] Being built
> A fifth bot, the **Foragor**, is in an open change. It is the first evolution on the Crew branch. When the cafe stands still it walks out to scouted plants within 20 and brings them back to the pantry, one per trip.
