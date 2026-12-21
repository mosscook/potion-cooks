---
summary: How a forest spirit goes from wandering to craving, queueing, sipping or going feral, and how to keep it happy.
status: live
code: src/sim/sim.js, src/sim/patrons.js, src/content/balance.js
updated: 2026-12-16
---
## Spirits are customers

The forest is full of little flame spirits, the cafe's **patrons**. Each one wants a drink, and its **outline colour** tells you which: orange for Ember, blue for Dew, green for Moss. A feral spirit turns purple.

{{model spirit A plain spirit: a paper flame with a dark mind eye spot on its front.}}

## A spirit's night

Every patron follows the same path. Where it ends up depends on you.

1. **Wandering.** It drifts about. As the cafe comes near, it starts getting **hungry**.
2. **Craving.** Hungry enough, it heads for the cafe once it notices it (from 50 away, or 75 while the cafe is open).
3. **Waiting.** At the window it joins the **line**: the patron who is up stands at the bar, the others wait in loose rows behind. It waits patiently for a while, and if the cafe walks on it follows in a snaking line. See [Who is up](bar#who-is-up).
4. Then one of these:
   - **Served**: it gets its drink, tips the cafe, and floats away **content**. Some kinds want several drinks first.
   - **Impatient**: its patience runs out. It climbs onto the cafe's shell and **sips Glow** until it is full, then leaves with no tip. Serve it to get it off.
   - **Feral**: if it goes hungry too long before it is served, it turns **feral**.

> [!kids] Colours are wants
> Look at a spirit's outline. That colour is the drink it wants. Purple means it's cross: give it any drink, or white brew, to calm it down.

## Feral spirits

A feral spirit turns purple and frantic. It **chases** the cafe and **bites** it, every couple of seconds, for 5 Glow (2 while the cafe is open and braced). Each bite also fills it up a little; after a few, it calms down and goes back to craving. It also chews any tower nearer than the cafe.

Calm ferals faster from a distance: a launched drink it wants (+5 Glow tip), or white brew from the launcher or the Waiter, which also stuns it for a moment.

## Keeping them happy

| Do | Because |
| --- | --- |
| Open the cafe for a crowd | Spirits get hungry half as fast and wait much longer while it's open |
| Serve quickly | A quick rack drink tips 16; a late one 12; one on the shell only 5. A bottle brewed to order at the [Bar](bar) tips 12 to 33 |
| Keep the rack stocked with what's coming | A line you can't serve turns impatient |
| Launch at the ones the window can't reach | Striders and flying Duskwings never queue |
| Calm ferals early | Each bite is 5 Glow |

## Groups and crowds

Spirits also arrive together:

- **Groups** of 3 to 5 turn up every minute or so: one kind that comes in groups (plain spirits, Drifters, Hoppers, Pillbug knights), all wanting the same drink in the same mood, so the [Bar](bar#rounds-for-groups) serves them with one round.
- **Swarm waves** are big, announced crowds that get harder through the night. See [Swarm waves](swarm-waves).
- **Old Hollow**, a boss, arrives once, past the halfway point.

## Kinds

Not every patron is a plain spirit. Seven other kinds each move, behave and taste differently. See [Patron kinds](patron-kinds).
