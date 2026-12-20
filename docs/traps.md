# Boobytraps

Moss, 2026-12-17: "Boobytraps and disarming. A type targeting each avatar type. Requires a different avatar to disarm
so they need spotting, reporting, and collaborating."

| Trap | Catches | Cleared by | How |
| --- | --- | --- | --- |
| Tangleroot | Beast | Waiter | a mace, arrow or bomb hit |
| Tripsilk | Waiter (jumping clears it; the low Beast runs under) | Overseer | hover over it for `wind` seconds |
| Burrshot | Overseer (it swells for `aim` seconds first: drift off and it misses) | Beast | a tail swing hit |

- **Spotting** is the "reporting" half: the kind a trap is laid for never spots it; anyone else out there spots it
  from `spot` (on foot) or `spotAir` (Overseer, Kite). Spotted traps are drawn for everyone with a badge (the
  clearer's icon) that shows only up close (scouts: from far off), a dot on the minimap, and a badge on the Map under
  the bag's Traps lens (a held trap shows there anyway): see "Symbols" in architecture.md. Unspotted traps are not
  drawn at all.
- **Caught**: held still for `hold` seconds (`p.av.trap`, pinned by the `avatarMoved` / `airMoved` hooks), costs
  `glow`; then it lets go and sets itself again after `rearm`. The clearer clearing it frees the held avatar at once.
- **Cleared**: gone for the run, `bounty` Glow. A hit by the wrong avatar sends `trapClank` (the badge bounces).
- Placement (`placeTraps`, own generator after everything else): Tangleroots near ingredient plants, Tripsilk near
  shrubs and hives, Burrshot on open ground near the path; never on the path, in the glade, on rocks or perches, in
  brambles or the creek.

Code: `src/sim/traps.js` (rules, events listed at the top), `src/content/traps.js` (numbers), `src/art/traps.js`
(models), `src/game/features/traps.js` (view, badges, map marks, toasts). The Overseer got a new hook, `airMoved`,
because `avatarMoved` hooks (bramble hedges) must not push it. Map marks use the new client `chart()` hook.
Tests: `test/sim/traps.test.js`, `test/browser/traps.test.js`.
