---
summary: The stone golem bots that work stations nobody is working, how the cafe earns each one, and what they cost.
status: live
code: src/content/bots.js, src/sim/sim.js, src/sim/growth.js, src/sim/foragor.js, src/art/golems.js, src/art/foragor.js
updated: 2026-12-16
---
## Stone golems

Bots are little **stone golems**: rough stones stacked into bodies, each with a glowing rune in its job's colour. They work the stations nobody else is working. Switch them on and off at the :automate: Automate station, one toggle per bot.

Every bot costs Glow **every second it is on** (the Foragor costs Glow per trip instead), so switch them off when a person takes over.

## Every bot is an upgrade

A cafe starts with **no bots**. Each one is an **evolution** on the **Crew** branch of the [evolution tree](growth#the-evolution-tree): pick it at a molt and the cafe keeps that bot for good.

- **Navigator**, **Servor**, **Brewor** and **Foragor** are tier 1, so even a larva can have them.
- The **Launchor** is tier 2: it needs a beetle (with the launcher) and one Crew bot first.
- The :automate: Automate station opens once the cafe owns its first bot. Bots it doesn't own yet show there dim and dashed, and do nothing.

{{bots}}

## What each one does

### Navigator
A tall standing stone with a compass disc and a floating lantern stone. It walks the beetle along the **safe path** when nobody steers. It stops to open the cafe when a line of three builds up or four spirits crave nearby, for most groups, for every swarm, and now and then on its own. It holds the cafe open for 8 to 24 seconds (longer for a swarm, until it thins out).

### Servor
Squat, with a tabletop slab and a tray of cups. It serves the window from the rack, one drink every 1.6 seconds, while the cafe is open.

### Brewor
A boulder with a glowing belly and a ladle arm. When the rack drops below 8 it brews 2 of whatever the spirits want most, and it keeps a reserve of Glow back.

### Launchor
Low and braced, with one long throwing arm and a sling cup. It lobs drinks at craving and feral spirits **6 to 28** away, **ferals first**, and leads moving targets. It keeps one of a drink back if someone at the window wants it.

### Foragor
A little round golem with a woven basket on its back and a sprout on its head. Switched on, it waits until the cafe has stood still a moment, climbs out of the hatch, walks to the nearest ripe plant the family has **scouted** (the Map's fog is lifted there) within **20**, picks it and carries it back to the pantry. It never climbs to high places or goes into bramble mazes, and it hurries home when the cafe walks on. Each trip costs **1 Glow**.

## A family of bots

With all five bots on, the cafe can almost play itself, but it costs nearly 0.9 Glow a second plus the Foragor's trips, and the bots aren't as good as people. Use them to fill gaps. The **Tireless** evolution makes bots 30% cheaper. See [Growth](growth).

> [!note] Testing all the bots
> Open the game with `?dev` (for example potioncooks.com/play/?dev) and press the dashed :automate: button beside the sound button. Automate opens on any cafe and **every bot** can be switched on, without the upgrades. Press it again to go back to the bots the family owns.
