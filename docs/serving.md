# Serving at the Counter

Moss asked (2026-12-16) for the Counter to be "better and more significant", then for all four ideas: order tickets
and special requests, regulars, handing drinks over by touch, and the streak with the bell, taster sips and guests
on the stools. The player guide's article is `src/learn/pages/serving.md`.

| Part | Rules | Numbers | Client |
| --- | --- | --- | --- |
| Order tickets, special requests, handing over, streak, bell, taster, shy Pillbugs and hopping Hoppers in line | `src/sim/orders.js` (feature `orders`, order 75) | `ORDERS` in `src/content/serve.js` | `src/game/counter-ui.js` (bubbles, drag, strip, bell, cabin rail) |
| Regulars, rumours, gifts | `src/sim/regulars.js` (feature `regulars`, order 76) | `REGULARS` (with the cast) | toasts in `src/game/features/serve.js`, Map pins in `counter-ui.js` |
| Guests on the stools | `src/sim/linger.js` (feature `linger`, order 77) | `LINGER` | streak lanterns in `src/game/features/serve.js` |

## How it plugs into the core

- `drink` takes an optional `sid`: the drink is handed to that patron in line (`serveAtCounter` in `sim.js`).
- Two new feature hooks, called by `serveAtCounter`: `canServe(S, world, s)` (false: that patron won't take a drink
  now; the button path skips it, a hand-off is `deflected`) and `serveBonus(S, world, s, info, ev, api)` (extra tip,
  added to the `served` event's tip and listed as its `bonus`; the served event also carries `aimed`).
- The features' steps run after every serving step (commands, Servor, landing drinks, the Waiter, brewing) and read
  that tick's `served` events: a ticket moves to its next drink, a regular counts a visit, a guest takes a stool.
- A guest stays in the `content` state (so nothing else targets it) with `seat`; `linger.js` puts it back on its stool
  every tick.
- The family save gains `regs: { name: visits }` (`sim/progress.js` `cleanSave` keeps only names in the cast).
