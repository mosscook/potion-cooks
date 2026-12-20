// Pets (Moss 2026-12-20: "Add a shop to the town where you can buy little cosmetic pet/familiars for pebbles").
// Little forest critters that tag along after a spirit: round town, about the cafe's cabin, and after the Waiter or
// the Beast out in the forest. They are only for company: no pet changes a number in the game.
//
// The family buys them with its pebbles at Tansy's pet burrow in Mushroom Hollow (content/town.js builds the shop's
// items from this list; sim/town.js sells them like any other item, one level each). A pet the family owns can tag
// along after any of its spirits, so brothers and sisters can each take the same kind along; each player picks their
// own (sim/pets.js), and the device remembers the pick for the next visit (game/pets.js).
//
// The sim reads this as balance.pets (merged into BALANCE through content/features.js); art/pets.js builds the models.
//
//   list      every pet, in the shop's order (cheapest first):
//     id        the pet's id, also its shop item id (so it must not clash with any other town item)
//     name      as the shop card and the guide say it
//     what      the shop card's line about it
//     price     pebbles
//     move      how it gets about (art/pets.js, game/pets.js): 'hover' (flies at shoulder height), 'drift' (floats,
//               slowly), 'glide' (slides along the ground), 'hop' (bounces), 'scurry' (runs, and rolls up into a
//               ball when it has to hurry), 'flutter' (loops about on soft wings), 'orbit' (circles your head)
//     color     its main colour (the halo of the ones that glow, the guide's swatch)
//   follow    how a pet keeps up, in units of the spirit's height (each view scales them to its own size):
//     behind, side   where it likes to be, behind and beside you
//     near           closer than this it stops and idles (wanders a little, looks about)
//     speed          its own pace (x its move's pace, art/pets.js MOVES); it hurries when far behind
//     hurry          further than this it runs at the hurry pace (x speed)
//     jump           further than this (left far behind, or you went through a door) it pops back beside you
export const PETS = {
  list: [
    { id: 'puffball', name: 'Puffball', what: 'A dandelion puff that drifts after you', price: 10, move: 'drift', color: 0xf3f0ff },
    { id: 'firefly', name: 'Firefly', what: 'Blinks its little lantern at your shoulder', price: 15, move: 'hover', color: 0xffd86b },
    { id: 'mossling', name: 'Mossling', what: 'A moss ball in a toadstool hat. Boing', price: 20, move: 'hop', color: 0x74c489 },
    { id: 'snailing', name: 'Snailing', what: 'Slow and steady. Steadier than slow', price: 25, move: 'glide', color: 0xff9f6b },
    { id: 'pillpup', name: 'Pillpup', what: 'Rolls into a ball to catch up', price: 35, move: 'scurry', color: 0x8fa6d8 },
    { id: 'mothkit', name: 'Moth kit', what: 'Loops about you on velvet wings', price: 50, move: 'flutter', color: 0xc49bff },
    { id: 'emberkin', name: 'Emberkin', what: 'A spark of an old lantern that circles your head', price: 80, move: 'orbit', color: 0xffa040 },
  ],
  follow: { behind: 0.75, side: 0.55, near: 0.35, speed: 1, hurry: 2.2, jump: 9 },
};
export const PET_IDS = PETS.list.map(p => p.id);
export const petDef = id => PETS.list.find(p => p.id === id) || null;
