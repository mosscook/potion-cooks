---
summary: The chart of the route, the fog of places nobody has been, and the markers that guide the steerer.
status: live
code: src/sim/map.js, src/game/map-view.js, src/game/nav-marker.js, src/content/map.js, src/sim/waymarks.js
updated: 2026-12-18
---
## The chart

The :map: Map station is a round plan table in the middle of the cabin. Its view is a chart of the whole route, drawn top down, running left to right with the town at the right end so it fits an iPad held sideways.

The chart shows height contours, rocks, the creek and log bridge, the sand, the high places (a pale outer ring means only the Beast can get up), ingredient plants as little diamonds in their colour, and the town.

![The Map station's chart, fogged except along the path walked so far](img/map.jpg "The chart: clear along the way the cafe has come, fog everywhere else.")

## Fog

The chart is **fog** except where the cafe has been. Places are uncovered by being near them:

- The **beetle** uncovers about **9** around itself as it walks.
- A **Beast** outside uncovers **16** around itself. Its scouting circle shows on the chart.
- The Waiter and the Overseer don't scout.

The town's sign shows through the fog, so you always know where you are going. Every player in the cafe sees the same chart.

## Markers

Tap visited ground to place the next **marker**. You can have up to **6**, numbered in order, with a dotted line from the beetle through them. Tap a marker to remove it. Tapping in the fog does nothing.

The steerer sees only the **first** marker, as a tall gold beacon in the forest. When the beetle walks within **6** of it, that marker is reached and the next one rises. Gold pins on the cabin's plan table count the markers still out.

Drag the chart to look along the route. A centre button in the right corner brings it back to the beetle.

> [!tip] Scout, then plan
> Send a Beast ahead to clear the fog, then mark a path past the ripe plants and into the next hollow. The steerer just follows the gold beacon.

The [Overseer](overseer#waymarks) can drop markers too, from the sky, even over fog: it clears the fog round each one. Its stars, warnings and trails show on the chart as well. Tap one to take it away.

The **Navigator** bot follows markers too: with nobody at Steer, it walks to each one in turn, round the rocks, then back to the safe path. See [Bots](bots#navigator).

> [!plan] Not yet
> Markers aren't kept between runs, and the chart can't zoom.
