---
summary: The Bar puts brewing and serving in one place: the front patron's order starts by itself, you read it, garnish it and slide the bottle.
status: building
code: src/sim/bar.js, src/content/bar.js, src/content/ingredients.js, src/content/brew-games.js, src/game/bar-ui.js, src/game/features/bar.js, src/game/nook-view.js
updated: 2026-12-20
---
## One station instead of two

The :bar: **Bar** takes the place of the Counter and the Brew nook. You stand at a long bar inside the cafe's window, with the forest and the line of patrons in front of you, and you brew each drink right there, for the patron who asked for it.

The cauldron sits in a small window in the corner of the screen, so you can stir and pour without losing sight of the world. Steer, Launch, the Map, the Kite and the hatch are where they were. The Counter and Brew pads are gone from the cabin for now.

## One serve, one decision

1. **The order starts by itself.** When you are at the Bar and nothing is brewing, the patron at the front of the line steps up and its drink goes into the cauldron. Its patience stops running while it watches you make it. Want someone else first? **Tap their bubble** before your first move in the brewing game and the order swaps to them, for free.
2. **Brew it** in the cauldron window with that drink's mini game. Hit at least 2 of its 3 moves and the drink is well brewed.
3. **Garnish it.** Tap one jar on the pantry shelf at the edge of the bar (tap it again to take it off). That one garnish is the decision: it should fix the patron's **mood**, and its **nature**, warm or cool, should suit the patron's temperature.
4. **Slide it.** Flick the bottle down the bar. It slides, slows and stops: if it stops in front of the patron who ordered, the patron takes it. Too hard and it flies off the end and smashes.

You can still brew for the rack at the Bar: while no order is on, the drink buttons brew a batch, as at the old Brew nook.

## Reading the patron

Nobody tells you what they want. You read it from the patron:

- its **mood** shows as a tell round it: drowsy rings, quick sparks, a little rain cloud, or falling crumbs;
- its **temperature**, if it has one, shows too: pale **frost** puffs off a chilly patron (it wants a **warm** garnish), and orange **heat** flecks waver off a toasty one (it wants a **cool** garnish). A patron with neither doesn't mind.

Every mood has both a warm and a cool fix, so one jar can always answer both. Thornrose and Starmoth dust are so rare that they fix every mood and suit every temperature. The jars on the shelf are tinted a little warm or cool so you can tell them apart.

**Locals crave what grows near them.** A patron's mood comes from the plants around where it first wanted a drink, so what grows by the path ahead is what the next patrons will want. That is the forager's hint: pick what grows here. A patron by the creek is chilly; one out on the sand is toasty. A regular always wants the garnish it is known for.

## Stars and tips

Each bottle brewed to order earns up to three stars: one for **well brewed**, one for a garnish that **fixes the mood**, and one for a garnish whose **nature suits** the temperature (free when the patron has none). Every bottle tips something: there is no failed drink. The patron's flame shows you how it went: a little **sigh**, a polite **nod**, a happy **sway**, or a delighted **hop**. A small card over it shows the stars and the right garnishes, so the tells can be learned.

At three stars the patron is **delighted**: the cafe also gets growth and a pebble, and the patron sits on a stool for a while (see [Serving](serving#guests-on-the-stools)).

{{bar}}

A bottle that stops in front of somebody else who wants the same drink is taken plain (no stars). One that reaches a patron who wants something else is turned down, and both patrons lose a little patience.

## The streak

Bottles that reach the patron who ordered them, one after another, build a **streak**: each one adds a little to the tip, and a lantern lights outside for each. A bottle to the wrong patron or off the end of the bar, a patron left to go impatient or drift off, or a long quiet ends it.

## Everyone else serves from the rack

The launcher, the Waiter and the Servor still serve drinks off the rack, with smaller tips and no stars. They keep the swarms and the far-off patrons happy while the Bar makes the drinks that pay best.

## The Brewor at the Bar

With nobody at the Bar and the cafe open, the **Brewor** bot runs it: it takes the front patron's order, brews it, picks the jar that fits best and slides the bottle. It makes mistakes on purpose, so it is good for trying things out but not as good as a person: it misses some brewing moves, now and then picks the wrong jar, and sometimes slides a little off. Step up to the Bar and it hands over at once. Its bottles never build a streak or give a delight's growth and pebbles.

## Boss specials

When a boss wants a special drink (Thornback's head, the Lantern Matriarch), its ticket shows at the Bar with a :star: star. Tap it, brew the drink and garnish it with the boss's garnish, then flick the bottle: it goes to the launcher instead of down the bar. The launcher's **special** button fires it at the boss. See [Bosses](bosses).

## The pantry shelf

The pantry is a shelf of glass jars at the end of the bar, one for each ingredient, filled to show how many the cafe holds. Whoever is at the Bar sees it, and so does anyone looking in through the window while the cafe is open. The pantry pill in the top bar only shows for avatars out in the forest.

## Still to try

The numbers are first guesses for playtesting. The old Counter and Brew still run underneath for the bots.
