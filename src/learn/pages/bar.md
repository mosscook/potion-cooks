---
summary: The Bar puts brewing and serving in one place: the patron who is up gets its order started by itself, you brew it at the cauldron, garnish it from the shelf and slide the bottle.
status: building
code: src/sim/bar.js, src/sim/rounds.js, src/sim/line.js, src/sim/favours.js, src/sim/prep.js, src/content/bar.js, src/content/prep.js, src/content/ingredients.js, src/content/brew-games.js, src/game/bar-ui.js, src/game/features/bar.js, src/game/features/prep.js, src/game/nook-view.js
updated: 2026-12-21
---
## One station instead of two

The :bar: **Bar** takes the place of the Counter and the Brew nook. It has **two spots**, side by side in the cabin:

- **The window.** Most of the view is an open window onto the forest and the line of patrons, with the long bar in front of you for sliding bottles. A few things sit on the counter below it (a lantern, cups, a tip jar), and your own spirit stands on the bar and joins in: it watches the bottle, hops at a delighted patron and sighs at a smash. The **pantry shelf** runs along the top of the screen.
- **The cauldron**, just to the right of the window. It fills the whole screen like the old Brew nook, with the window's view in the corner so you can keep an eye on the line.

While the cafe is open it settles low on its tucked-in legs, so from the window the patrons stand tall over the bar. The round **spot button** by the main buttons turns you from one to the other (Y on a controller, [[B]] on a keyboard). It pulses when the other spot needs you: at the window when an order is waiting to be brewed, at the cauldron once the drink is ready. Steer, Launch, the Map, the Kite and the hatch are where they were; the bot dock moved to the left wall.

At the window, push the stick (or drag on the left) to **lean** and peer round the sides of the window. It eases back to the middle when you let go; it never spins all the way round.

## One serve, one decision

1. **The order starts by itself.** When you are at the Bar and nothing is brewing, the patron who is **up** steps forward and its drink goes into the cauldron. Its patience stops running while it watches you make it. Want someone else first? **Tap their bubble** before your first move in the brewing game and the order swaps to them, for free.
2. **Brew it.** Tap the spot button (or the bubble of the patron you are brewing for) to turn to the cauldron, and play that drink's mini game. The drink is already in the pot: its button is lit, and tapping another drink instead brews a batch for the rack. Hit at least 2 of its 3 moves and the drink is well brewed. When it is done you are turned back to the window by yourself.
3. **Garnish it.** Tap one ingredient on the pantry shelf at the top (tap it again to take it off). That one garnish is the decision: it should fix the patron's **mood**, and its **nature**, warm or cool, should suit the patron's temperature.
4. **Slide it.** Flick the bottle along the bar. It slides, slows and stops: if it stops in front of the patron who ordered, the patron takes it. Too hard and it flies off the end and smashes. The patron who is up stands at a different spot along the bar each time, so every slide needs its own aim.

You can still brew for the rack at the cauldron: while no order is on, the drink buttons brew a batch, as at the old Brew nook.

## Who is up

The patron whose order you are on, or else the next one in line, is **up**. Its bubble is big and bright, a ring in its drink's colour glows round its feet, and a brass mark on the bar shows where it stands. The bubbles of the patrons behind it are small and dim. Only the patron who is up stands at the bar, so only it can take the bottle: the next one waits just behind it, a step to the side, and the rest wait their turn in loose rows further back. A bottle that stops short or long of it just waits on the bar for another flick.

**If the patron leaves.** If the patron your order was for leaves the line before you serve it (served off the rack, say) or starts wanting something else, the bottle goes to the next patron in line who wants that drink, who steps up instead. If nobody does, it waits for whoever wants it next.

**On the move.** While the cafe walks, the patrons waiting in line don't give up: they follow it in a snaking line, each one walking behind the one ahead, and fold back into their places at the bar when it stops.

## Reading the patron

Nobody tells you what they want. You read it from the patron:

- its **mood** shows as a tell round it: drowsy rings, quick sparks, a little rain cloud, or falling crumbs;
- its **temperature**, if it has one, shows too: pale **frost** puffs off a chilly patron (it wants a **warm** garnish), and orange **heat** flecks waver off a toasty one (it wants a **cool** garnish). A patron with neither doesn't mind.

Every mood has both a warm and a cool fix, so one garnish can always answer both. Thornrose and Starmoth dust are so rare that they fix every mood and suit every temperature.

**Locals crave what grows near them.** A patron's mood comes from the plants around where it first wanted a drink, so what grows by the path ahead is what the next patrons will want. That is the forager's hint: pick what grows here. Where nothing grows nearby, a patron wants its kind's **home garnish**: a Drifter is sleepy for Moonpetal, a Hopper jittery for Dewdrop (see [What each kind links to](patron-kinds#what-each-kind-links-to)). A patron by the creek is chilly; one out on the sand is toasty. A regular always wants its **favourite garnish**, and that garnish **delights** it even without three stars.

## Stars and tips

Each bottle brewed to order earns up to three stars: one for **well brewed**, one for a garnish that **fixes the mood**, and one for a garnish whose **nature suits** the temperature (free when the patron has none). Every bottle tips something: there is no failed drink. The patron's flame shows you how it went: a little **sigh**, a polite **nod**, a happy **sway**, or a delighted **hop**. A small card over it shows the stars and the right garnishes, so the tells can be learned.

