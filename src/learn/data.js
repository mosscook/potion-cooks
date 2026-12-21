// Data blocks for the Learn guide: {{name args}} on its own line in a page renders here, straight from the game's
// own content files, so the numbers in the guide are always the numbers in the game. Pure (no DOM): Node tests
// render every page with it. Add a block by adding a function to BLOCKS; "Editing this guide" lists them.
import { CONTENT } from '../content/index.js';
import { BRANCH_CSS } from '../content/evolutions.js';
import { icon } from '../game/icons.js';
import { esc } from './md.js';
import { MODEL_NAMES } from './model-list.js';
import { PAD_GUIDE } from '../game/gamepad.js';
import { routeFor } from '../content/roads.js';
import { tellSvg } from '../game/tells.js';

const C = CONTENT, B = C.balance;
// a town's content by id ({{shops dewmere}}); Mushroom Hollow by default
const townOf = id => (id && B.towns?.[id.trim()]?.shops) ? B.towns[id.trim()] : B.town;
const DRINK = Object.fromEntries([...C.drinks, C.white].map(d => [d.id, d]));
const n = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toString();
const pct = v => Math.round(v * 100) + '%';
const sec = v => n(v) + ' s';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const chip = (id, text) => { const d = DRINK[id]; return d ? `<span class="chip" style="--c:${d.css}"><span class="i">${icon(d.id in DRINK ? d.id : 'white')}</span>${esc(text ?? d.name)}</span>` : esc(id); };
const ic = (name, color) => `<span class="i"${color ? ` style="color:${color}"` : ''}>${icon(name)}</span>`;
const table = (head, rows, cls = '') => `<div class="table ${cls}"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const facts = list => `<dl class="facts">${list.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const card = (title, iconName, color, body, cls = '', m = '') => `<article class="card ${cls}${m ? ' has-model' : ''}" style="--c:${color || 'var(--ink)'}">${m ? model(m, 'mini') : ''}<header>${iconName ? ic(iconName) : ''}<h4>${title}</h4></header>${body}</article>`;
// a live 3D model box (models.js draws it once it nears the screen); in a card it sits at the top
export const model = (id, cls = '') => MODEL_NAMES[id] ? `<div class="model ${cls}" data-model="${esc(id)}" role="img" aria-label="${esc(MODEL_NAMES[id])}"><canvas></canvas></div>` : '';
const grid = cards => `<div class="cards">${cards.join('')}</div>`;
const hex = v => '#' + v.toString(16).padStart(6, '0');

const HABITAT = { sand: 'Sand edges and warm rocks', creek: 'Creek banks and wet hollows', rock: 'Against boulders', clearing: 'Open clearings',
  log: 'The log bridge and big roots', high: 'On top of Beast-only climbs', bramble: 'Deep inside the bramble mazes', fern: 'Fern beds (most in the Fernwood)', gift: 'Gifts from served spirits' };
const TIER = { common: 'Common', augmented: 'Augmented', boss: 'Boss' };

// what a town upgrade level does, in words (content/town.js fx)
const FX_WORDS = { pack: v => `+${v} pack slot${v === 1 ? '' : 's'}`, rack: v => `+${v} rack slots`, pantry: v => `+${v} pantry jars`, glowMax: v => `+${v} Glow in the sac`,
  walk: v => `walking burns ${pct(1 - v)} less Glow`,
  ferry: () => 'the buddy flies pickings home', ferrySpeed: v => `buddy flies ${pct(v - 1)} faster`, ferryLoad: v => `+${v} a trip`,
  waders: () => 'puddles no longer slow you', wispGlow: v => `+${v} Glow a wisp` };
const fxWords = fx => Object.entries(fx).map(([k, v]) => FX_WORDS[k] ? FX_WORDS[k](v) : `${k} ${v}`).join(', ');

// the patron links as pictures: a kind's home garnish (with the tell it gives), a seat in its seat colour, a favour
const ingChip = id => { const g = C.ingredients.find(x => x.id === id); return g ? `<span class="chip" style="--c:${g.css}"><span class="i">${icon(g.id)}</span>${esc(g.name)}</span>` : ''; };
function homeChip(p) {
  if (!p.home) return '<span class="muted">none: what grows nearby</span>';
  const g = C.ingredients.find(x => x.id === p.home), fancy = B.bar.fancy.includes(g?.trait), m = B.bar.moods.find(o => o.traits.includes(g?.trait));
  return `${ingChip(p.home)} <span class="tell" title="${fancy ? 'any mood' : esc(m?.id || '')}">${tellSvg(fancy ? 'any' : m?.id)}</span>`;
}
const seatChip = id => { const S = B.favours?.seats[id]; return S ? `<span class="chip seat" style="--c:${S.css}"><span class="i">${icon(S.icon)}</span>${esc(S.name)}</span>` : ''; };
const favourChip = id => { const F = B.favours?.list[id], S = F && B.favours.seats[F.seat]; return F ? `<span class="chip" style="--c:${S?.css || 'var(--ink)'}"><span class="i">${icon(F.icon)}</span>${esc(F.name)}</span>` : ''; };
const COMES = { trickle: 'alone', group: 'in groups', wave: 'in waves' };
const linkFacts = p => p?.seat ? [['Home garnish', homeChip(p)], ['Best seat', seatChip(p.seat)], ['Favour', favourChip(p.favour)], ['Turns up', p.comes.map(c => COMES[c]).join(', ')],
  p.fussy > 1 ? ['Fussy', `tips ×${n(p.fussy)}`] : null, p.brood ? ['Brood form', esc(p.brood.name) + 's'] : null].filter(Boolean) : [];

export const BLOCKS = {
  // a live 3D model on its own: {{model id Caption}} (ids in model-list.js)
  model(args) {
    const [, id, caption] = (args || '').match(/^(\S+)\s*(.*)$/) || [];
    if (!MODEL_NAMES[id]) return `<div class="block-missing">Unknown model: ${esc(id || '')}</div>`;
    return `<figure class="model-fig">${model(id)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
  },

  // the guide's home: one card per section with its articles
  sections(_, ctx) {
    return `<div class="sections">${ctx.sections.filter(s => s.pages.length).map(s => `<section class="section-card"><a class="section-head" href="${ctx.link(s.pages[0][0])}">${ic(s.icon)}<span><b>${esc(s.title)}</b><small>${esc(s.blurb)}</small></span></a><ul>${s.pages.map(([slug, title, i]) => `<li><a href="${ctx.link(slug)}">${ic(i)}${esc(title)}</a></li>`).join('')}</ul></section>`).join('')}</div>`;
  },

  drinks() {
    const games = { stir: ['stir', 'Stir: tap as the ladle passes the glowing arc'], pour: ['pour', 'Pour: hold to tip, let go between the rings'], pick: ['moss', 'Pick: tap the bulbs while they are ripe'] };
    return grid([...C.drinks.map(d => card(d.name, d.id, d.css, `<p>${games[d.game][1]}.</p>`, '', 'bottle:' + d.id)),
      card(C.white.name, 'white', C.white.css, `<p>The launcher's basic brew: always loaded, no brewing, ${B.launch.white.glow} Glow a shot. ${B.launch.white.hits} white hits satisfy any spirit that accepts it.</p>`, '', 'bottle:' + C.white.id)]);
  },

  stations() {
    const what = { steer: 'Walk the cafe along the route. Rest here too.', launch: 'Throw drinks at spirits beyond the window.', bar: 'Brew each patron\'s drink to order, garnish it and slide the bottle down the bar. Fill the rack here too.',
      automate: 'Switch the stone golem bots on and off.', exit: 'Step outside as an avatar.', map: 'Plan the route on the chart.', kite: 'Float up on a string and look around, safe from everything.' };
    return grid(C.stations.filter(s => !s.hidden).map(s => card(s.name, s.id, hex(s.color), `<p>${esc(what[s.id] || '')}</p><p class="muted">${s.multi ? 'Any number of players' : 'One player at a time'}</p>`)));
  },

  bots() {
    const evo = id => C.evolutions.find(e => e.id === id);
    return grid(C.bots.map(b => card(b.name, b.icon || C.stations.find(s => s.id === b.station)?.id || 'automate', b.css,
      `<p>${esc(b.desc)}.</p>${facts([['Works', b.station === 'pantry' ? 'Outside, for the pantry' : esc(cap(b.station))],
        ['Costs', b.glowPerSec ? `${n(b.glowPerSec, 2)} Glow a second while on` : `${B.foragor.tripGlow} Glow a trip`],
        ['Upgrade', evo(b.evo) ? `${esc(evo(b.evo).name)} (Crew, tier ${evo(b.evo).tier})` : 'none']])}`, '', 'golem:' + b.id)));
  },

  patrons() {
    const plain = card('Plain spirit', 'spirit', '#ff8a3d', `<p>The everyday ink spirit. It wants one drink, waits ${B.spirits.patience} s in line, and turns feral if nobody serves it.</p>${facts([['Tier', 'Common'], ['Likes', 'Any drink'], ...linkFacts(C.plainPatron)])}`, '', 'spirit');
    return grid([plain, ...C.patrons.map(p => {
      const tastes = Object.entries(p.tastes).sort((a, b) => b[1] - a[1]);
      const fav = tastes[0][0];
      return card(esc(p.name), 'spirit', DRINK[fav]?.css, `<p class="tier ${p.tier}">${TIER[p.tier]}${p.augment ? ' · wears a ' + esc(p.augment) : ''}</p><p>${esc(p.blurb)}</p>
        ${facts([['Favourite', chip(fav)], ['Refuses', tastes.filter(t => !t[1]).map(t => chip(t[0])).join(' ') || 'nothing'], ['Drinks to fill', p.servings], ['Patience', sec(p.patience)], ['Comes in', p.group[0] === p.group[1] ? 'alone' : `groups of ${p.group[0]} to ${p.group[1]}`], ...linkFacts(p)])}
        <ul>${p.tactics.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, 'wide', 'patron:' + p.id);
    })]);
  },

  // the patron links as one table: each kind's home garnish (and the tell it gives), best seat and favour, as
  // pictures (content/patrons.js, content/favours.js)
  patronLinks() {
    const kinds = [C.plainPatron, ...C.patrons.filter(p => p.seat)];
    return table(['Kind', 'Home garnish', 'Best seat', 'Favour when delighted'], kinds.map(p => [esc(p.name) + (p.fussy > 1 ? ` <small class="muted">fussy: tips ×${n(p.fussy)}</small>` : ''), homeChip(p), seatChip(p.seat), favourChip(p.favour)]), 'links');
  },

  // the favours (content/favours.js): what each does and the seat it helps
  favours() {
    const F = B.favours, kinds = [C.plainPatron, ...C.patrons.filter(p => p.seat)];
    const words = { stay: L => `stays on its stool ${L.times === 2 ? "twice" : n(L.times) + " times"} as long, trickling Glow`, fog: L => `lights the fog ${L.r} round the cafe on the Map`, fetch: L => `fetches a ripe plant of its home garnish (within ${L.r}) to the pantry`,
      sweep: L => `clears the nearest set boobytrap within ${L.r} of the cafe, bounty and all`, guard: L => `keeps watch for ${Math.round(L.time / 60)} minutes: the next feral within ${L.r} of the cafe is rolled at, stunned for ${sec(L.stun)} and calmed`,
      pods: () => 'lifts the fog round the next swarm nest on the Map, pods and all', dust: L => `drops ${L.n} Starmoth dust in the pantry (${L.pebbles} pebbles if it's full)` };
    return table(['Favour', 'Who does it', 'What it does', 'Helps'], Object.entries(F.list).map(([id, L]) => [favourChip(id), kinds.filter(p => p.favour === id).map(p => esc(p.name)).join(', '), esc(words[id]?.(L) || ''), seatChip(L.seat)]));
  },

  ingredients() {
    const night = B.forage.night;
    return grid(C.ingredients.map(g => {
      const ripe = g.habitat === 'gift' ? 'when gifted' : g.moonlit ? 'while a moonbeam rests on it' : g.ripe[0] === 0 && g.ripe[1] === 1 ? 'all night' : `${pct(g.ripe[0])} to ${pct(g.ripe[1])} of the night`;
      return card(esc(g.name) + (g.rare ? ' <small>rare</small>' : ''), g.id, g.css, facts([
        ['Grows', HABITAT[g.habitat]], ['Ripe', ripe], g.regrow ? ['Grows back', sec(g.regrow)] : null, g.count ? ['On the route', g.count] : null,
        ['Brews into', g.drink ? chip(g.drink, `one extra ${DRINK[g.drink].name}`) : '<span class="muted">an add-in (recipes later)</span>'],
        ['Trait', esc(g.trait)],
      ]), '', 'plant:' + g.id);
    })) + `<p class="muted small">A night lasts ${Math.round(night / 60)} minutes of play (${night} s) from dusk to the small hours.</p>`;
  },

  evolutions() {
    return `<div class="tree">${C.branches.map(br => `<section class="branch" style="--c:${BRANCH_CSS[br]}"><h4>${ic(br)}${cap(br)}</h4><ol>${C.evolutions.filter(e => e.branch === br).sort((a, b) => a.tier - b.tier).map(e =>
      `<li class="${e.soon ? 'soon' : ''}"><span class="tier-n">${e.tier}</span><span><b>${esc(e.name)}</b><small>${esc(e.desc)}${e.soon ? ' · coming later' : ''}</small></span></li>`).join('')}</ol></section>`).join('')}</div>`;
  },

  metamorph() {
    const M = B.metamorph, to = Object.entries(M.stages).map(([a, b]) => `${esc(C.stages[a].name)} to ${esc(C.stages[b].name)}`).join(', ');
    return facts([['Change', to], ['Needs', `${M.evolutions} evolutions`], ['Where', 'resting in a hollow'], ['In the cocoon', sec(M.time) + ', once the rest has settled']]);
  },

  'molt-costs'() {
    const G = B.growth;
    return table(['Evolution', 'Growth needed'], G.costs.map((c, k) => [`${k + 1}${['st', 'nd', 'rd'][k] || 'th'}`, c]).concat([['after that', `x ${G.costUp} each`]])) +
      table(['Growth from', 'Amount'], [['A patron leaves content', `+${G.content}`], ['A brew that used an ingredient', `+${G.ingredient}`], ['A cleared swarm wave', `+${G.wave}`], ['First time standing on a Beast-only top', `+${G.find}`]]);
  },

  // spirit levels (content/levels.js): the XP table, the level costs, and the stats
  levels() {
    const L = B.levels, X = L.xp, need = k => L.need.first + L.need.step * (k - 1);
    let tot = 0; const at = [2, 3, 5, 8, 10].map(lv => { tot = 0; for (let k = 1; k < lv; k++) tot += need(k); return [`Level ${lv}`, `${tot} XP`]; });
    return table(['Team XP from', 'Amount'], [['A patron served full', `+${X.served}`], ['A feral calmed', `+${X.calmed}`], ['A brew finished', `+${X.brewed}`], ['A plant picked', `+${X.harvested}`],
      ['A shrub, hive or cracked stone paying out', `+${X.cache}`], ['A sky treasure caught', `+${X.sky}`], ['First time on a Beast-only top', `+${X.found}`], ['A swarm wave cleared', `+${X.waveCleared}`], ['A frenzy pack calmed', `+${X.frenzyCalmed}`], ['A boss won over', `+${X.bossWon}`]]) +
      table(['Reaching', 'Team XP in all'], at.concat([['Highest', `Level ${L.maxLevel}`]])) +
      table(['Stat', 'Each point', 'Most points'], L.stats.map(s => [`${ic(s.icon, s.c)} <b>${esc(s.name)}</b>`, esc(s.desc), s.max]));
  },

  stages() {
    const beetle = { steer: B.beetle.steerSpeed, glowMax: B.glow.max, rack: B.rack.max, pantry: B.forage.pantry, locked: [] };
    const rows = Object.entries(C.stages).map(([id, s]) => { const v = { ...beetle, ...s }; return [`<b>${esc(s.name)}</b>${s.start ? ' <small>(new families)</small>' : ''}`, n(v.steer), v.glowMax, v.rack, v.pantry, (v.locked || []).length ? v.locked.map(cap).join(', ') : 'none', s.tier]; });
    return table(['Stage', 'Walk speed', 'Glow sac', 'Rack', 'Pantry', 'Locked stations', 'Evolution tiers'], rows);
  },

  glow() {
    const T = B.tips, W = B.launch.white;
    return `<div class="two">` +
      table([`${ic('grow')} Glow in`, ''], [['A bottle brewed to order at the Bar', `+${B.bar.tip.base}, +${B.bar.tip.star} more for each star`], ['A rack drink handed over, quick', `+${T.quick}`], ['A rack drink handed over', `+${T.served}`], ['A rack drink to one sipping on the shell', `+${T.impatient}`], ['A launched drink lands', `+${T.launch}`], ['A launched drink calms a feral', `+${T.launchFeral}`], ['White brew hit', `+${W.tip} when it satisfies`],
        ['Shrub, hive, cracked stone (Waiter)', `+${B.caches.shrub.glow}, +${B.caches.hive.glow}, +${B.caches.crack.glow}`], ['Bramble heart', `+${B.bramble.heart.glow}`], ['Clearing a boobytrap', `+${B.traps.bounty}`], ['Shooting down a floating mine (Waiter)', `+${B.mines.bounty}`], ['Sky treasure puff (UFO)', `+${B.sky.kinds.puff.glow}`], ['A buried stash at the end of a trail', `+${Object.values(B.tracks.kinds).map(k => k.glow).join(', +')} (short, winding, long)`], ['A glowcap', `${B.towers.kinds.glowcap.glow[0]} every ${sec(B.towers.kinds.glowcap.every[0])} while the cafe stands near`], ['Cleared swarm wave', `+${B.waves.bounty + B.waves.perWave}, +${B.waves.bounty + 2 * B.waves.perWave}... plus savings`], ['Resting', `${B.rest.regen}/s to ${pct(B.rest.cap)}; in a hollow ${B.rest.hollowRegen}/s to full`]]) +
      table([`${ic('feral')} Glow out`, ''], [['Walking', `about ${B.beetle.glowPerSec} a second at full speed, more on sand and water`], ['Each bot switched on', `${C.bots[0].glowPerSec} a second`], ['A brew', `${B.brew.cost}`], ['A white brew shot', `${W.glow}`], ['A spirit sipping on the shell', `${B.spirits.impatientSipPerSec} a second (half while open)`],
        ['A feral hit', `${B.spirits.feralHit} (${B.spirits.feralHitOpen} while the cafe is open)`], ['Building a tower', `${Object.values(B.towers.kinds).map(k => k.cost).sort((a, b) => a - b).join(', ')}`], ['A pour into a tower', `${B.towers.pour.glow}`], ['Caught by a shadow spirit', `${B.bramble.sapGlow}`]]) + `</div>` +
      facts([['Start', B.glow.start], ['Full sac (grown beetle)', B.glow.max], ['Low warning', `below ${B.glow.low}`], ['Run lost', 'at 0']]);
  },

  towers() {
    const T = B.towers, S = T.kinds.sprinkler, N = T.kinds.snare, L = T.kinds.lure, G = T.kinds.glowcap;
    return grid([
      card('Sprinkler', 'sprinkler', '#f2efe6', `<p>A little stone golem with a spout. It mists white brew at the nearest spirits that want something: each mist is a white-brew hit.</p>` +
        table(['Level', 'Range', 'Mist every', 'Spirits at once', 'Tank', 'Health'], [0, 1, 2].map(k => [k + 1, S.range[k], sec(S.every[k]), S.targets[k], S.tank[k], S.hp[k]])) + facts([['Build', `${S.cost} Glow`]]), 'wide', 'tower:sprinkler'),
      card('Snare', 'snare', '#9ff5e6', `<p>A spittlebug's foam patch. Spirits wading through it slow right down.</p>` +
        table(['Level', 'Radius', 'Speed inside', 'Health'], [0, 1, 2].map(k => [k + 1, N.radius[k], pct(N.slow[k]), N.hp[k]])) + facts([['Build', `${N.cost} Glow`]]), 'wide', 'tower:snare'),
      card('Lure', 'lure', '#b6f08c', `<p>A glowworm lantern on a bent stalk: the decoy. Feral spirits inside its pull go for it first, even when the cafe or another tower is nearer, and every bite on it calms them a little. It harms no one.</p>` +
        table(['Level', 'Pull', 'Health'], [0, 1, 2].map(k => [k + 1, L.pull[k], L.hp[k]])) + facts([['Build', `${L.cost} Glow`]]), 'wide', 'tower:lure'),
      card('Glowcap', 'glowcap', '#ffcf6b', `<p>A clump of mushrooms that ripens Glow into the cafe's sac while the cafe stands within ${G.light} of it: an investment that pays back over time. Soft, so keep ferals off it.</p>` +
        table(['Level', 'Glow', 'Every', 'Per minute', 'Health'], [0, 1, 2].map(k => [k + 1, G.glow[k], sec(G.every[k]), Math.round(G.glow[k] * 60 / G.every[k] * 10) / 10, G.hp[k]])) + facts([['Build', `${G.cost} Glow`], ['Pays back its build', `in about ${Math.round(G.cost / (G.glow[0] / G.every[0]) / 60 * 10) / 10} minutes at level 1`]]), 'wide', 'tower:glowcap'),
    ]) + facts([['Pour', `${T.pour.glow} Glow: repairs ${T.pour.repair}, else refills, else counts toward the next level`], ['Pours to level up', `${T.ups[0]} to level 2, ${T.ups[1]} more to level 3`], ['Salvage', `gives back ${pct(T.salvage)} of what went in`], ['At most', `${T.max} towers down at once`], ['Packing up', `towers ${T.packDist} behind the cafe fold into the kit and drop again for free`]]);
  },

  sky() {
    const K = B.sky, n = Object.values(K.kinds).reduce((a, k) => a + k.weight, 0), share = id => `about ${Math.round(K.count * K.kinds[id].weight / n)} of ${K.count}`;
    return grid([
      card('Glow puff', 'glow', '#ffcf6b', `<p>A dandelion puff carrying a bead of Glow.</p>` + facts([['Gives', `+${K.kinds.puff.glow} Glow`], ['How many', share('puff')]])),
      card('Pebble seed', 'pebble', '#d9c9a8', `<p>A winged maple seed carrying a pebble for the family save.</p>` + facts([['Gives', `${K.kinds.pebble.pebbles} pebbles`], ['How many', share('pebble')]])),
      card('Tower seed', 'treasure', '#9ff5e6', `<p>A tower seed in a bubble, tinted for the tower it grows into: a free level 1 tower in the kit.</p>` + facts([['Gives', 'a sprinkler, snare, lure or glowcap, free'], ['How many', share('seed')]])),
    ]) + facts([['Height', `${K.height[0]} to ${K.height[1]} above the ground`], ['Catch', `glide within ${K.pick} of one`], ['Each run', 'they are all back']]);
  },

  // floating mines and the Overseer's sleepy brew (content/mines.js, content/sleepy.js)
  mines() {
    const M = B.mines, Z = B.sleepy;
    return grid([
      card('Floating mine', 'mine', '#ff5a4a', `<p>A thistle mine drifting up where the UFO flies. It creeps toward a nearby UFO, slower than the UFO glides.</p>` + facts([['Bursts on the UFO', `−${M.glow} Glow, sent reeling for ${sec(M.daze)}`], ['Shot down by the Waiter', `+${M.bounty} Glow`], ['On the route', `${M.count}, ${M.guard} of them guarding sky treasures`]])),
      card('Sleepy brew', 'sleepy', '#eaf6ff', `<p>Soothing white brew the UFO drops. Every patron in the splash dozes off where it stands.</p>` + facts([['Splash', `${Z.radius} across the ground from where it lands`], ['Dozes', `${sec(Z.sleep)} (Old Hollow ${sec(Z.sleep * Z.sleepK.hollow)}, striders ${sec(Z.sleep * Z.sleepK.strider)})`], ['Bottles', `carries ${Z.carry}, brews one every ${sec(Z.refill)}`], ['After waking', `can't doze again for ${sec(Z.resist)}`]])),
    ]) + facts([['A mine creeps', `toward a UFO within ${M.sense}, at ${M.creep} a second, up to ${M.roam} from its spot`], ['Spotted from', `${M.spot} away on foot, ${M.spotAir} from the UFO or the Kite`]]);
  },

  waves() {
    const W = B.waves, rows = [];
    for (let k = 1; k <= W.count; k++) rows.push([k, n(W.b0 * W.growth ** (k - 1)), `+${W.bounty + W.perWave * k}`]);
    return table(['Wave', 'Spirit budget', 'Bounty'], rows) + facts([['First wave', `after ${W.first} s`], ['Then', `every ${W.every[0]} to ${W.every[1]} s`], ['Warning', `${W.warn} s, with the side it comes from`], ['Clear it within', `${W.maxTime} s, or it passes with no bounty`], ['Savings bonus', `${pct(W.interest)} of the Glow you hold, up to ${W.interestMax}`]]) +
      table(['Kind', 'Budget cost'], Object.entries(W.cost).map(([k, v]) => [k === 'spirit' ? 'Plain spirit' : esc(C.patrons.find(p => p.id === k)?.name || k), v]));
  },

  // the trinket quests' travellers in route order (content/quests.js), and every trinket
  quests() {
    const Q = B.quests, T = Q.trinkets, PN = Object.fromEntries(C.patrons.map(p => [p.id, p.name])), tn = t => t ? esc(T[t]?.name || t) : '';
    const what = q => q.type === 'find' ? `Find their lost ${tn(q.trinket).toLowerCase()}` : q.type === 'trade' ? `Bring a ${tn(q.wants).toLowerCase()}` : 'Buys any trinket nobody else still wants';
    const pays = q => [q.type === 'buy' ? 'its worth in pebbles' : '', q.glow ? `+${q.glow}${q.type === 'buy' ? ' each' : ''}` : '', q.pebbles ? `${q.pebbles} pebble${q.pebbles > 1 ? 's' : ''}` : '', q.gives ? `a ${tn(q.gives).toLowerCase()}` : ''].filter(Boolean).join(', ');
    return table(['Traveller', 'Along the way', 'Wants', 'Gives'], Q.folk.map(d => [`${ic('talk')} ${esc(d.name)}<br><small>${esc(PN[d.kind] || d.kind)}</small>`, `${pct(d.at)} of the way`, what(d.quest), pays(d.quest)])) +
      table(['Trinket', 'Curio pays'], Object.values(T).map(t => [esc(t.name), `${t.worth} pebble${t.worth > 1 ? 's' : ''}`])) +
      facts([['They talk', `when the Waiter comes within ${Q.talk} m`], ['Again', `after you walk ${Q.leave} m off and come back`], ['Shy of the Beast', `within ${Q.shy} m`], ['Trinkets glint', `within ${Q.see} m of the Beast or the Waiter; ${Q.seek} m once their owner has asked for them`], ['Pick one up', 'stand on it'], ['The family bag', `${Q.bag} trinkets, and one a traveller is waiting for always fits`], ['Each traveller helped', `+${Q.xp} team XP`], ['Loose trinkets', `${Q.loose.length} more along the route`]]);
  },

  // swarm nests (sim/waves.js nestsOf): how many, and the rules for when the next one hatches
  nests() {
    const N = B.waves.nests;
    return facts([['Nests on the route', `${N.count} at most, about ${N.gap[0]} to ${N.gap[1]} apart, off to the side of the path`],
      ['The next wave', `hatches from the nearest nest not yet behind the cafe (one more than ${N.behind} behind is passed by)`],
      ['Waiting for you', `a wave that is due waits in its nest while the cafe is more than ${N.reach} away, for up to ${sec(N.hold)}`],
      ['Waking it early', `bring the cafe within ${N.poke} of its edge: the warning starts at once (avatars never wake a nest)`],
      ['Inside', 'nobody, until it hatches: the pods are a picture of the wave, not spirits']]);
  },

  // frenzies (sim/frenzy.js)
  frenzy() {
    const F = B.frenzy, kinds = Object.keys(F.kinds).map(k => k === 'spirit' ? 'plain spirits' : esc(C.patrons.find(p => p.id === k)?.name || k)).join(', ');
    return facts([['First one', `${F.first[0]} to ${F.first[1]} s after the cafe leaves the glade`], ['Then', `every ${F.every[0]} to ${F.every[1]} s`],
      ['Pack', `${F.size[0]} to ${F.size[1]} ferals, one more for about every ${Math.round(1 / F.grow)} waves so far`], ['Who', kinds],
      ['Where', `${F.dist[0]} to ${F.dist[1]} from the cafe, any side`], ['Speed', `${F.speed} times a feral's, until they reach the cafe`],
      ['Calm them all', `+${F.bounty} Glow`], ['Never', 'in the glade, near town, during a boss, or while a swarm wave is warned or on']]);
  },

  tracks() {
    const K = B.tracks, n = Object.values(K.kinds).reduce((a, k) => a + k.weight, 0), NAME = { short: 'Short', winding: 'Winding', long: 'Long' };
    return table(['Trail', 'Length', 'Glow', 'Ingredients', 'One of them rare', 'On the route'], Object.entries(K.kinds).map(([id, k]) => [
      `${ic('treasure', '#ffd98a')} ${NAME[id] || cap(id)}`, `${k.len[0]} to ${k.len[1]}`, `+${k.glow}`, k.items, k.rare ? `${pct(k.rare)} of the time` : 'no', `about ${Math.round(K.count * k.weight / n)} of ${K.count}`])) +
      facts([['Prints show', `within ${K.see} of the Beast or the Waiter, clearest within ${K.fade}`], ['Prints you passed', `fade over ${K.linger} s`], ['Dig', `stand on the mound: the Beast takes ${sec(K.dig.beast)}, the Waiter ${sec(K.dig.waiter)}`], ['Walk off half way', 'the earth falls back in'], ['Buried again', `${Math.round(K.renew / 60)} minutes after it is dug`]]);
  },

  caches() {
    const K = B.caches;
    return table(['Cache', 'How to open it', 'Glow', 'Waiter brew', 'Comes back', 'On the route'], [
      [`${ic('glow', '#8be36b')} Glowing shrub`, `Mace whack or bomb, pays out ${pct(K.shrub.chance)} of the time`, `+${K.shrub.glow}`, `+${K.shrub.brew}`, `${K.shrub.regrow} s`, K.shrub.count],
      [`${ic('glow', '#ffcf6b')} Nectar hive`, 'Arrow, bomb, or a mace swing on a jump', `+${K.hive.glow}`, `+${K.hive.brew}`, `${K.hive.regrow} s`, K.hive.count],
      [`${ic('glow', '#c49bff')} Cracked stone`, 'Only a white brew bomb', `+${K.crack.glow}`, `+${K.crack.brew}`, 'once a run', K.crack.count],
    ]);
  },

  // boobytraps (content/traps.js): who each catches, who clears it and how
  traps() {
    const T = B.traps, K = T.kinds, AV = { beast: 'Beast', waiter: 'Waiter', overseer: 'UFO' };
    const how = { tangleroot: 'a mace whack, an arrow or a bomb', tripsilk: `hover over it for ${sec(K.tripsilk.wind)}`, burrshot: 'a tail swing' };
    const NAME = { tangleroot: ['Tangleroot', '#ffa64d'], tripsilk: ['Tripsilk', '#a8ecff'], burrshot: ['Burrshot', '#ff7ab8'] };
    return table(['Trap', 'Catches', 'Cleared by', 'Holds you', 'Costs', 'On the route'], Object.entries(K).map(([id, k]) => [
      `${ic('trap', NAME[id][1])} ${NAME[id][0]}`, `${ic(k.catches)} ${AV[k.catches]}`, `${ic(k.clearedBy)} ${AV[k.clearedBy]}: ${how[id]}`, sec(k.hold), `${k.glow} Glow`, k.count])) +
      facts([['Spotted from', `${T.spot} away on foot, ${T.spotAir} from the UFO or the Kite`], ['Clearing one', `+${T.bounty} Glow, gone for the run`], ['Sprung', `sets itself again after ${sec(T.rearm)}`]]);
  },

  // the bosses (content/bosses.js): where each turns up, what it wants, what it pays
  bosses() {
    const BO = B.bosses, ING = Object.fromEntries(C.ingredients.map(g => [g.id, g])), RT = C.route;
    const want = kind => { const w = kind === 'thornback' ? BO.thornback.head : kind === 'matriarch' ? { want: BO.matriarch.want, topping: BO.matriarch.topping } : { want: 'moss', topping: BO.hollow.topping };
      return `${chip(w.want)} + <span class="chip" style="--c:${ING[w.topping].css}">${esc(ING[w.topping].name)}</span>`; };
    const what = { thornback: `a ${chip('ember', 'drink')} for each of its ${BO.thornback.segs} segments, then the head:`, hollow: `five drinks, mostly`, matriarch: `${BO.matriarch.servings} of:` };
    const rows = BO.list.map(e => {
      const P = C.patrons.find(p => p.id === e.kind), at = e.kind === 'hollow' ? P.sim.boss.at : e.at, R = BO.reward[e.kind];
      return [`<b>${esc(P.name)}</b>`, `${pct(at)} of the way (about ${Math.round(RT.start.z + at * (RT.town.z - RT.start.z))})`, `${what[e.kind]} ${want(e.kind)}`,
        `+${R.glow} Glow, ${R.pebbles} pebbles, ${R.growth} Growth, ${R.gift[1]} ${esc(ING[R.gift[0]].name)}`];
    });
    const T = BO.thornback, M = BO.matriarch;
    return table(['Boss', 'Turns up', 'Wants', 'Pays'], rows) + facts([
      ['Rumour', `about ${BO.rumour} before its spot`],
      ['Thornback', `coils within ${T.coil.at}; squeezes ${n(T.squeeze, 2)} Glow a second per hungry segment; splits after ${sec(T.patience)} coiled; a mace trim stuns it ${sec(T.trim.stun)}; ${T.whiteHits} white hits fill a segment; ${T.sprigs.n} Thornrose sprigs sprout where it coils`],
      ['Lantern Matriarch', `drinks ${M.siphon[0]} Glow a second while the cafe is open, ${M.siphon[1]} while shut, ${M.siphon[2]} while resting; dives every ${sec(M.dive.every)}; ${M.riders} riders, each drops ${M.riderDust} Starmoth dust when served full; settles after ${sec(M.patience)} and drinks ${M.settle.siphon} a second until ${M.settle.shoo} white hits shoo her`],
    ]);
  },

  brambles() {
    const R = B.bramble;
    return facts([['Shadows per thicket', C.route.brambles.map(b => b.shadows).join(', ')], ['Sight', `a cone ${R.sight.range} long in front; hedges block it`], ['Feel', `anything within ${R.feel}`], ['Hearing', `you moving faster than ${pct(R.hear.fast)} of your top speed, within ${R.hear.range}, even through hedges`],
      ['Speeds', `patrol ${R.patrolSpeed}, search ${R.searchSpeed}, chase ${R.chaseSpeed}`], ['A catch', `saps ${R.sapGlow} Glow, spills your pack, sends you back inside`], ['White brew', `dazzles a shadow for ${sec(R.stun)}`], ['Bramble heart', `+${R.heart.glow} Glow, back after ${R.heart.regrow} s`]]);
  },

  // the Beast's tail swing, camouflage and fly-by reach (sim/beast.js, content/avatars.js, content/forage.js)
  'beast-tail'() {
    const T = C.avatars.beast.tail;
    return facts([['Rooted', `it stops in about ${sec(3 / T.root)} and can't run or jump while you hold Tail`], ['The ball', `grows in ${sec(T.grow)}, swings ${n(T.reach)} out from the hips`],
      ['A hit', `the ball moving faster than ${n(T.hitSpeed)} a second; faster than ${n(T.hardSpeed)} counts twice`], ['Same spirit again', `after ${sec(T.again)}`]]);
  },
  'beast-camo'() {
    const K = C.avatars.beast.camo;
    return facts([['Lasts', sec(K.time)], ['Recharge', `${sec(K.recharge)} after it wears off`], ['Hidden from', 'every spirit: unseen, unheard, uncaught']]);
  },
  'beast-reach'() {
    const F = B.forage, r = F.runReach?.beast || 0;
    return facts([['Reach standing', n(F.pickReach)], ['Reach at a full gallop', n(F.pickReach + r)],
      ['Harvest on the run', `the button shows ${sec(F.ahead)} early, and a tap waits up to ${sec(F.snatch)} for the plant to come into reach`]]);
  },
  'beast-move'() {
    const A = C.avatars.beast, top = A.maxSpeed * A.speedScale;
    return facts([['Top speed', `${n(top)} a second at a full gallop`], ['Turning at a gallop', `curves round on a circle about ${n(2 * top / A.turnFast, 0)} across`],
      ['Jump', `${n(A.jumpHeight)} high from a stand, ${n(A.jumpHeightRun)} from a full gallop`],
      ['In the air', 'it hangs a moment at the top while you hold Jump, then falls faster than it rose; let go early for a short hop'],
      ['Air steering', `${Math.round(A.airControl * 100)}% of its grip on the ground: nudge a landing, or let go of the stick to stop short`],
      ['Double jump', `with Spring paws from town: once more in the air, ${n(A.airJumpHeight)} up from where it is`]]);
  },
  'beast-orb'() {
    const O = C.avatars.beast.orb;
    return facts([['Rolls', `${n(O.dist)} in a straight line, about ${sec(O.dist / O.speed + O.dist * O.ease / O.speed)}, faster than a gallop`], ['Hits', `${O.hits} white brew hits on every spirit in its path, each spirit once`],
      ['Way', 'the way the Beast faces, not where the camera looks'], ['Stops', 'at the end of its roll, or on a rock, a high place wall, a hedge or the end of the leash; press Jump to pop out early'], ['Reload', `${sec(O.reload)} (sooner with Spark)`]]);
  },
  // the potion pounce (sim/pounce.js)
  'beast-pounce'() {
    const P = C.avatars.beast.pounce;
    return facts([['When', 'any time it is on its feet, camouflaged or not'], ['Distance', `${n(P.minDist)} for a tap, up to ${n(P.maxDist)} when held for ${sec(P.charge)}, or slide your thumb on the button to aim it`],
      ['Splash', `${P.hits} white brew hits on every spirit within ${n(P.splash)} of where it lands; it breaks cracked stones like a bomb`], ['Lands', 'exactly on the ring as it was when you let go'], ['Camouflaged', 'the burst gives it away: the camouflage ends and starts to recharge']]);
  },

  // the Waiter's vine climbing and swimming (sim/climb.js, sim/swim.js; content/climb.js, content/swim.js)
  'waiter-climb'() {
    const K = B.climb;
    return facts([['Where', 'a patch of vines down one side of every Beast-only stump and crag, facing the step below it on a climb'],
      ['Climbing', `${n(K.speed)} a second up or down, ${n(K.shimmy)} a second sideways along the patch`],
      ['Kick off', `Jump springs ${n(K.kickUp)} up and away from the wall, with the double jump still to come`]]);
  },
  'waiter-swim'() {
    const W = B.swim, top = C.avatars.waiter.maxSpeed * (C.avatars.waiter.speedScale ?? 1), sw = B.levels.stats.find(s => s.id === 'swim');
    return table(['In the creek', 'Speed', 'Compared with running'], [['Wading in the shallows', n(top * W.wadeSpeed), pct(W.wadeSpeed)], ['Dog paddle (deep water)', n(top * W.paddle), pct(W.paddle)],
      ...Array.from({ length: sw?.max || 0 }, (_, k) => [`Front crawl, ${ic('swim', sw.c)} Swim ${k + 1}`, n(top * (W.crawl + W.perRank * k)), pct(W.crawl + W.perRank * k)])]);
  },

  glade() {
    const G = C.route.glade, K = B.glade;
    return facts([['Where', `round the spot where the cafe wakes up, ${n(G.r * 2, 0)} across, with its gate on the side towards town`],
      ['Spirits', `none come in; a feral that gets in calms down, and nothing notices a cafe standing in the glade`],
      ['The night', 'groups, rush hour, swarm waves and frenzies wait while the cafe is in the glade; waves and frenzies only start counting once it walks out'],
      ['The glow spring', `after the cafe stands still for ${sec(K.settle)}, ${n(K.regen)} Glow a second, up to the ${B.glow.start} a run starts with`]]);
  },

  lobby() {   // the practice lobby (sim/lobby.js, content/lobby.js)
    const L = B.lobby, P = L.patrons;
    return facts([['Where', 'potioncooks.com, in the Lantern Glade in full daylight'],
      ['Patrons', `a friendly trickle, at most ${P.max} at a time, one every ${n(P.every[0], 0)} to ${n(P.every[1], 0)} s; they never turn feral and wait for ever`],
      ['Glow', 'always full: nothing costs anything'],
      ['Plants, shrubs, hives and sky puffs', `round the glade, all ripe, back ${sec(L.renew)} after you take them`],
      ['The cafe', `walks at most ${n(L.leash)} from where it woke; avatars roam ${n(L.roam, 0)} from the glade's middle`],
      ['Start pad', `everyone on it for ${sec(L.count)} starts the real run`],
      ['Practice switches', 'any bot, any upgrade and the life stage; none of it is saved']]);
  },

  route() {
    const R = C.route, stops = [];
    stops.push([R.start.z, 'play', R.glade ? 'The Lantern Glade' : 'Start clearing', R.glade ? 'The cafe wakes up here at dusk, safe inside a ring of lantern mushrooms.' : 'The cafe wakes up here at dusk.']);
    for (const h of B.rest.hollows) stops.push([h.z, 'rest', 'Hollow', 'A sheltered dip under roots: rest here to refill Glow all the way, unseen.']);
    R.brambles.forEach(b => stops.push([b.z, 'feral', 'Bramble maze', `At the edge of the route. ${b.shadows} shadow spirits sleep inside.`]));
    stops.push([R.creek.z, 'dewdrop', 'The creek and the log bridge', 'Water slows the beetle. A fallen log bridges it.']);
    // high places: perches close together are one climb; a top at least forage.high over its ground is Beast-only
    const groups = [];
    for (const p of [...(R.perches || [])].sort((a, b) => a.z - b.z)) { const g = groups.at(-1); if (g && p.z - g.at(-1).z < 6) g.push(p); else groups.push([p]); }
    for (const g of groups) {
      const beast = g.some(p => p.h >= B.forage.high), kind = g.at(-1).kind === 'crag' ? 'crag' : 'stump';
      stops.push([g[0].z, 'legs', g.length > 1 ? `A climb of ${g.length} steps` : `A tall ${kind}`, beast ? 'A Beast-only top with Thornrose growing on it.' : 'Low steps anyone can hop onto.']);
    }
    stops.push([R.sand.z, 'emberberry', 'The sand flats', 'Sand slows the beetle. Emberberries grow on the edges.']);
    const fw = (R.ferns || []).filter(f => f.z > R.town.z - 110).sort((a, b) => a.z - b.z);   // the Fernwood: the fern beds before the town
    if (fw.length) stops.push([fw[0].z - fw[0].r, 'fiddlehead', 'The Fernwood', `${fw.length} beds of tall ferns where Fiddleheads grow, a thicket and a mossy climb, before the town.`]);
    stops.push([R.town.z, 'mushroom', R.town.name, 'The town at the end of the route. Reach it to win the run.']);
    stops.sort((a, b) => a[0] - b[0]);
    return `<ol class="route">${stops.map(([z, i, name, txt]) => `<li><span class="z">${Math.round(z)}</span>${ic(i)}<span><b>${esc(name)}</b><small>${esc(txt)}</small></span></li>`).join('')}</ol>
      <p class="muted small">Numbers are distance along the route (the beetle is about 3 long). The route is ${R.length} long and ${R.halfWidth * 2} wide.</p>`;
  },

  avatars() {
    const A = C.avatars;
    return table(['', 'Beast', 'Waiter', 'UFO'], [
      ['Moves', 'Heavy momentum, five gaits', 'Nimble, double jump, roll', 'Floats above it all; morphs into a glider that flies anywhere, up and down'],
      ['Jump', `${A.beast.jumpHeight} standing, ${A.beast.jumpHeightRun} running, scrambles up walls`, `${A.waiter.jumpHeight}, plus a double jump`, 'no need'],
      ['Scouts the map', `yes, ${B.map.beastSight} around it`, 'no', 'no'],
      ['Forages', B.forage.avatars.includes('beast') ? 'yes, cargo pack' : 'no', B.forage.avatars.includes('waiter') ? 'yes, a sling' : 'no', 'no'],
      ['Helps spirits', 'white brew tail ball', 'white brew mace, bow and bombs', 'builds towers'],
      ['Can be caught', 'by shadow spirits (not while camouflaged)', 'by shadow spirits', 'never'],
      ['Leash (how far from the cafe)', `${B.avatar.leash}`, `${B.avatar.leash}`, `${A.overseer.leash} (the glider ${A.overseer.glide.leash})`],
    ]);
  },

  // serving rack drinks (sim/sim.js, sim/orders.js, sim/linger.js): what each pays, and the extras
  serving() {
    const T = B.tips, O = B.orders, L = B.linger;
    return table(['A rack drink', 'Tip'], [
      ['To a patron still patient', `${T.quick}`], ['To a patron that waited a while', `${T.served}`], ['To one sipping on the shell', `${T.impatient}`],
      ['Launched to a craving patron', `${T.launch}`], ['Handed over (dragged onto it)', `+${O.handed}`], ['A Hopper caught mid-hop', `+${O.catch}`],
    ]) + facts([
      ['The wrong drink handed over', `−${O.wrongPatience} s patience`], ['Guests on the stools', `${L.seats.length}, for ${L.time} s, +${L.glowPerSec} Glow a second each`],
    ]);
  },

  // the Bar (sim/bar.js, content/bar.js): the tip ladder, the moods and their fixes, the garnishes' natures, the streak
  bar() {
    const R = B.bar, T = B.tips, ING = C.ingredients.filter(g => g.trait), garn = g => `<span class="chip" style="--c:${g.css}"><span class="i">${icon(g.id)}</span>${esc(g.name)}</span>`;
    const fixes = m => ING.filter(g => m.traits.includes(g.trait)).map(garn).join(' ');
    const fancy = ING.filter(g => R.fancy.includes(g.trait));
    const TELL = { sleepy: 'Drowsy rings drift up off it', jittery: 'Quick sparks crackle round it', gloomy: 'A little rain cloud hangs over it', peckish: 'Crumbs fall round its feet' };
    const RD = R.round, larva = C.stages?.larva?.cauldron;
    return table(['Stars', 'Tip', ...(RD ? ['Each bottle of a round'] : []), 'How it takes it'], [0, 1, 2, 3].map(k => [k ? '★'.repeat(k) : 'none', `${R.tip.base + k * R.tip.star}`, ...(RD ? [`${RD.tip.base + k * RD.tip.star}`] : []), ['a little sigh', 'a polite nod', 'a happy sway', 'a delighted hop'][k]])
      .concat([['A rack drink, for comparison', `${T.served}–${T.quick}`, ...(RD ? [''] : []), '']])) +
      table(['Tell', 'Mood', 'Fix it with'], R.moods.map(m => [TELL[m.id] || '', cap(m.id), fixes(m)])) +
      table(['Nature', 'Garnishes', 'Suits'], [
        ['Warm', ING.filter(g => g.nature === 'warm').map(garn).join(' '), 'a chilly patron (frost puffs off it)'],
        ['Cool', ING.filter(g => g.nature === 'cool').map(garn).join(' '), 'a toasty patron (heat flecks waver off it)'],
        ['Either', fancy.map(garn).join(' '), 'anyone: so rare every mood loves them'],
      ]) +
      facts([['A bottle to order costs', `${R.cost} Glow`], ['Its patron waits at least', `${R.patience} s, and its patience pauses while it brews`], ['Three stars also give', `${R.delight.growth} Growth and ${R.delight.pebbles} pebble`],
        ['The streak', `+${R.streak.tipPer} more each bottle in a row, up to +${R.streak.max * R.streak.tipPer}; it ends after ${R.streak.window} s without one`], ['The Brewor', `misses ${pct(R.brewor.miss)} of its brewing moves and picks the wrong jar ${pct(R.brewor.wrongJar)} of the time`],
        ...(RD ? [['A round', `at most ${larva ?? RD.bottles} bottles from the larva's cauldron, ${RD.bottles} from the beetle's; each past the first costs ${RD.extra} Glow more`]] : []),
        ...(R.rackPour ? [['A pour in a wave', `${B.brew.yields[R.rackPour.hits]} drinks onto the rack for ${B.brew.cost} Glow, one every ${R.rackPour.every} s`]] : [])]);
  },

  // the regulars (content/serve.js REGULARS cast)
  regulars() {
    const R = B.regulars, ING = Object.fromEntries(C.ingredients.map(g => [g.id, g])), kind = id => C.patrons.find(p => p.id === id)?.name || 'Plain spirit';
    return grid(R.cast.map(c => card(esc(c.name), ING[c.topping]?.id || 'spirit', DRINK[c.usual]?.css, facts([
      ['Kind', esc(kind(c.kind))], ['The usual', chip(c.usual)], ['Favourite garnish', ingChip(c.topping)], ['Favour', favourChip((c.kind === 'spirit' ? C.plainPatron : C.patrons.find(p => p.id === c.kind))?.favour)],
    ]), '', c.kind === 'spirit' ? 'spirit' : 'patron:' + c.kind)));
  },

  // the town's shops: each item, its levels' prices and what each level adds (content/town.js)
  shops(args) {
    const T = townOf(args);
    return grid(T.shops.map(s => card(esc(s.name), s.icon, hex(s.cap), s.items.every(it => it.pet)
      ? `<p>Little pets to take along, just for company (see <a href="pets">Pets</a>).</p>` + table(['Pet', 'Pebbles'], s.items.map(it => [esc(it.name), String(it.levels[0].price)]))
      : s.items.map(it => `<p><b>${esc(it.name)}</b>: ${esc(it.what.toLowerCase())}.${it.needs ? ` Needs the ${esc(s.items.find(o => o.id === it.needs)?.name || it.needs)} first.` : ''}</p>` + table(['Level', 'Pebbles', 'Adds'], it.levels.map((l, i) => [String(i + 1), String(l.price), esc(fxWords(l.fx))]))).join(''))));
  },
  // the pets at Tansy's pet burrow (content/pets.js): how each gets about and its price
  pets() {
    const P = B.pets, GOES = { drift: 'Drifts on the breeze', hover: 'Hovers at your shoulder', hop: 'Hops', glide: 'Glides on a silver line', scurry: 'Scurries, rolls up to hurry', flutter: 'Flutters in loops', orbit: 'Circles your head' };
    const shop = Object.values(B.towns || { hollow: B.town }).flatMap(t => t.shops || []).find(s => s.items.some(i => i.pet));
    return grid(P.list.map(d => card(esc(d.name), 'pet', hex(d.color),
      `<p>${esc(d.what)}.</p>` + facts([['Gets about', esc(GOES[d.move] || 'Walks')], ['Pebbles', String(d.price)], shop && ['Sold at', esc(shop.name)]]), '', 'pet:' + d.id)));
  },
  // the townsfolk: who they are and where to find them
  townsfolk(args) {
    const T = townOf(args), shopOf = id => T.shops.find(s => s.keeper === id);
    return table(['Who', 'What they are', 'Where'], T.npcs.map(n => [esc(n.name), esc(C.patrons.find(p => p.id === n.kind)?.name || 'A forest spirit'), esc(shopOf(n.id) ? `Behind the counter of ${shopOf(n.id).name}` : n.route ? 'Out and about' : 'By the tea house')]));
  },

  // the towns and the roads between them, in order along the way (content/towns.js, content/roads.js)
  roads() {
    const T = B.towns, R = C.roads, ROUTES = Object.fromEntries(R.map(r => [r.id, routeFor(r.id)]));
    const order = [Object.keys(T).find(id => T[id].lobby)]; for (let r; (r = R.find(r => r.from === order.at(-1)));) order.push(r.to);
    const rows = [];
    order.forEach((id, k) => {
      const t = T[id]; rows.push([ic(t.lobby ? 'practice' : 'mushroom'), `<b>${esc(t.name)}</b>`, esc(t.lobby ? 'The first town: the practice lobby, in the glade' : `${t.shops.length} shops, ${t.npcs.length} townsfolk`)]);
      const r = R.find(r => r.from === id), rt = r && ROUTES[r.id];
      if (rt) rows.push([ic('steer'), esc(cap(r.name)), esc(`${Math.round(rt.town.z - rt.start.z)} long${rt.weather?.rain ? ', rain and mist' : ''}${rt.puddles?.length ? `, ${rt.puddles.length} puddles` : ''}${rt.wisps?.count ? `, ${rt.wisps.count} wisps` : ''}`)]);
    });
    return table(['', 'Town or road', 'What is there'], rows);
  },

  keys() {
    return table(['Key', 'Does'], [['[[W]] [[A]] [[S]] [[D]]', 'Move, drive'], ['Arrows, mouse', 'Look'], ['[[E]]', 'Enter a station, harvest'], ['[[Q]]', 'Leave'], ['[[1]] [[2]] [[3]] [[4]] [[5]]', 'Drinks, white brew, bots'], ['[[Space]]', 'Fire, brew, jump'],
      ['[[T]] (hold), [[C]], [[R]]', 'Beast: tail swing (the move keys swing it), camouflage, rolling orb'], ['[[F]] (hold), or [[C]] again', 'Beast: pounce, let go to leap ([[C]] again only while camouflaged)'], ['[[J]] [[K]] [[L]] [[Tab]]', 'Waiter: mace, roll, lock, next target'], ['[[F]] (hold)', 'Waiter: bow'], ['[[B]] (hold), arrows', 'Waiter: bomb, arrows aim it'], ['[[U]]', 'UFO: morph into the glider and back'], ['[[Z]] [[X]] [[R]] [[G]]', 'UFO: sprinkler, snare, lure, glowcap'], ['[[C]] [[V]]', 'UFO: pour, salvage'], ['[[Space]] / [[Shift]]', 'UFO glider: climb, dive'], ['[[M]]', 'Sound on or off'], ['[[P]]', 'Pause or carry on, for everyone']]
      .map(([k, v]) => [k.replace(/\[\[([^\]]+)\]\]/g, '<kbd>$1</kbd>'), v]));
  },

  // the Waiter's buddy ferry (content/ferry.js + its town upgrades): how it starts and what it is with every upgrade
  ferry() {
    const F = B.ferry, items = B.town.shops.flatMap(s => s.items), lv = k => items.find(i => i.id === k)?.levels || [];
    const speed = lv('ferrySpeed').reduce((a, l) => a * (l.fx.ferrySpeed || 1), F.speed), load = lv('ferryLoad').reduce((a, l) => a + (l.fx.ferryLoad || 0), F.load);
    const r = v => (Math.round(v * 10) / 10).toString();
    return table(['', 'With the basket', 'Every upgrade'], [
      ['Carries a trip', String(F.load), String(load)],
      ['Flies (the Waiter runs ' + r(C.avatars.waiter.maxSpeed) + ')', r(F.speed), r(speed)],
      ['Waits for a full load', `${F.wait} s`, `${F.wait} s`]]);
  },

  // the game controller's buttons (src/game/gamepad.js PAD_GUIDE)
  pad() {
    return table(['Button', 'Does'], PAD_GUIDE.map(([k, v]) => [/^(Beast|Waiter|UFO|Cards)$/.test(k) ? `<b>${esc(k)}</b>` : `<kbd>${esc(k)}</kbd>`, esc(v)]));
  },
};

// render one block; unknown names show as a visible marker (and fail the guide's tests)
export function renderBlock(name, args, ctx) {
  const f = BLOCKS[name];
  if (!f) return `<div class="block-missing">Unknown block: ${esc(name)}</div>`;
  return `<div class="data" data-block="${esc(name)}">${f(args, ctx)}</div>`;
}
