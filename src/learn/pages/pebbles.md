---
summary: Pebbles, the money that lasts between runs, and the family save that remembers your cafe.
status: mixed
code: src/sim/progress.js, src/sim/growth.js, src/content/growth.js, src/sim/town.js, worker/room.js, src/game/save-store.js
updated: 2026-12-16
---
## Two kinds of money

- **Glow** is spent and earned within a run, and starts fresh each night.
- **Pebbles** last. They are earned in a run and kept in the family's save, to be spent in [town](town).

## Earning pebbles

| How | Pebbles |
| --- | --- |
| A patron leaves content | 1 |
| Clearing swarm wave *n* | *n* (wave 3 gives 3) |
| Reaching town | 1 for every 10 Glow left in the sac |
| Losing the run | you keep **half** of what you earned |

Arriving with Glow to spare is worth real pebbles, so careful play pays twice.

## The family save

The save remembers:

- the cafe's **life stage** (larva or beetle),
- its **evolutions**,
- its **pebbles**,
- the **upgrades** bought in town,
- how many runs it has **played**, **won** and **lost**.

It is updated after every molt, when a larva becomes a beetle, at the end of every run, and each time someone buys something in town.

**Where it lives:** playing online, the save belongs to your family's cafe and is kept on the server, so it's the same whichever iPad you use. Playing solo, it is kept on that iPad.

## Spending pebbles

Pebbles are spent in [Mushroom Hollow](town), the town at the end of the route: bigger cargo packs, longer shelves, pantry jars, a longer wick for the Glow sac, slow-burn oil for the walk, and little [pets](pets) just for company. Go into town from the end card.
