---
summary: The stone golem bots that work stations nobody is working, and what each one costs.
status: live
code: src/content/bots.js, src/sim/sim.js, src/sim/crew.js, src/content/crew.js, src/art/golems.js
updated: 2026-12-16
---
## Stone golems

Bots are little **stone golems**: rough stones stacked into bodies, each with a glowing rune in its job's colour. They work the stations nobody else is working. Switch them on and off at the :automate: Automate station, one toggle per bot.

Every bot costs Glow **every second it is on**, so switch them off when a person takes over.

{{bots}}

## What each one does

### Navigator
A tall standing stone with a compass disc and a floating lantern stone. It walks the beetle when nobody steers, and it thinks about what the family needs every half second, in this order:

- **Molt.** An evolution is picked and the Growth bar is full: it stops so the molt can start.
- **Change.** A larva with its evolutions: it walks to a hollow and beds down there to change. See [Life stages](life-stages).
- **Rest.** Under **30%** Glow it walks to a hollow up to 45 ahead (or 12 behind) and beds down until the sac is **90%** full. With no hollow in reach and under 15%, it rests where it is.
- **Hide.** A swarm is coming (or on) and the sac is under half: it hides in a hollow if one is within **18**, and gets up when the swarm has passed. With none that close, it stays and opens up for the swarm.
- **Wait for you.** An avatar is out more than **9** from the hatch, or the Overseer is out at all: it waits, for up to a minute, then moves on.
- **Forage stop.** With the [Foragor](#the-foragor), when the pantry holds fewer than **6** (or a ticket wants a topping the shelf lacks): it stops on the path beside scouted ripe plants until the Foragor has picked them.
- **Markers.** It walks to the next marker set at the [Map station](map-station), round the rocks, then on to the next. A marker it can't reach twice comes off the map.
- **The safe path**, otherwise. It stops to open the cafe when a line of three builds up or four spirits crave nearby, for most groups, for every swarm, and now and then on its own, holding it open for 8 to 24 seconds (longer for a swarm, until it thins out).

A toast says what it's doing when its plan changes. It leaves all of this to a person at Steer.

### Servor
Squat, with a tabletop slab and a tray of cups. It serves the window from the rack, one drink every 1.6 seconds, while the cafe is open, always to the patron **closest to giving up** first (the ones sipping on the shell before anyone). With a person at the Counter it steps back and only rescues patrons about to give up, leaving orders, hand-offs and the streak to them. With nobody at the Counter, it writes a **ticket** for a patron whose drink isn't on the rack, so the Brewor and Brew can see what's coming.

### Brewor
A boulder with a glowing belly and a ladle arm. When the rack drops below 8 it brews 2 of what's wanted most: drinks owed on the **ticket rail** first, then the line, then spirits craving nearby. It keeps a reserve of Glow back, and under 25% Glow it only brews a drink someone in line is waiting for. It leaves an ingredient on the shelf when a ticket wants it as a topping.

### Launchor
Low and braced, with a stone throwing arm and a sling cup. It lobs drinks at craving and feral spirits **6 to 28** away and leads moving targets. **Ferals near an avatar outside or near a tower come first**, then other ferals. With the cafe open and someone (or the Servor) at the window, it leaves craving patrons nearer than 20 to walk up to the window and keeps its drinks for the far ones, striders and ferals. With nothing on the rack for a feral, it lobs **white brew** while the sac is over 40%. It keeps one of a drink back if someone at the window wants it.

### Resting
While the cafe is bedded down, by a person or the Navigator, the bots **doze**: they cost no Glow, and the Servor, Brewor and Launchor start nothing new (a brew already on finishes).

## A family of bots

With all four bots on, the cafe can almost play itself, but it costs nearly 0.9 Glow a second and the bots aren't as good as people. Use them to fill gaps. The **Tireless** evolution makes bots 30% cheaper. See [Growth](growth).

> [!note] Larva
> A larva cafe has no bot dock. Automate opens when the cafe becomes a beetle.

## The Foragor

> [!plan] Being built
> A fifth bot, the **Foragor**, is in an open change. It is the first evolution on the Crew branch. When the cafe stands still it walks out to scouted plants within 20 and brings them back to the pantry, one per trip.

When the Navigator is on, it stops the cafe for the Foragor when the pantry runs low. The Foragor goes first for a topping a ticket is waiting for, won't go for a plant with a feral within 7, and turns back if one comes near.
