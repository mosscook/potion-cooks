---
summary: The chart of the route, the fog of places nobody has been, and the markers that guide the steerer.
status: live
code: src/sim/map.js, src/game/map-view.js, src/game/nav-marker.js, src/content/map.js, src/sim/towers.js, src/game/symbols.js, src/game/map-bag.js, src/sim/calls.js, src/game/features/calls.js
updated: 2026-12-23
---
## The chart

The :map: Map station is a round plan table in the middle of the cabin. Its view is a chart of the whole route, drawn top down, running left to right with the town at the right end so it fits an iPad held sideways.

The chart shows height contours, rocks, the creek and log bridge, the sand, the high places (a pale outer ring means only the Beast can get up) and the town. On it are the cafe, everyone out as an avatar, your markers and the Bird's [beacons](overseer#towers). Everything else waits in the [bag](#the-bag), so the chart stays easy to read.

![The Map station's chart, fogged except along the path walked so far](img/map.jpg "The chart: clear along the way the cafe has come, fog everywhere else.")

## Fog

The chart is **fog** except where the cafe has been. Places are uncovered by being near them:

- The **beetle** uncovers about **9** around itself as it walks.
- A **Beast** outside uncovers **16** around itself. Its scouting circle shows on the chart.
- The **Bird** uncovers **9** around itself. Its Scout and its Beacon uncover more (see [Towers](overseer#towers)).
- The Waiter doesn't scout.

The town's sign shows through the fog, so you always know where you are going. Every player in the cafe sees the same chart.

## Markers

Tap visited ground to place the next **marker**. You can have up to **6**, numbered in order, with a dotted line from the beetle through them. Tap a marker to remove it. Tapping in the fog does nothing.

The steerer sees only the **first** marker, as a tall gold beacon in the forest. When the beetle walks within **6** of it, that marker is reached and the next one rises. Gold pins on the cabin's plan table count the markers still out.

Drag the chart to look along the route. A centre button in the right corner brings it back to the beetle.

## The bag

The :pack: **bag** in the bottom left corner holds the chart's extra layers, called **lenses**. Tap it and a row of lenses opens beside it, each with a count of how many there are on the ground you have uncovered:

- :emberberry: **Forage**: the ingredient plants, as little diamonds in their colour.
- :trap: **Traps**: every spotted trap, with a badge showing the avatar that can clear it.
- :mine: **Mines**: every spotted mine still floating.
- :wave: **Nests**: the swarm nests on scouted ground, the next one with its wave number, hatched ones in grey.
- :talk: **Travellers**: everyone you have met. A traveller's badge pulses while they wait for a trinket and dims once helped.

Tap a lens to show its layer and tap it again to hide it. You can have several lit at once, and the bag remembers them on your device. The bag's rim lights up while any lens is on. Tap anywhere else to put the bag away. With a keyboard, **B** opens and shuts it. With a controller, **Y** opens it, the D-pad moves along the lenses, **A** turns one on or off and **B** shuts it.

Some things show even with their lens off, because they need doing now. A nest whose wave is ripe or about to hatch shows as its ring, a trap that is holding someone shows as a pulsing dot, and a garnish the Bar has **pinned** shows as a jar badge in its colour on its nearest ripe plant (see [Calls across the room](bar#calls-across-the-room)).

> [!note] Why a bag
> With everything on at once the chart filled up with icons. Now it shows the route, and you open the bag when you want to look for something.

> [!tip] Scout, then plan
> Send a Beast ahead to clear the fog, then mark a path past the ripe plants and into the next hollow. The steerer just follows the gold beacon.

The [Bird](overseer#towers) can point the way from outside: its **Beacon** shows on the chart and on everyone's minimap as a star, even where nobody has been yet, and it clears the fog round it.

The **Navigator** bot follows markers too: with nobody at Steer, it walks to each one in turn, round the rocks, then back to the safe path. See [Bots](bots#navigator).

> [!plan] Not yet
> Markers aren't kept between runs, and the chart can't zoom.
