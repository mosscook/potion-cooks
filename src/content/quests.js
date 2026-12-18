// Trinket quests (Moss, 2026-12-17, in the Waiter list: "Add trinket finding/trading friendly npc quests placed along
// the route"; sim/quests.js).
//
// Friendly travellers camp beside the path, each by a little lantern. The Waiter is the one they talk to: walk up and
// they speak (no button). Some have lost a trinket nearby and say roughly where ("back down the path, by a big rock");
// some will swap one trinket for another; Curio, the last before town, buys whatever trinkets the family still
// carries for pebbles. Trinkets glint on the ground and are picked up by standing on them, by the Waiter or the Beast,
// into the family's trinket bag. The travellers are shy of the Beast. Trinkets last one run.
//
//   talk         the Waiter this close (m) to a traveller: they talk; leave = walk this far off before they greet
//                you again (their remind or after line)
//   shy          a Beast this close: the traveller ducks and squeaks
//   pick         stand this close to a trinket to pick it up (and on the ground, not up a perch)
//   bag          trinkets the family can carry at once (one a traveller is waiting for always fits)
//   see / seek   a trinket glints within `see` of an avatar on foot, within `seek` once its owner has asked for it
//   lost         how far (m) from its owner a lost trinket lies
//   edge         trinkets and travellers keep within |x| < edge
//   xp           team XP (levels) for every traveller helped
//   trinkets     id -> name, colour, worth (pebbles Curio pays for it)
//   folk         the travellers, in route order: kind (a patron rig, content/patrons.js), colour, at (share of the way
//                from the glade to the town), side (-1 east / 1 west of the path), off (m from the path), and quest:
//                  find   { trinket, glow, pebbles, gives }   lost `trinket` nearby; bring it back
//                  trade  { wants, gives, glow, pebbles }     swaps `wants` for `gives`
//                  buy    { glow }                            buys every trinket nobody still wants, worth each
//                their lines: ask (first meeting: {way} and {where} say where a lost trinket lies), remind (met again
//                without it), thanks (done), after (later chats, round and round), shy (a Beast came close)
//   loose        trinkets lying along the route with no owner (more to trade or sell)
// The sim reads them as balance.quests (merged into BALANCE through content/features.js).
export const QUESTS = {
  talk: 2.6, leave: 5, shy: 4.5,
  pick: 1.1, bag: 5,
  see: 6, seek: 20,
  lost: [9, 16], edge: 26,
  xp: 6,
  trinkets: {
    marble: { name: 'Moon marble', color: 0xbfe6ff, worth: 1 },
    button: { name: 'Copper button', color: 0xe0915a, worth: 1 },
    specs: { name: 'Dew spectacles', color: 0x9fe8ff, worth: 1 },
    bobber: { name: 'Cork bobber', color: 0xff8f7a, worth: 1 },
    bell: { name: 'Silver bell', color: 0xdfe6f2, worth: 2 },
    horn: { name: 'Snail horn', color: 0xf2c58a, worth: 2 },
    key: { name: 'Acorn key', color: 0xc8925a, worth: 2 },
    scarf: { name: 'Moth-silk scarf', color: 0xe6dcff, worth: 3 },
    seed: { name: 'Star seed', color: 0xfff2a8, worth: 4 },
  },
  folk: [
    { id: 'dot', name: 'Dot', kind: 'hopper', color: 0x9ff5e6, at: 0.05, side: 1, off: 3.2,
      quest: { type: 'find', trinket: 'marble', glow: 6, pebbles: 1, gives: 'button' },
      lines: {
        ask: 'My moon marble bounced away {way}, {where}! Can you find it?',
        remind: 'Still no marble? It went {way}, {where}.',
        thanks: 'My marble! Here, have my lucky copper button.',
        after: ['Watch this! Boing!', 'I am going to be the best hopper in the whole forest.'],
        shy: 'Eek! A big beast!' } },
    { id: 'burl', name: 'Grandpa Burl', kind: 'pillbug', color: 0xb6f08c, at: 0.18, side: -1, off: 3.6,
      quest: { type: 'find', trinket: 'specs', glow: 10, pebbles: 1, gives: 'bobber' },
      lines: {
        ask: 'Hm? Who is that? I dropped my dew spectacles {way}, {where}, and now everything is a blur.',
        remind: 'Found my spectacles yet? {way}, {where}, I think.',
        thanks: 'Ah, there you are! Take my old cork bobber. A fisher up the creek lost hers.',
        after: ['In my day we walked the whole route on six legs.', 'Lovely night for a cup, if I could see the cup.'],
        shy: 'Hmph! I shall just curl up until it goes.' } },
    { id: 'tink', name: 'Tink', kind: 'inchling', color: 0xffcf6b, at: 0.25, side: 1, off: 3.4,
      quest: { type: 'trade', wants: 'button', gives: 'bell', glow: 6, pebbles: 0 },
      lines: {
        ask: 'I am mending my coat and I am one copper button short. Bring me one and I will swap you my silver bell.',
        remind: 'One copper button, that is all I need.',
        thanks: 'A perfect fit! The silver bell is yours. It rings lovely in the moonlight.',
        after: ['Snip, stitch, done.', 'Inch by inch, a coat gets made.'],
        shy: 'Oh! Too many teeth!' } },
    { id: 'wade', name: 'Wade', kind: 'strider', color: 0x7fd8ff, at: 0.315, side: 1, off: 3.8,
      quest: { type: 'trade', wants: 'bobber', gives: 'horn', glow: 8, pebbles: 1 },
      lines: {
        ask: 'My bobber floated off down the creek. Got a cork bobber for me? I will give you my snail horn.',
        remind: 'Nothing bites without a bobber.',
        thanks: 'Just the thing! Here, the snail horn. Blow it and everyone hears.',
        after: ['The fish are only shadows, but they are good company.', 'Long legs, dry feet.'],
        shy: 'Whoa there, big fellow!' } },
    { id: 'lumen', name: 'Lady Lumen', kind: 'duskwing', color: 0xe6dcff, at: 0.52, side: -1, off: 3.4,
      quest: { type: 'trade', wants: 'bell', gives: 'scarf', glow: 10, pebbles: 1 },
      lines: {
        ask: 'A silver bell, to ring the moon up! Bring me one and my moth-silk scarf is yours.',
        remind: 'Ting, ting. I can almost hear it.',
        thanks: 'Ting! Oh, it is perfect. Wear the scarf, darling, it suits a spirit.',
        after: ['Have you ever seen the moon up close? I have. It is very bright.', 'Mind the lamps, they make me dizzy.'],
        shy: 'A beast! How rude!' } },
    { id: 'hush', name: 'Hush', kind: 'drifter', color: 0xc49bff, at: 0.64, side: 1, off: 3.2,
      quest: { type: 'find', trinket: 'key', glow: 12, pebbles: 2, gives: null },
      lines: {
        ask: 'Shh. I locked my little box and dropped the acorn key {way}, {where}.',
        remind: 'Shh. The key. {way}, {where}.',
        thanks: 'Shh, thank you. Two pebbles for you. Do not tell anyone what is in the box.',
        after: ['Shh.', 'Listen. The forest is humming.'],
        shy: '...!' } },
    { id: 'knot', name: 'Old Knot', kind: 'pillbug', color: 0xff9f6b, at: 0.76, side: -1, off: 3.6,
      quest: { type: 'trade', wants: 'horn', gives: 'seed', glow: 10, pebbles: 2 },
      lines: {
        ask: 'I call the night in with a horn, but mine cracked. Bring me a snail horn and I will give you my star seed.',
        remind: 'Still waiting on that horn.',
        thanks: 'Toot! Now the night knows to come. Take the star seed, it wants to see the town.',
        after: ['Toot!', 'I have walked this path since it was a crack in the moss.'],
        shy: 'Roll up, roll up, roll away!' } },
    { id: 'curio', name: 'Curio', kind: 'hopper', color: 0xff7aa8, at: 0.9, side: 1, off: 3.6,
      quest: { type: 'buy', glow: 2 },
      lines: {
        ask: 'Trinkets! I collect trinkets. Bring me what you find along the way and I pay in pebbles.',
        remind: 'Nothing for me today? I will be right here.',
        thanks: 'Oh, oh! Into my collection they go. Pebbles for you!',
        after: ['Every trinket has a story.', 'Buttons, bells, keys, I love them all.'],
        shy: 'Ack! Do not eat my collection!' } },
  ],
  loose: ['button', 'bobber', 'bell', 'horn'],
};
