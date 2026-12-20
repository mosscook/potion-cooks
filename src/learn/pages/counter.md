---
summary: Serving at the window, what cafe mode changes, and what earns the best tips.
status: live
code: src/sim/sim.js, src/content/balance.js, src/sim/orders.js, src/game/counter-ui.js
updated: 2026-12-20
---
> **Prototype:** the Counter and Brew pads are hidden in the cabin while the [Bar](bar) is tried out; the Bar brews and serves in one place. The rules below still run for the bots and the plain rack drinks.

## Cafe mode

The cafe **opens** when the beetle stands still for 2.5 seconds, or almost at once (0.3 s) when someone enters the Counter. It closes as soon as it walks again.

While it is open:

| | Walking | Open |
| --- | --- | --- |
| Spirits notice the cafe from | 50 away | 75 away |
| Hunger grows | normal | half as fast |
| Patience runs out | normal | at 0.4 times the speed |
| Spirits sipping Glow on the shell | full rate | half rate |
| A feral bite | 5 Glow | 2 Glow |

So the cafe draws in more spirits and handles them more calmly while it is open. The catch: it isn't getting any closer to town.

## Serving

At the :counter: Counter you look out through the window from inside. The line fans out sideways in front of you. The drink buttons under your left thumb show how many of each are on the rack.

Tap a drink and it goes to the first spirit in line who wants it. Each spirit's outline is the colour of the drink it wants. Or **drag** the bottle onto the spirit you choose to hand it over.

- You can only serve while the cafe is **open**.
- A tapped drink nobody wants does nothing; it stays on the rack. A drink handed to the wrong spirit is turned down.
- A drink the rack has run out of is dim: tap it to ask the brewer for more (see [When the rack runs out](brewing#when-the-rack-runs-out)).
- Some spirits want more than one drink. Each serving counts.

There is much more to the window: taking orders, special requests with toppings, the streak, the bell, regulars and their rumours. See [Serving](serving).

## Tips

| Who you serve | Tip |
| --- | --- |
| A spirit still patient (served quickly) | 16 Glow |
| A spirit that has waited a while | 12 Glow |
| A spirit sipping on the shell | 5 Glow |

Taking its order first, handing it over, a streak and a special request's topping all add to these. See [Serving](serving#the-bell-and-a-taster-sip).

Quick service pays best, and it stops spirits from turning impatient in the first place.

## When the line waits too long

A spirit whose patience runs out climbs onto the cafe's **shell** and **sips Glow** until it is full. It still takes a drink if you serve it, for a smaller tip. Serve it to get it off your back.

> [!tip] Keep the rack stocked
> The Counter is only as good as the rack. Pair a Counter player with someone at Brew, or switch on Brewor. See [Brewing](brewing).

Spirits too tall for the window (Striders) or flying round the lights (Duskwing riders) can't be served here. They need the [Launch](launch).