At three stars the patron is **delighted**: the cafe also gets growth and a pebble, and the patron sits on a stool for a while (see [Serving](serving#guests-on-the-stools)).

{{bar}}

A bottle that stops in front of somebody else who wants the same drink is taken plain (no stars). One that reaches a patron who wants something else is turned down, and both patrons lose a little patience.

## Rounds for groups

A **group** turns up as one kind of patron, all wanting the same drink and all in the same mood, with one tell between them. So when one of a group is up with the rest of it in line, its order is a **round**: one brew and one garnish fill a bottle for each of them, and the bottles go down the bar together on a **tray**. A dot under the bubble of the patron who is up shows how many bottles the round will pour. Slide the tray to that patron and the whole group is served; one of them who wandered off before it landed is skipped, and its bottle goes to waste.

An **Inchling** takes a whole round by itself: one round fills all of its segments at once.

The cauldron limits a round: the larva's pours **3** bottles, the beetle's **5**. Each bottle past the first costs a little more Glow to brew, and each bottle tips a little less than one brewed to order (a round is the quicker serve), but the round as a whole pays well for one brew. The streak counts a round once, and a three-star round is one delight.

## In a wave

While a [swarm wave](swarm-waves) is on, the Bar keeps the rack full: tap a drink button (at either spot) and a batch **pours** onto the rack at once, with no brewing game. The buttons show how many of each drink the rack holds, so you can top up whatever runs low. An order you haven't started yet steps back for a pour. The **Servor** hands rack drinks out at the window beside you while the wave is on, and the launcher and the avatars take theirs from the same rack.

## The streak

Bottles that reach the patron who ordered them, one after another, build a **streak**: each one adds a little to the tip, and a lantern lights outside for each. A bottle to the wrong patron or off the end of the bar, a patron left to go impatient or drift off, or a long quiet ends it.

## Everyone else serves from the rack

The launcher, the Waiter and the Servor still serve drinks off the rack, with smaller tips and no stars. They keep the swarms and the far-off patrons happy while the Bar makes the drinks that pay best: a bottle from the Bar tips about three times what a launched drink earns (see [How the balance is checked](testing#the-balance-test)).

## The Brewor at the Bar

With nobody at the Bar and the cafe open, the **Brewor** bot runs it: it takes the front patron's order (a group's round too), brews it, picks the garnish that fits best and slides the bottle. It makes mistakes on purpose, so it is good for trying things out but not as good as a person: it misses some brewing moves, now and then picks the wrong garnish, and sometimes slides a little off. Step up to the Bar and it hands over at once. Its bottles never build a streak or give a delight's growth and pebbles.

## Boss specials

When a boss wants a special drink (Thornback's head, the Lantern Matriarch), its ticket shows at the Bar with a :star: star. Tap it, brew the drink and garnish it with the boss's garnish, then flick the bottle: it goes to the launcher instead of down the bar. The launcher's **special** button fires it at the boss. See [Bosses](bosses).

## The pantry shelf

The pantry is a shelf along the top of the screen at the Bar's window: one little portion of each ingredient (a sprig of Emberberries, a dewdrop on its blade, a curl of fiddlehead, a poppy head and so on), each with a badge saying how many the cafe holds. An ingredient you have none of is dimmed and shows 0. Drag the shelf sideways to scroll it (it keeps gliding a little when you let go); the arrows at its ends show there is more. The garnish on the bottle has a gold box round it. The pantry pill in the top bar only shows for avatars out in the forest.

Under each ingredient, small and quiet, are the **tells it answers**, drawn the way they look round a patron: drowsy rings, a spark, a little rain cloud or crumbs for the mood it fixes, then a frost puff (it warms a chilly patron) or heat flecks (it cools a toasty one). Thornrose and Starmoth dust show a star: they fix every mood and suit any temperature.

## Prep on the road

When the cafe walks on, the Bar's **shutters swing shut** over the window and the Bar becomes a **prep bench**. Standing at the Bar no longer keeps the cafe parked: whoever steers decides where to stop. An open cafe still stays open while someone is in line or an order is on.

- **Shutting up.** An order you have not started brewing is dropped and its Glow comes back. A bottle already brewed goes onto the rack, so the launcher and the Waiter can still hand it out.
- **The road ahead.** Where the shutters meet there is a round window. It shows the tells of the patrons waiting along the road ahead (drowsy rings, a spark, a rain cloud, crumbs, each with how many), how many are chilly or toasty, and, when a swarm wave is ready to come, the drinks its pods will want. [Keen](levels) lets you see further. Tap a pod's drink to turn to the cauldron and brew a batch of it for the rack.
- **Prepare a garnish.** Tap an ingredient on the pantry shelf and it goes into the **mortar** on the counter. Three rings close in on the mortar's rim one after another: tap the view (or press Space or A) as each one meets the rim. Grind at least one in time and the portion fills a **prepared jar of two serves**. Miss all three and you get the portion back to try again. Ingredients that the patrons ahead would want are underlined on the shelf.
- **Prepared jars.** They stand at the front of the bar, and a gold jar badge on the shelf shows how many serves each holds. A garnish comes from its jar first, then from the pantry. Nothing wilts: a jar keeps all run long. There is room for four different jars.
- **Patience while walking.** Patrons following a walking cafe lose patience at **half speed**, so prepping on the move doesn't cost them.

You can also prep at an open Bar while nobody is in line; the next patron waits for the mortar. The **Brewor** works the bench too while nobody is at the Bar, preparing what the road ahead calls for, and now and then it spoils a grind. Step up and it hands you the mortar.

To try it while parked, the ?dev panel's **Shutters shut** switch shuts them and keeps the cafe still.

## Still to try

The numbers are first guesses for playtesting. The old Counter and Brew still run underneath for the bots.
