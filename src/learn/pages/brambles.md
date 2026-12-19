---
summary: Dark thorny mazes at the edges of the route, the shadow spirits that guard them, and the glowing hearts inside.
status: live
code: src/sim/brambles.js, src/art/brambles.js, src/content/brambles.js
updated: 2026-12-19
---
## Thickets in the dark

At the outer edges of the route grow **bramble thickets**: small mazes of thorny hedges with two doors on the side facing the path. In the deepest cell of each glows a **bramble heart**, full of Glow.

Something lives in there.

## Shadow spirits

Under each thicket sleep **shadow spirits**: dark ink spirits on tendrils, with a faint aura. They wake when an avatar steps inside and patrol from cell to cell. They never leave their thicket.

- They **see** in a cone in front of them. Hedges block their sight.
- They **feel** anything right beside them, whichever way they face.
- They **hear** you moving fast, even through hedges.
- When they notice you they **chase**. When they lose you they **search** where they last saw or heard you.

Their colour tells you their mood: **violet** on patrol, **amber** searching, **pink** chasing.

{{model shadow A shadow spirit on patrol, its purple eye watching.}}

{{brambles}}

## Getting caught

A shadow that catches you **saps Glow** from the cafe, **spills your pack**, and throws you out of the maze at the **nearest entrance**, still on foot and facing the path. Then it rests a moment. Catch your breath and try again, or head home. You can jump over one; it can't reach far up.

## Getting through

- **Walk**, don't run. Shadows hear fast movement.
- Watch their sight fans, which stop at hedges. Slip past behind them.
- The **Waiter** can dazzle a shadow with any white-brew hit, and outruns a chase.
- The **Beast** easily outruns them, but loudly.

The heart in the middle gives the cafe a good chunk of Glow, and grows back after a couple of minutes.

{{model bramble-heart A bramble heart: a glowing seed of Glow in a cradle of thorny ribs.}}

> [!kids] Spooky on purpose
> Shadow spirits are meant to be a little scary, like a game of hide and seek in the dark. They can't hurt your spirit. They just take some Glow and send you home.

> [!build] The beetle and the brambles
> The cafe walks around the thickets; it never goes in. The mazes are grown from the world seed, so they are the same every run.
