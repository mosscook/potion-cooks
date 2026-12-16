---
summary: Follow the family cafe without playing, from the same house or far away: pick who to follow, a gentle camera, inside or out.
status: live
code: src/game/watch.js, worker/room-core.js, worker/room.js, worker/routes.js, src/game/net.js
updated: 2026-12-16
---
## Watching, not playing

Grandparents (or anyone who would rather look on) can **watch** the family cafe. A watcher has no spirit: they see what the players do, but nothing they press changes the game, and they don't take a player's place. Up to **8** people can watch at once.

## Opening it

- **In the same house:** add `?watch` to the game's address: [potioncooks.com/play/?watch](/play/?watch). (With a named room: `?room=OWLS&watch`.)
- **From anywhere:** a player taps the **eye** button by the sound button and shares the link it makes (on an iPad, the share sheet opens; on a computer, the link is copied). The link opens the watch view of that family's cafe from any network.

The eye button shows how many people are watching, so the family knows when someone is following along.

## The watcher's buttons

All along the bottom of the screen:

| Button | What it does |
| --- | --- |
| ‹ name › | Who to follow: the cafe itself (the beetle), or one of the spirits, by name in their flame's colour. ← → on a keyboard. |
| Camera | **Follow**: behind and a little above, turning slowly after them. **Above**: high up, looking down. **Orbit**: a slow circle round them. C on a keyboard. |
| Inside / outside | The cabin or the forest. It goes where the spirit you follow is (outside as an avatar or at Steer, Launch or the Counter; inside in the cabin) until you change it, and again when they move on. ↑ ↓ or V. |
| Tour | Moves on to the next spirit by itself every 25 seconds. T. |

The corner view shows the other side: the cabin while you watch outside, the forest while you watch inside.

## Gentle on purpose

Every camera glides: no first-person views, no shaking, no speed blur, and switching who you follow slides across rather than cutting. The fog is pushed back further than the players have it, so there is more to see.

> [!build] How it works
> A watcher connects with `?watch=1` (or `/watch/ID/ws?key=KEY` from a watch link, where ID is the room's Durable Object id and KEY a random key the room keeps). The room adds it to its watchers, not its players: it gets `hello` with no player id and every state message, and anything else it sends is dropped. See [Online play](online-play).

> [!plan] Not yet
> A button to make a new watch link (so an old one stops working), and watching a game controller's d-pad.
