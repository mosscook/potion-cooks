// Pets (Moss 2026-12-20: "Add a shop to the town where you can buy little cosmetic pet/familiars for pebbles").
// The family buys pets at the pet shop in Mushroom Hollow (content/town.js, sold like any town item by sim/town.js:
// what the family owns is in its save, S.prog.town). Each player picks which of the family's pets tags along after
// their spirit, or none; everyone draws it (game/pets.js). A pet changes nothing else: it is only for company.
//
//   player.pet   the id of the pet tagging along (content/pets.js), or absent
//
// Command (any time: in a run, in town, on the end card, paused too): pet { pet: id | null }: take that pet along
// (only one the family owns), or none. Buying a pet takes it along at once (sim/town.js buy).
// Event: pet { pid, pet } (pet null: put away)
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { owned } from './town.js';

const PHASES = ['title', 'play', 'won', 'lost', 'town'];
export const isPet = (world, id) => typeof id === 'string' && !!world.content.balance.pets?.list.some(p => p.id === id);
// the family owns this pet (a tester's ?dev unlock of its id counts too, as for any town item)
export const ownsPet = (S, world, id) => isPet(world, id) && (owned(S.prog, id) > 0 || !!S.dev?.unlock?.includes(id));
// every pet the family owns, in the shop's order
export const familyPets = (S, world) => (world.content.balance.pets?.list || []).filter(p => ownsPet(S, world, p.id)).map(p => p.id);

// take pet `id` along (null: none). Returns true if it changed.
export function setPet(S, world, p, id, ev) {
  const want = id == null || id === '' ? null : String(id);
  if (want !== null && !ownsPet(S, world, want)) return false;
  if ((p.pet ?? null) === want) return false;
  if (want) p.pet = want; else delete p.pet;
  ev.push({ type: 'pet', pid: p.id, pet: want });
  return true;
}

export const feature = {
  id: 'pets', version: 1, order: 96,
  commands: {
    pet: { doc: 'pet: take one of the family\'s pets along (content/pets.js ids), or null to put it away (any time)', phases: PHASES, frozen: true,
      run: (S, world, p, c, ev) => { setPet(S, world, p, c.pet, ev); } },
  },
};
