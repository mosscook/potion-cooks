---
summary: Walking the cafe along the route, what slows it, what it costs, and how to rest and hide.
status: live
code: src/sim/sim.js, src/sim/rest.js, src/content/balance.js, src/content/rest.js
updated: 2026-12-16
---
## Walking the beetle

At :steer: Steer you become the beetle's head. The left stick walks it, the right stick looks around. On a computer, [[W]] [[A]] [[S]] [[D]] drive and the mouse looks.

- The beetle is **slow** on purpose. A grown beetle walks at about 2.4, a larva at 1.5. (A spirit on the deck walks at 6.5.)
- **Sand** and **water** slow it down, and cost more Glow per step.
- It walks **around** rocks, stumps and bramble thickets.
- **Walking costs Glow**: about 0.4 a second at full speed, more on sand and in the creek. Standing still costs nothing.

The route track at the top of the screen shows the beetle's progress toward :mushroom: Mushroom Hollow.

## Stopping opens the cafe

Stand still for **2.5 seconds** and the cafe opens for service. Patrons queue at the window, and everyone is calmer while it is open. Pushing the stick again closes it and walks on. See [The Counter and cafe mode](counter).

## Following markers

If someone has planned the route at the [Map](map-station), the next marker stands in the forest as a tall **gold beacon** with a ring on the ground. When it is out of view, a gold pointer on the edge of the screen turns toward it. Walk into the ring and the next marker rises.

The [Overseer](overseer#waymarks) marks the forest from the sky. Its **trails** lie on the ground as pale blue arrows: follow them and they disappear behind you. Gold **stars** float over good things, and red **warnings** with a spiky ring mean keep away.

## Rest and hide

The :rest: **Rest** button at Steer beds the cafe down:

- It stops and **shuts**: no service while resting.
- After a moment Glow starts coming **back**, slowly, up to part of the sac.
- Spirits only **notice** a resting cafe up close.
- Push the stick to wake it.

In a **hollow** (a sheltered dip under roots, right on the path) resting is much better: Glow comes back faster and all the way to full, and nothing notices the cafe at all.

| | In the open | In a hollow |
| --- | --- | --- |
| Glow back | 0.8 a second | 2.5 a second |
| Up to | 60% of the sac | full |
| Spirits notice it | only up close | not at all |

There are four hollows on the route. See [The route](the-route).

> [!tip] When to rest
> Rest **before** a swarm wave if you are low, not during one. And save the hollows: plan your stops around them on the Map.

## When nobody steers

The :stopped: chip lights up. The cafe just stands there, which opens it if it stays still. The **Navigator** bot can walk the safe path for you, and stops to open the cafe for big lines. See [Bots](bots).
