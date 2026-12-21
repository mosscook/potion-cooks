---
summary: Serving rack drinks, handing them over, the kinds that take a drink their own way, regulars and their rumours, and guests on the stools.
status: live
code: src/sim/orders.js, src/sim/regulars.js, src/sim/linger.js, src/sim/favours.js, src/content/serve.js, src/game/counter-ui.js, src/game/features/serve.js
updated: 2026-12-20
---
## Two ways to serve

The cafe serves two kinds of drink:

- **Bottles brewed to order** at the :bar: [Bar](bar), for the patron at the front of the line. You read the patron, pick the garnish and slide the bottle to it. These earn stars and the big tips, and they build the **streak**.
- **Rack drinks**, brewed in batches and handed out by whoever is free: the :launch: launcher, the Waiter, the Servor bot. A rack drink fills a patron's want but never reads it, so it tips less. Rack drinks keep the line short and the swarms calm while the Bar makes the drinks that pay best.

The more patrons there are at once, the more the rack matters. A quiet trickle is the Bar's to serve to order; a crowd needs the rack too.

{{serving}}

## Handing a drink over

At the old Counter (and anywhere a rack drink is handed out), **drag a bottle** onto a patron to hand it that drink. It pays a little more than a plain tap, and you choose who gets it.

Each kind takes a drink its own way:

- **Hoppers** keep hopping in line. Hand one its drink in mid-air for a bigger tip.
- **Pillbug knights** are shy. Now and then one curls up in line, and a curled one won't take anything until it uncurls.
- **Inchlings** sip slowly. Keep the bottle on one until the ring round the bottle fills, then let go.
- The **wrong drink** handed over is turned down, and that patron loses some patience.

## The streak

Bottles brewed to order that reach the patron who ordered them, one after another, make a **streak**. Each one in a row adds a little more to the tip, and a lantern lights under the string of bulbs outside for each. It ends when a patron goes impatient or drifts off, when a bottle goes to the wrong patron or off the end of the bar, or after a while with no serving. See [The Bar](bar#the-streak).

## Regulars

Some patrons have **names**. They come back run after run for **the usual**, and the family's save remembers each one you have served.

- When a regular is coming, everyone hears it. Its bubble shows its name.
- It always wants the same drink, and its mood always asks for its **favourite garnish**. Garnished with it at the Bar, a regular is **delighted**, stars or not, and does its kind's [favour](patron-kinds#what-each-kind-links-to) for the family.
- Served full, a regular tells a **rumour** about the road ahead: a hollow to rest in, where a plant grows (a garnish someone in line needs and the pantry lacks, if one grows ahead), an energy cache, or a bramble maze. The [Map](map-station) uncovers that spot and shows a speech bubble pin there.
- Every second visit, a regular leaves a **gift**: Starmoth dust for the pantry, or pebbles if the pantry is full.

{{regulars}}

## Guests on the stools

A patron served full while the cafe is open stays a while on one of the stools out front, and so does every patron delighted at the Bar. A delighted plain spirit stays twice as long: that is its favour. Each guest's warm glow trickles a little Glow into the sac, and ferals that come close calm down faster. Guests float away when their time is up or the cafe walks on.
