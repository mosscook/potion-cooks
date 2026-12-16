---
summary: Taking orders, special requests, handing drinks over, the streak, the bell, regulars and their rumours, and guests on the stools.
status: live
code: src/sim/orders.js, src/sim/regulars.js, src/sim/linger.js, src/content/serve.js, src/game/counter-ui.js, src/game/features/serve.js
updated: 2026-12-16
---
## Why serving matters

The :counter: Counter is where the family's plan starts. The person at the window is the only one who sees the line up close: who is waiting, what they want, what they want **on top**, and who is a regular. The Brewer in the cabin can't see any of that, and the Beast out in the forest doesn't know what to pick. So the Counter talks, and the others listen.

![The Counter: order bubbles over the line, tickets on the strip, the bell on the right](img/serving.jpg "A ticket over each patron whose order was taken, speech bubbles over the ones still waiting to order.")

## Taking orders

Every patron in line has a bubble over it. The ring around the bubble is its **patience**.

- A **speech bubble** means nobody has taken its order yet. **Tap it** to take the order.
- Its **ticket** clips onto the rail over the cauldron. It shows on the strip at the bottom of the screen, at the Counter and at :brew: Brew, so the Brewer knows what is coming.
- A patron whose order was taken waits longer, and tips more when it is served.
- A patron sipping on the shell climbs back down into line when you take its order.

The rail holds a few tickets at a time. A ticket comes off when its patron is served full, goes feral or drifts off.

## Special requests

Some orders ask for a drink with a **topping**: an ingredient from the :pantry: pantry. The ticket shows the topping's icon, lit when the pantry has one.

- Serve the drink while the pantry has the topping, and it goes on by itself: a much bigger tip, extra Growth and a pebble.
- No topping? The drink still counts, for a normal tip.
- Each kind likes its own toppings: Drifters like Moonpetal, Hoppers like Puffcap, Inchlings like Amber sap, Pillbug knights like Mossbulb or Amber sap.
- The **Old Hollow**'s ticket lists all five of its drinks at once, so the Brewer can get ahead.

> [!tip] Say what you need
> A special request is a job for the whole family. The Counter calls out the topping, the Beast forages it, and the pantry fills. The Servor bot can serve tickets, but it never puts a topping on.

## Handing a drink over

**Drag a bottle** from the drink buttons onto a patron (its bubble or its body) to hand it that drink. It pays a little more than a tap on the button, and you choose who gets it.

Each kind takes a drink its own way:

- **Hoppers** keep hopping in line. Hand one its drink in mid-air for a bigger tip.
- **Pillbug knights** are shy. Now and then one curls up in line, and a curled one won't take anything until it uncurls.
- **Inchlings** sip slowly. Keep the bottle on one until the ring round the bottle fills, then let go.
- The **wrong drink** handed over is turned down, and that patron loses some patience.

A plain tap on a drink button still works: it serves the first patron in line who wants that drink and will take it.

## The streak

Right drinks served at the window, one after another, make a **streak**. Each one in a row adds a little more to the tip, and a lantern lights under the string of bulbs outside for each. The streak shows on the strip.

It ends when a patron goes impatient or drifts off, when the wrong drink is handed over, or after a while with no serving.

## The bell and a taster sip

- The :bell: **bell** calms the whole line: everyone waits longer, and patrons sipping on the shell climb back down. It needs a while before it rings again.
- **Tap a patron whose order you took** to give it a taster sip: its patience comes back to full. It costs a little Glow, and each patron gets only one.

{{serving}}

## Regulars

Some patrons have **names**. They come back run after run for **the usual**, and the family's save remembers each one you have served.

- When a regular is coming, everyone hears it. Its bubble shows its name.
- Its order is always the same drink with the same topping.
- Served full, a regular tells a **rumour** about the road ahead: a hollow to rest in, where a plant grows (the topping a ticket needs, if one grows ahead), an energy cache, or a bramble maze. The [Map](map-station) uncovers that spot and shows a speech bubble pin there.
- Every second visit, a regular leaves a **gift**: Starmoth dust for the pantry, or pebbles if the pantry is full.

{{regulars}}

## Guests on the stools

A patron served full at the window while the cafe is open stays a while on one of the stools out front. Each guest's warm glow trickles a little Glow into the sac, and ferals that come close calm down faster. Guests float away when their time is up or the cafe walks on.
