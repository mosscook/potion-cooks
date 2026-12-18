---
summary: Throwing drinks at spirits beyond the window, aiming by looking, and the basic white brew.
status: live
code: src/sim/sim.js, src/game/main.js, src/content/balance.js
updated: 2026-12-18
---
## The launcher

The cafe has a launcher on its back. At :launch: Launch you sit in the seat on top and throw drinks at spirits out in the forest, up to **30** away. It works while walking, so you can serve without stopping.

## Aiming is looking

There is no separate aim control. A reticle sits where the middle of your view meets the ground:

- **Turn** the view to swivel the launcher.
- **Tilt** it to set the range. Tilt past the horizon for full range.
- The reticle **snaps** onto a spirit that wants a drink when you aim close to it.
- A dotted arc in the loaded drink's colour shows the throw.

Press :fire: **Fire** (hold to keep throwing), [[Space]], or tap the view.

## Loads

Your loads sit on an arc around the Fire button: the three rack drinks and **White**. Pick one before you throw. Rack drinks come off the rack. A load the rack has run out of is dim: tap it to ask the brewer for more (see [When the rack runs out](brewing#when-the-rack-runs-out)).

A drink lands with a splash, so you don't need a perfect hit. A spirit that wanted it is served:

| Hit | Tip |
| --- | --- |
| A craving spirit gets its drink | 9 Glow |
| A feral spirit gets its drink | 5 Glow, and it calms down |

A wrong drink makes a spirit a little less hungry but doesn't count as served.

## White brew

**White** is always loaded. It needs no rack or brewing, costs **1 Glow** a shot, and any spirit is satisfied after **3** white hits, for a small tip of 3 (Striders and Old Hollow refuse it). Each hit also stuns a feral spirit for a moment. It is the launcher's bread and butter when the rack is empty, and the best way to calm a feral spirit that is chasing the cafe.

## Who needs the launcher

- **Striders** are too tall for the window. Only the launcher reaches them.
- **Duskwing riders** circle the lights while flying, out of the window's reach. They also snatch drinks out of the air.
- **Feral spirits** won't queue. Calm them from range before they bite.

See [Patron kinds](patron-kinds).

> [!note] Larva
> A larva cafe has no launcher yet. It opens when the cafe becomes a beetle.

The **Launchor** bot can do this job too, ferals first. See [Bots](bots).
