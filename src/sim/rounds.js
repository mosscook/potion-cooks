// Rounds at the Bar (the unified design's PR 4, "Groups and waves"; numbers in content/bar.js round). More patrons at
// once means a simpler serve: a group turns up as one kind wanting one drink in one mood (sim.js stepCrowds tags each
// with grp, sim/bar.js readPatron gives them one mood), so when one of them steps up, one brew and one garnish fill a
// bottle for each of the group in line, and the bottles go down the bar together, as a tray.
//
//   the party     the patron who stepped up, then the rest of its group in line that want the same drink, oldest first,
//                 one bottle each. A kind in round.kinds (the Inchling) takes all the drinks it still needs from one
//                 round. The cauldron caps the bottles (cafe stats cauldron: 3 for the larva, 5 for the beetle).
//   the order     sim/bar.js sizes it when it starts (o.n bottles; each past the first costs round.extra more), and when
//                 the tray reaches the patron who ordered (or one of its party) it pours for the party as it is then:
//                 a member who left is skipped, a bottle nobody is there for is wasted.
//   the tip       round.tip per bottle (base + star per star; one garnish, one set of stars for them all). The streak
//                 counts the round once, a delight (three stars) is one delight.
//
// Pure: plain data in, plain data out, no three.js or DOM.

const ROUND = world => world.content.balance.bar?.round;
const inLine = s => s.state === 'wait' || s.state === 'impatient';

// how many bottles one brew at the Bar can pour (the cauldron, from the cafe's stage)
export const cauldronOf = (S, world) => Math.max(1, S.cafe?.stats?.cauldron ?? ROUND(world)?.bottles ?? 1);
// does a patron of this kind take a whole round itself (all the drinks it still needs)?
export const takesRound = (world, s) => !!ROUND(world)?.kinds?.includes(s.kind);
// the drinks one member of a party takes from a round
const sips = (world, s) => takesRound(world, s) ? Math.max(1, s.left ?? 1) : 1;

// who a round of drink i for `lead` fills, from the line q (oldest first): [{ s, n }], lead first, at most `cap`
// bottles in all. Just [{ s: lead, n: 1 }] for a patron on its own: an order, not a round.
export function partyOf(S, world, lead, i, q, cap = cauldronOf(S, world)) {
  if (!ROUND(world)) return [{ s: lead, n: 1 }];
  const out = [{ s: lead, n: Math.min(cap, sips(world, lead)) }]; let tot = out[0].n;
  if (lead.grp != null) for (const s of q) {
    if (tot >= cap) break;
    if (s === lead || s.grp !== lead.grp || s.want !== i || !inLine(s)) continue;
    const n = Math.min(cap - tot, sips(world, s)); out.push({ s, n }); tot += n;
  }
  return out;
}
// the bottles a party takes
export const bottlesOf = party => party.reduce((a, m) => a + m.n, 0);
// is s one of lead's party for drink i (same group, same drink, in line)?
export const inParty = (lead, s, i) => s === lead || (lead?.grp != null && s.grp === lead.grp && s.want === i && inLine(s));
// what a round of n bottles costs, on top of the order's own cost
export const roundExtra = (world, n) => Math.max(0, n - 1) * (ROUND(world)?.extra ?? 0);
