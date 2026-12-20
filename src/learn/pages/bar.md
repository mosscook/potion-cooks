---
summary: The Bar, a prototype that puts brewing and serving in one place: brew to order, read the patron, slide the bottle.
status: building
code: src/sim/bar.js, src/content/bar.js, src/game/bar-ui.js, src/game/features/bar.js, src/game/nook-view.js
updated: 2026-12-20
---
## One station instead of two

The :bar: **Bar** is a prototype that takes the place of the Counter and the Brew nook. You stand at a long bar inside the cafe's window, with the forest and the line of patrons in front of you, and you brew each drink right there, for the patron who asked for it.

The cauldron sits in a small window in the corner of the screen, so you can stir and pour without losing sight of the world. Steer, Launch, the Map, the Kite and the hatch are where they were. The Counter and Brew pads are gone from the cabin for now.

## Brewing to order

1. A patron who wants a drink shows a bubble over its head. **Tap the bubble** to take its order. Its patience goes up while it watches you make it.
2. **Brew it** in the cauldron window with that drink's mini game, the same games as before. Hit them well and the drink is well brewed.
3. **Dress it.** Tap a jar on the pantry shelf at the edge of the bar to garnish the bottle with that ingredient (tap it again to take it off), and pick :hot: **hot** or :iced: **iced**.
4. **Slide it.** Flick the bottle token down the bar. It slides, slows and stops: if it stops in front of the patron who ordered, the patron takes it. Too hard and it flies off the end and smashes.

You can also brew for the rack at the Bar: with no order taken, the drink buttons brew a batch, just as at the old Brew nook.

## Reading the patron

Each bottle brewed to order earns up to three stars:

| Star | How to earn it |
| --- | --- |
| Well brewed | at least 2 of the mini game's 3 hits |
| The right garnish | an ingredient that fixes the patron's mood |
| The right serve | hot or iced, as it likes |

Nobody tells you the mood. You read it from the patron:

| Tell | Mood | Fix it with |
| --- | --- | --- |
| Drowsy rings drift up off it | sleepy | something bright, fizzy or spicy (Moonpetal, Puffcap, Firecress) |
| Quick sparks crackle round it | jittery | something calm or sleepy (Dewdrop, Dozy poppy) |
| A little rain cloud hangs over it | gloomy | something warm or thick (Emberberry, Amber sap) |
| Crumbs fall round its feet | peckish | something hearty, crunchy or fresh (Mossbulb, Bramblenut, Fiddlehead) |

Thornrose and Starmoth dust are so rare that every mood loves them.

**Hot or iced:** a patron by the creek has frosty breath and wants it hot; one out on the sand shimmers with heat and wants it iced.

**Locals crave what grows near them.** A patron's mood comes from the plants around where it first wanted a drink, so what grows by the path ahead is what the next patrons will want on top. That is the forager's hint: pick what grows here. A regular always wants the topping it is known for.

## Tips and delight

A bottle brewed to order tips 3 Glow plus 3 for each star. At three stars the patron is **delighted**: the cafe also gets 2 growth and 1 pebble, and the patron sits on a stool for a while (see [Serving](serving)).

A bottle that stops in front of somebody else who wants the same drink is served plain (3 Glow, no stars). One that reaches a patron who wants something else is turned down, and both patrons lose a little patience.

## Everyone else serves plain

The launcher, the Waiter and the Servor still serve drinks off the rack, with the usual tips and no stars. They keep the swarms and the far-off patrons happy while the Bar makes the drinks that pay best.

## Boss specials

When a boss wants a special drink (Thornback's head, the Lantern Matriarch), its ticket shows at the Bar with a :star: star. Tap it, brew the drink and garnish it with the boss's topping, then flick the bottle: it goes to the launcher instead of down the bar. The launcher's **special** button fires it at the boss. A plain drink with the topping no longer counts. See [Bosses](bosses).

## The pantry shelf

The pantry is now a shelf of glass jars at the end of the bar, one for each ingredient, filled to show how many the cafe holds. Whoever is at the Bar sees it, and so does anyone looking in through the window while the cafe is open. The pantry pill in the top bar only shows for avatars out in the forest.

## Still to try

This is a first prototype: all the numbers are guesses for playtesting, and the old Counter and Brew still exist underneath for the bots.
