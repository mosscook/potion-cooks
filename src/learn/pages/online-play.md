---
summary: How a family cafe runs on a Cloudflare room, what goes over the wire, and how your own spirit moves without lag.
status: reference
code: worker/routes.js, worker/room.js, worker/room-core.js, src/game/net.js, src/game/invite.js, src/game/predict.js, src/game/watch.js
updated: 2026-12-21
---
## One room per cafe

Online play is **server-authoritative**: one **Room** (a Cloudflare Durable Object) per cafe runs the very same `src/sim` rules at 30 ticks a second. The iPads send what their players do and draw what the room says.

```
iPad --(WebSocket /room/here/ws)--> Worker --> Room (runs the sim at 30 Hz)
iPad <-- whole state + new events, 10 times a second --'
```

## Which room

`/play/` connects to `/room/here/ws`. The Worker names the room after a **hash** of the player's public IP address (for IPv6, its home network part), so every device on one home Wi-Fi lands in the same cafe and nobody else does. The address itself is never stored.

That doesn't always hold on one Wi-Fi: iCloud Private Relay gives each iPad its own public address, and one device can arrive over IPv4 while the rest use IPv6. So every room also has a **join key**. Players hear it with the watch link, and the :invite: Invite button shares `/play/?join=ID.KEY`, which connects to `/join/ID/ws?key=KEY` (ID is the room's Durable Object id; a wrong key closes `4004`, and the page falls back to its network's cafe). A device keeps ID.KEY in localStorage once it has shared the cafe with someone else or came by invite, and from then on `/play/` connects by id instead of by address. IPv6 addresses are grouped by their /64 however they are written (`2001:db8::5` and `2001:db8:0:0:1::5` are one network).

`?room=CODE` joins a named room instead; `?solo` plays alone with the sim running on the iPad, like the workshop artifacts always do.

## Players and messages

- Up to **8** players (`MAX_PLAYERS`; it was 5). Each gets the lowest free id (`p1`...). A leaver's station is just left empty.
- Each tab sends a random **token** (`?me=` on the WebSocket URL; sessionStorage, and localStorage for the device). A socket with the token of a player still here takes that player over (the old socket is closed `4001`). A player who dropped mid-run is kept for 10 minutes of play: the same token gets the same id back and a `back` offer (spot or ship). Tokened pages ping every 5 s; one silent for 30 s is dropped (`4002`). A new tab borrowing the device's token (`new=1`) only reclaims a dropped player (`4003` otherwise).
- Clients send batches of commands at most 20 times a second, keeping only the latest stick value. The room stamps each command with the sender, so nobody can act for anyone else.
- The room sends the whole state and the events since the last send. A state message is about 15 KB.
- The room ticks only while someone is connected; empty rooms stop and unload.
- **Watchers** (up to 8) get the same state messages but have no spirit and no player slot; the room drops whatever they send. See [Watching the family play](watching).
- The family's **save** lives in the room's storage. See [Pebbles and the family save](pebbles).
- The **run** is kept there too. Cloudflare restarts a room within a few minutes of every deploy, with no warning, so the room stores a copy of the run every 5 seconds, whenever the save changes and when the last player leaves (`RoomCore.snapshot`). The new room plays on from it (`resume`) if it is under 30 minutes old and this version can: the same `STATE_VERSION` and feature versions, and a second of trial ticks without an error. Everyone who was playing counts as dropped, so their tokens bring them back as above. The save and the run are written together, so no run is paid twice.

## Your own spirit moves at once

Waiting for the room would make your own spirit feel laggy. So the client keeps a copy of its own player and steps it with the sim's own movement code every tick. Each state from the room says which of your messages it has applied; the client takes the room's copy and replays only what the room hasn't seen yet. Walking the deck, swivelling the launcher and the avatars outside all feel instant. Everything else stays with the room.

> [!plan] Not yet
> Sending only what changed instead of the whole state.
