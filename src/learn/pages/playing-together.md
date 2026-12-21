---
summary: How a family shares one cafe across several iPads, and what happens when someone joins or leaves.
status: live
code: worker/routes.js, worker/room.js, worker/room-core.js, src/game/net.js, src/game/invite.js, src/game/back-card.js, src/sim/pause.js, src/game/pause.js
updated: 2026-12-21
---
## One cafe per home

Open [potioncooks.com/play](/play/) on each iPad. Every device on the same home Wi-Fi usually lands in the **same cafe**. There are no accounts or codes to type. Up to **eight** players can share a cafe. There are four stations that take one spirit each (Steer, Launch, the Bar and Automate), so with more than four, the others go out into the forest as avatars, fly the Kite, or plan at the Map.

Each player is their own spirit, with their own look and name. Other players' names float over their spirits.

## Bringing in an iPad that ended up alone

Now and then an iPad on the same Wi-Fi opens a cafe **by itself**. The game finds the family by the home's internet address, and some iPads don't show the home's address: iCloud Private Relay gives each iPad its own, and an iPad can come in over a different kind of address (IPv4 or IPv6) from the rest.

To bring it in, someone already in the cafe presses :invite: **Invite**, by the spirits on the title card or in the top bar during a run. It opens the share sheet: AirDrop or message the link to the lonely iPad, and opening it puts that iPad in your cafe.

Each iPad **remembers** the family cafe once it has played there with someone else, or came by an invite. After that, plain potioncooks.com/play goes straight back to it, even if its address changes. An invite only works for the cafe it came from; one that no longer works just opens the cafe for that network.

## Sharing the stations

- Only **one player** can work a station at a time. If Steer is taken, pick something else.
- **Exit**, **Map** and **Kite** are the exceptions: any number of players can be outside, planning at the chart or flying a kite at once.
- Players who are not at a station walk around the cabin deck.

When a player leaves the game, their station simply becomes free. Nothing takes over for them, so switch on a bot if you need one. See [Bots](bots).

## Coming back after a drop

If an iPad drops out mid-run (it went to sleep, lost the Wi-Fi, or the game was closed), open the game again on the same iPad. You come back as the **same spirit** in the same run. You wait on the ship, and a card asks where to go:

- **Your spot**, shown by its icon: the station you were working, or your avatar out in the forest where you left it, with whatever it was carrying. If someone took your station while you were away, you stand beside it instead.
- **The ship** (the beetle): stay on the deck. From outside, your pack is unloaded into the pantry, as if you had come in through the hatch.

The cafe keeps your spot for **ten minutes** of play, and only for the run you were in. A spirit whose iPad goes quiet for half a minute is taken out of the cafe, so nobody is left stuck at a station.

## When the game is updated

When a new version of the game goes out, the cafe has to restart. The run goes on: every iPad says *Reconnecting…* for a moment, the cafe is back where it was a few seconds before, and the same card asks each player whether to go back to their spot. The same goes for a run everyone has left: come back within **half an hour** and it is still there.

Now and then an update changes the rules of a night too much for the old run to go on. Then you land where the cafe is parked and set off again; everything in the family's save is kept.

## Starting and ending runs

Anyone can press Play on the title card or the end card, and the run starts for everybody. If a run is already going when you open the game, you join it.

## Pausing

Anyone can pause the game for **everybody**: press :pause: Pause in the top bar (or [[P]] on a keyboard). Every iPad dims, a big pause sign comes up, and a toast says who paused. Nothing moves on while paused: no Glow drains, no patrons come, no timers run. Taps on the dimmed screen do nothing.

Anyone can carry on, not just the one who paused: press the glowing :play: button where Pause was. The game goes on from exactly where it stopped.

The button sits up in the top bar, away from both thumbs, so nobody pauses by accident in the middle of a rush.

## Playing alone

Add `?solo` to the address ([potioncooks.com/play/?solo](/play/?solo)) to play a cafe of your own, even when others in the house are playing. Solo games keep their save on the iPad.

## Family on different networks

Grandparents in another house? Everyone can open the same named room by adding `?room=` and a code of four to eight letters or numbers, for example `potioncooks.com/play/?room=OWLS`.

Would they rather just watch? Tap the **eye** button by the sound button and send them the link. See [Watching the family play](watching).

> [!tip] Talk to each other
> The game is designed so that one person can't see everything. The steerer sees the road ahead, the planner sees the map, the person outside sees what is ripe, and the person at the Bar sees the line. Say what you see.

> [!build] How it works
> Each cafe is a small server room on Cloudflare that runs the same game rules the iPads do. See [Online play](online-play).
