# Trinket quests

Moss, 2026-12-17 (in a list of Waiter asks): "Add trinket finding/trading friendly npc quests placed along the route."

## What it is

Eight friendly **travellers** camp beside the path between the Lantern Glade and Mushroom Hollow, each by a lantern on
a crooked stick. They are patron rigs (`content/patrons.js` kinds) that never queue for drinks and can't be targeted.

- **The Waiter talks to them** by walking within `talk` (no button). The first time they ask; later they remind you or
  chat. What they say shows in a bubble over their head, on that player's screen only. Walk `leave` away to hear them
  again.
- **The Beast makes them shy**: they duck (a pillbug curls) and squeak, and won't talk to it. The Overseer floats too
  high to chat.
- **Find quests**: a traveller lost a trinket `lost` m away, off the path. Their ask line says roughly where, filled in
  from the world (`wayWords`: up / back down / across the path; `whereWords`: by the creek, by a big rock, ...). Once
  asked, that trinket glints from `seek` m instead of `see`.
- **Trades**: a traveller wants one trinket and gives another. The trinkets chain up the route
  (marble -> button -> bell -> scarf; specs -> bobber -> horn -> seed), with a few loose ones lying around.
- **Curio** (last, near town) buys every trinket in the bag that no unhelped traveller still wants, for its `worth` in
  pebbles.
- Trinkets are picked up by **standing on them** (Waiter or Beast) into one **family bag** (`bag` slots; a trinket a
  traveller is waiting for always fits). The swap happens as soon as a Waiter stands by the traveller with the trinket
  in the bag, so the Beast can fetch while the Waiter waits.
- Helping pays Glow (ledger `quests`), pebbles (`addPebbles`, banked at the end of the run like the rest) and team XP
  (`addXp`, levels). Everything resets each run.

## Code

| What | Where |
| --- | --- |
| Rules, layout, state | `src/sim/quests.js` (feature order 59; `questsOf(world)` is static, memoised per world, never sent) |
| Numbers, travellers, lines, trinkets | `src/content/quests.js` (`balance.quests`) |
| Models: trinkets, camp, wish | `src/art/quests.js` (asset viewer: Forest > Trinket quests) |
| Client: rigs, bubbles, bag pill, toasts | `src/game/features/quests.js` |
| Guide | `src/learn/pages/quests.md`, `{{quests}}` block, `trinkets` and `traveller` models |
| Tests | `test/sim/quests.test.js`, `test/browser/quests.test.js` |

The bubble and the bag pill are DOM made by the client feature file itself (`#questBubble`, `#trinketBox` appended to
`#hudRow2`), so `index.html` and `ui.js` are untouched.

## Not done yet

- Travellers on the Map station and minimap (needs the `chart()` hook from the boobytraps PR).
- Sounds for talking, picking up and swapping.
- Trinkets that last between runs (a keepsake shelf, or accessories for the spirit maker).
- New quests each run: the layout and the chain are the same every run, like the burrower tracks.
