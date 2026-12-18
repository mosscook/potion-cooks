---
summary: The cafe's life stages, from a slow little larva to the full beetle, and what each one can do.
status: mixed
code: src/content/evolutions.js, src/sim/growth.js, src/art/larva.js
updated: 2026-12-18
---
## A cafe has a life

A family's cafe is born as a **larva** and grows into a **beetle**. Each stage has its own numbers, and its own limit on how far it can evolve.

{{stages}}

## The larva

A new family starts here. The larva is the cafe young: a small, round, chibi beetle with a big head for its body, short legs and a small Glow sac. Its stone wing covers are still plain (no roof slats, sapling or launcher yet), with only a little moss on them, a leafy serving window on one side and a round hatch on the other.

It is **slow**, with a **small sac** and **short shelves**, and it has **no launcher** yet. It can have bots, but only those it has earned as evolutions (see [Bots](bots#every-bot-is-an-upgrade)). So a larva has to move through the forest carefully:

- **Rest** often, and plan stops at the **hollows**, where it refills to full and nothing can see it. See [Steer and rest](steer).
- **Scout** ahead with the Beast, so you know what is coming.
- **Forage** for ingredients to make every brew count.
- Serve at the window, and use the **Waiter** to feed spirits out in the forest.

Spirits notice a larva a little less than a beetle (85% as far).

{{model larva The young cafe walking, its pilot spirit riding in the pod in its head.}}

## The beetle

The full Cozy cafe beetle, with the launcher on its back, a 150 Glow sac and an 18-bottle rack. It can take tier 2 evolutions.

{{model beetle The grown beetle, with the launcher on its back.}}

## Moving between stages

A larva becomes a beetle by **metamorphosis**, once it has enough evolutions (about two runs of growing):

{{metamorph}}

1. A toast says **Ready to change** at the start of a run once it has them.
2. Steer the larva into a **hollow** by the path and press :rest: **Rest**.
3. Once it has settled, a cocoon of silk wraps it. It must stay bedded down until the change is done, glowing brighter as the change comes. Nothing can see it in the hollow meanwhile.
4. The cocoon bursts and out comes the **beetle**, with the launcher. It is the family's cafe for good: the save keeps it.

Waking it up too soon (pushing the Steer stick) starts the wait over. If a molt is going on, the cocoon waits for it to finish.

> [!tip] Plan the stop
> The cocoon takes a while, so arrive at the hollow with some Glow and no line of spirits behind you. The rest of the family can scout and forage meanwhile.

A game started without a save (tests and the workshop pages) plays the full beetle.

> [!note] Striders wait for the launcher
> Striders are too tall for the serving window and refuse White brew, so only the launcher can serve them. They don't come to a larva at all; they start showing up once your cafe is a beetle.
