---
summary: The three big spirits of the route, Thornback, Old Hollow and the Lantern Matriarch, what each one wants and how the family deals with it.
status: live
code: src/sim/bosses.js, src/content/bosses.js, src/art/patrons.js, src/game/features/bosses.js
updated: 2026-12-16
---
## Three bosses on the road

Once a run, at its own spot on the route, each boss turns up. Each one asks for something special, and each one needs a different part of the family:

- **Thornback** coils round the cafe. It's a job for the **launcher**, the **Waiter** and the **Beast** together.
- **Old Hollow** wants a long order at the window. It's a job for the **Counter** and the **Brewer**.
- **The Lantern Matriarch** circles high above the lights. It's a job for the **launcher**, **Steer** and whoever serves her riders.

{{model bosses Thornback, the bramble centipede, and the Lantern Matriarch with her lantern hive.}}

{{bosses}}

## Word comes first

A while before a boss's spot, a **rumour** comes in: which boss is ahead and what it will want, like "Thornback ahead · Ember + Thornrose". That is the time to plan. Forage the ingredient it needs, brew its drinks, and get the rack and pantry ready before it arrives.

Thornback and the Lantern Matriarch need the launcher, so they stay away from a larva cafe. Once the cafe has become a beetle, they come.

## Thornback

A giant centipede of bramble segments. Every segment is a flame in a collar of thorns, and its head wears a crown of them.

{{model patron:thornback Thornback, each segment glowing in the colour of the drink it wants.}}

It crawls out of the undergrowth and **coils round the cafe**. While it holds on, the beetle can't walk, and it **squeezes Glow** out of the cafe, a little for every segment still hungry.

- **Each segment wants its own drink.** Its flame shows which colour. Throw that drink from the **launcher** and land it on the segment. Three **white** hits fill a segment too, so the Waiter's arrows help.
- **The head wants an Ember with Thornrose on it.** Land an Ember on the head while the **pantry holds a Thornrose**, and it goes on.
- **Thornrose sprouts where it coils.** A couple of sprigs grow up round it. The **Beast** (or the Waiter's sling) picks one up just by walking over it, then brings it back to the hatch.
- **The Waiter's mace trims its thorns.** A trimmed segment makes the whole body flinch still for a few seconds (no squeezing), and the first trim of each segment drops another Thornrose sprig.
- **Fed whole, it lets go**, pays out and crawls off.

If it's left coiled too long, its hungry segments **split off as feral thornlings** that chase the cafe, and the rest of it crawls away.

## Old Hollow

The walking stump from [Patron kinds](patron-kinds). It wants five drinks, mostly Moss, and its ticket at the Counter lists them all at once, often with a topping. Patrons near it wait longer while it is content. Kept waiting, it **stomps** and the bots stumble. See [Serving](serving) for tickets and toppings.

Served full, it now pays a **boss reward** on top of its tips.

## The Lantern Matriarch

A huge moth carrying a glowing lantern hive under her body, with her spirit riding high on her back. A few **Duskwing riders** come with her.

{{model patron:matriarch The Lantern Matriarch, her lantern hive hanging under her.}}

- **She circles the cafe high up, drinking from its lights.** While the cafe is open she circles close and drinks the most. Shut up shop and she circles wider and drinks less. **Rest** at Steer and the cafe goes dark: she drifts far out and can't drink at all.
- **She dives every few seconds.** Only then can a drink reach her. Watch for "She dives!" at the launcher and lob a **Dew** at where she will be.
- **Her Dew must glimmer.** It only counts while the pantry holds **Starmoth dust**, and each one uses a pinch.
- **Her riders bring the dust.** Each rider served full drops Starmoth dust in the pantry. So serve the swarm to make the boss's brew.
- Three glimmering Dews and she is content, pays out and flies off.

Kept waiting too long, she **settles on the shell** and drinks hard. Shoo her off with white hits: the Waiter's mace or arrows, or white brew from the launcher. Shooed off, she leaves without paying.

## What a boss pays

A content boss pays **Glow**, **pebbles** and **Growth**, and leaves an **ingredient gift** on the pantry shelves: a Thornrose from Thornback, Amber sap from Old Hollow, Starmoth dust from the Matriarch. A boss that gives up or is shooed off pays nothing.

> [!tip] Testing
> Open the game with `?dev` (for example `/play/?dev`) and a dashed gold button calls a boss right away: Thornback first, then the Lantern Matriarch.
