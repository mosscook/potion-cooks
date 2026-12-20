---
summary: How this guide is put together, how to add or change an article, and the house style.
status: reference
code: src/learn/toc.js, src/learn/md.js, src/learn/data.js, src/learn/learn.js, test/learn/learn.test.js
updated: 2026-12-16
---
## How it works

This guide has **no build step**. It lives in the game's repository next to the code:

| File | What |
| --- | --- |
| `src/learn/pages/<slug>.md` | One article per file, in Markdown |
| `src/learn/toc.js` | The sections and the articles in each, in reading order, with their titles and icons |
| `src/learn/data.js` | **Data blocks**: tables and cards drawn from the game's own content files |
| `src/learn/md.js` | The small Markdown renderer |
| `src/learn/learn.js`, `learn.css`, `index.html` | The reader: navigation, search, layout |
| `src/learn/models.js`, `model-list.js` | **Live 3D models**: the game's own model builders, drawn in boxes you can turn |
| `src/learn/img/` | Screenshots, as small JPEGs |

The site serves `potioncooks.com/learn/<slug>` as the guide's one page, which fetches and renders `pages/<slug>.md`. A change merged to `main` is live as soon as it deploys.

## Adding an article

1. Write `src/learn/pages/<slug>.md`. Slugs are lowercase words joined by dashes.
2. Add `['<slug>', 'Title', 'icon']` to its section in `src/learn/toc.js`. The icon is any name from `src/game/icons.js`.
3. Run `npm test`: the guide's tests check the article, its links, blocks, icons and images.

## Front matter

Each article starts with:

```
---
summary: One sentence, shown under the title and in search.
status: live
code: src/sim/forage.js, src/content/ingredients.js
updated: 2026-12-16
---
```

- **status**: `live` (in the game), `building` (in an open pull request), `planned` (designed, not built), `mixed` (some of each) or `reference` (for builders).
- **code**: the files the article describes, comma separated. They become links to GitHub.
- **updated**: the date of the last real change.

## Writing

- `## Heading` and `### Subheading`. The title comes from the table of contents, so don't repeat it.
- Link to another article by its slug: `[Glow](glow)`, or a section: `[waves](swarm-waves#the-ledger)`.
- Game icons inline: `:steer:` or any icon name between colons.
- Keys: `[[E]]`.
- Callouts: a quote that starts with `[!tip]`, `[!note]`, `[!kids]`, `[!plan]`, `[!warn]` or `[!build]`, optionally followed by a title.
- Images on their own line: `![alt text](img/name.jpg "Caption")`.
- A live 3D model on its own line: `{{model beetle Caption}}`. Prefer a model to a screenshot of the asset viewer; keep screenshots for moments of play.
- Tables, lists, code blocks and `---` rules work as usual.

## Data blocks

Never copy a number from the game's content into an article if a data block shows it: write the block on its own line and the guide renders it from the content files, so it can't go stale.

| Block | Shows |
| --- | --- |
| `{{drinks}}` | The drinks and their brewing games |
| `{{stations}}` | Every station |
| `{{bots}}` | Every bot and its cost |
| `{{patrons}}` | A card per patron kind |
| `{{patronLinks}}` | Each kind's home garnish, best seat and favour, as pictures |
| `{{favours}}` | What each favour does and the seat it helps |
| `{{ingredients}}` | A card per ingredient |
| `{{evolutions}}` | The evolution tree |
| `{{molt-costs}}` | Growth costs and sources |
| `{{stages}}` | Life stages |
| `{{metamorph}}` | What a larva needs to become a beetle |
| `{{glow}}` | Glow in and out |
| `{{towers}}` | Tower kinds and levels |
| `{{waves}}` | Wave budgets and bounties |
| `{{caches}}` | Shrubs, hives and stones |
| `{{beast-tail}}` `{{beast-camo}}` `{{beast-reach}}` | The Beast's tail swing, camouflage and running pick reach |
| `{{waiter-climb}}` `{{waiter-swim}}` | The Waiter's vine climbing and swimming speeds |
| `{{brambles}}` | Shadow spirit numbers |
| `{{glade}}` | The Lantern Glade's rules and numbers |
| `{{route}}` | Landmarks along the route |
| `{{avatars}}` | The three avatars compared |
| `{{keys}}` | Keyboard keys |
| `{{pad}}` | Game controller buttons |
| `{{serving}}` | Tips for rack drinks and the extras for handing them over |
| `{{bar}}` | The Bar: tips by stars, moods and their fixes, garnish natures, the streak |
| `{{regulars}}` | The regulars |
| `{{sections}}` | The home page's section cards |
| `{{model id Caption}}` | A live 3D model you can turn (ids in `src/learn/model-list.js`) |

New blocks go in `BLOCKS` in `src/learn/data.js`.

## House style

- Write for a family first: short sentences, plain words, what you **do** before how it works.
- Say what is true **today**. Put designs that aren't built in a `[!plan]` callout, and give the article the right status.
- Numbers in prose are fine when they help, but round them, and prefer a data block.
- Screenshots: 1280 px wide at most, JPEG, under about 150 KB.

## Keeping it current

A pull request that changes how the game plays should update the guide in the same pull request: the article (and its `updated:` date) and a line in [What's new](whats-new). The checklist in [Adding a feature](adding-a-feature) includes it.
