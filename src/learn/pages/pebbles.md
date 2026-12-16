---
summary: Pebbles, the money that lasts between runs, and the family save that remembers your cafe.
status: mixed
code: src/sim/progress.js, src/sim/growth.js, src/content/growth.js, worker/room.js, src/game/save-store.js
updated: 2026-12-16
---
## Two kinds of money

- **Glow** is spent and earned within a run, and starts fresh each night.
- **Pebbles** last. They are earned in a run and kept in the family's save, to be spent in towns.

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
- how many runs it has **played**, **won** and **lost**.

It is updated after every molt and at the end of every run.

**Where it lives:** playing online, the save belongs to your family's cafe and is kept on the server, so it's the same whichever iPad you use. Playing solo, it is kept on that iPad.

> [!plan] Spending pebbles
> Pebbles are for **towns**, which aren't built yet: bigger cargo packs, upgrade trees, and the Molting grove where a larva becomes a beetle. Until then, they pile up. See the [Roadmap](roadmap).
