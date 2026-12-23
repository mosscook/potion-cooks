---
summary: The stone golem bots that work stations nobody is working, how the cafe earns each one, and what they cost.
status: live
code: src/content/bots.js, src/sim/sim.js, src/sim/crew.js, src/content/crew.js, src/sim/growth.js, src/sim/foragor.js, src/art/golems.js, src/art/foragor.js
updated: 2026-12-23
---
## Stone golems

Bots are little **stone golems**: rough stones stacked into bodies, each with a glowing rune in its job's colour. They work the stations nobody else is working. Switch them on and off at the :automate: Automate station, one toggle per bot.

**A person comes first.** When someone works Steer, the Bar or Launch, that station's bot steps back and waits until they leave. The **Brewor** hands the Bar's orders over to you too, but keeps filling the rack from its own little kettle while you brew in the cauldron.

Every bot costs Glow **every second it is on** (the Foragor costs Glow per trip instead), so switch them off when a person takes over.

## Every bot is an upgrade

A cafe starts with **no bots**. Each one is an **evolution** on the **Crew** branch of the [evolution tree](growth#the-evolution-tree): pick it at a molt and the cafe keeps that bot for good.

- **Navigator**, **Servor**, **Brewor** and **Foragor** are tier 1, so even a larva can have them.
- The **Launchor** is tier 2: it needs a beetle (with the launcher) and one Crew bot first.
- The :automate: Automate station opens once the cafe owns its first bot. Bots it doesn't own yet show there dim and dashed, and do nothing.

{{bots}}

## What each one does

### Navigator
A tall standing stone with a compass disc and a floating lantern stone. It walks the beetle when nobody steers, and it thinks about what the family needs every half second, in this order:

- **Molt.** An evolution is picked and the Growth bar is full: it stops so the molt can start.
- **Change.** A larva with its evolutions: it walks to a hollow and beds down there to change. See [Life stages](life-stages).
- **Rest.** Under **30%** Glow it walks to a hollow up to 45 ahead (or 12 behind) and beds down until the sac is **90%** full. With no hollow in reach and under 15%, it rests where it is.
- **Hide.** A swarm is coming (or on) and the sac is under half: it hides in a hollow if one is within **18**, and gets up when the swarm has passed. With none that close, it stays and opens up for the swarm.
- **Wait for you.** An avatar is out more than **9** from the hatch, or the Bird is out at all: it waits, for up to a minute, then moves on.
- **Forage stop.** With the [Foragor](#foragor), when the pantry holds fewer than **6** (or a patron in line needs a garnish the shelf lacks): it stops on the path beside scouted ripe plants until the Foragor has picked them.
- **Markers.** It walks to the next marker set at the [Map station](map-station), round the rocks, then on to the next. A marker it can't reach twice comes off the map. With no markers, it walks to the nearest of the [Bird's](overseer#towers) beacons that the cafe hasn't been to.
- **The safe path**, otherwise. It stops to open the cafe when a line of three builds up or four spirits crave nearby, for most groups, for every swarm, and now and then on its own, holding it open for 8 to 24 seconds (longer for a swarm, until it thins out).

A toast says what it's doing when its plan changes. It leaves all of this to a person at Steer.

### Servor
Squat, with a tabletop slab and a tray of cups. It serves the window from the rack, one drink every 1.6 seconds, while the cafe is open, always to the patron **closest to giving up** first (the ones sipping on the shell before anyone). With a person at the Bar it steps back and leaves the whole window to them: no serving, not even a patron about to give up. Only while a [swarm wave](swarm-waves) is on does it hand out rack drinks beside you. It leaves alone the patron whose bottle is being brewed to order at the [Bar](bar).

### Brewor
A boulder with a glowing belly and a ladle arm. When the rack drops below 8 it brews 2 of what's wanted most: drinks the line wants first, then spirits craving nearby. It keeps a reserve of Glow back, and under 25% Glow it only brews a drink someone in line is waiting for. It leaves an ingredient on the shelf when a patron in line needs it as a garnish.

**At the Bar.** With nobody at the [Bar](bar) and the cafe open, the Brewor also brews to order: it takes the patron at the front, brews its drink, picks the jar that fits best and slides the bottle down the bar. It isn't perfect on purpose: it misses some of its brewing moves, now and then picks the wrong jar, and sometimes slides a bottle a little off. A person stepping up to the Bar takes over at once. Its bottles tip like anyone's but never start a streak or a delight's growth and pebbles.

It shares the cauldron's corner with you. It brews in its own little kettle beside the cauldron, so a person at the Bar and the Brewor can each have a batch on at the same time, and it counts your batch as on its way and brews something else. Its progress shows as a ring above the drink buttons.

### Launchor
Low and braced, with one long throwing arm and a sling cup. It lobs drinks at craving and feral spirits **6 to 28** away and leads moving targets. **Ferals near an avatar outside or near a tower come first**, then other ferals. With the cafe open and someone (or the Servor) at the window, it leaves craving patrons nearer than 20 to walk up to the window and keeps its drinks for the far ones, striders and ferals. With nothing on the rack for a feral, it lobs **white brew** while the sac is over 40%. It keeps one of a drink back if someone at the window wants it. It leaves the launcher to a person at Launch.

### Resting
While the cafe is bedded down, by a person or the Navigator, the bots **doze**: they cost no Glow, and the Servor, Brewor and Launchor start nothing new (a brew already on finishes).

### Foragor
A little round golem with a woven basket on its back and a sprout on its head. Switched on, it waits until the cafe has stood still a moment, climbs out of the hatch, walks to the nearest ripe plant the family has **scouted** (the Map's fog is lifted there) within **20**, picks it and carries it back to the pantry. It never climbs to high places or goes into bramble mazes, and it hurries home when the cafe walks on. Each trip costs **1 Glow**. It goes first for a garnish a patron in line needs and the pantry lacks, won't go for a plant with a feral within 7, and turns back if one comes near. With the Navigator on, the cafe stops for it when the pantry runs low.

## A family of bots

With all five bots on, the cafe can almost play itself, but it costs nearly 0.9 Glow a second plus the Foragor's trips, and the bots aren't as good as people. Use them to fill gaps. The **Tireless** evolution makes bots 30% cheaper. See [Growth](growth).

> [!note] Testing all the bots
> Open the game with `?dev` (for example potioncooks.com/play/?dev) and press the dashed :automate: button beside the sound button. Automate opens on any cafe and **every bot** can be switched on, without the upgrades. Press it again to go back to the bots the family owns.
