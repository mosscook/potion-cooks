---
summary: Two roads and three towns, both ways: the Lantern Glade, the Hollow Road, Mushroom Hollow, the rainy Mistfen and Dewmere at its end.
status: live
code: src/content/roads.js, src/content/towns.js, src/content/route-fen.js, src/content/dewmere.js, src/sim/travel.js, src/sim/puddles.js, src/sim/wisps.js, src/game/travel.js, src/game/features/weather.js, src/art/fen.js
updated: 2026-12-20
---
## Towns and roads

The forest is a line of towns with a road between each two. The cafe walks a road in one run, and you can travel either way along each one.

{{roads}}

The **Lantern Glade** is the first town. It is the [practice lobby](practice-lobby): a few mushroom houses stand round the glade now, and the start pad sets the cafe off down the Hollow Road.

## Where the cafe is parked

The family's save remembers which town the cafe is parked in.

- **Win a run** and the cafe parks in the town at the end of that road.
- **Lose a run** and it stays in the town it set off from. **Play again** on the end card tries the same road.
- **Open the game** and you land where the cafe is parked: the practice lobby if that is the Lantern Glade, otherwise walking round that town.

Moving to another road takes a moment: a card shows the road's name while the next forest loads.

## The signpost

Every town has a **signpost** by the gate, where the cafe parks. Walk your spirit up to it and press the :map: button to see every road out of town: the road onward and the road back the way you came. Tap one to pick it. Anyone in the family can pick, and the little sign by the beetle button shows where the cafe will go.

When everyone is aboard, the cafe sets off down the picked road.

## The way back

Going back along a road is the same valley turned round: every rock, log, creek and bramble maze is where it was, but you see it from the other end, so what was on your left is on your right. A fresh glade waits where the run starts, and the town you set off from waits at the end, houses and townsfolk and all.

## The Mistfen

The road from Mushroom Hollow to Dewmere winds through wet lowland. It has its own colours (teal fog, blue shade, darker moss), a steady drizzle and low sheets of mist drifting over the ground, and frogs and water in the night sounds.

- **Puddles.** Shallow water lies along the way. Walking through one slows the Beast and the Waiter and splashes. Wader boots from Dewmere let you splash straight through.
- **Will-o'-wisps.** Little green lights drift low over the fen. Walk the Beast or the Waiter into one to catch it: it gives the cafe Glow, and another drifts back a while later. A Wisp jar from Dewmere makes each one worth more.
- **Reeds and lilies.** Cattails stand along the creek and the puddles, and lily pads float on the water.
- **Mud flats** take the place of the sand flats, and slow the beetle the same way.

## Dewmere

The town at the end of the Mistfen: houses on stilts round a pond, a tea house and a boathouse. It has two shops of its own. What you buy here works on every road.

{{shops dewmere}}

{{townsfolk dewmere}}

> [!tip] Testers
> With `?dev`, the Dev panel has a **Travel** group: jump straight to any town, or start a run on any road either way. `?road=mistfen` opens a run on the Mistfen (add `:back` for the way back).
