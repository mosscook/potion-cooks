// The guided tutorial (Moss, 2026-12-17: "begin the scaffolding for a guided tutorial menu"). Lessons for the practice
// lobby, each a few steps; a step is done when its event happens to you. The menu and its progress live in
// game/tutorial.js (kept on this device). This is the scaffolding: the lessons are first drafts, and `at` names what a
// step is about, for the pointer a later version will draw to it (a station on the deck, a pad or a thing outside).
//
//   LESSONS   [{ id, title, icon (game/icons.js), steps: [{ id, text, icon?, at?, done }] }]
//   done      what finishes the step: an event (src/sim events, plus the page's own: maker, below) whose fields match
//             every field given here. An event that names a player (pid, or by for brewed, launched, served) must name
//             you. any: [match, match]: one of them.
//   page events (game/main.js): maker { open } the spirit maker opened or closed (open false: you picked your look)
//
// Words here are the only instructions on screen, and only while a lesson is open (Moss 2026-12-16: no on-screen
// instructions in the game itself).
export const LESSONS = [
  { id: 'spirit', title: 'Your spirit', icon: 'spirit', steps: [
    { id: 'out', text: 'Go out through the Exit hatch', icon: 'exit', at: 'station:exit', done: { type: 'entered', station: 'exit' } },
    { id: 'mirror', text: 'Stand at the mirror', icon: 'spirit', at: 'pad:wardrobe', done: { type: 'maker', open: true } },
    { id: 'look', text: 'Pick a look, then Done', icon: 'spirit', done: { type: 'maker', open: false } },
  ] },
  { id: 'serve', title: 'Serve a patron', icon: 'counter', steps: [
    { id: 'counter', text: 'Work the Counter', icon: 'counter', at: 'station:counter', done: { type: 'entered', station: 'counter' } },
    { id: 'serve', text: 'Hand a patron the drink it wants', icon: 'served', done: { type: 'served' } },
  ] },
  { id: 'brew', title: 'Brew drinks', icon: 'brew', steps: [
    { id: 'nook', text: 'Work the Brew nook', icon: 'brew', at: 'station:brew', done: { type: 'entered', station: 'brew' } },
    { id: 'start', text: 'Pick a drink to brew', icon: 'ember', done: { type: 'brewStart' } },
    { id: 'done', text: 'Stir in time to fill the rack', icon: 'stir', done: { type: 'brewed' } },
  ] },
  { id: 'forage', title: 'Forage', icon: 'pantry', steps: [
    { id: 'out', text: 'Go out as the Beast or the Waiter', icon: 'beast', at: 'station:exit', done: { type: 'entered', station: 'exit' } },
    { id: 'pick', text: 'Pick a ripe plant round the glade', icon: 'emberberry', at: 'yard:plant', done: { type: 'harvested' } },
    { id: 'home', text: 'Bring it back to the hatch', icon: 'pantry', at: 'hatch', done: { type: 'unloaded' } },
  ] },
  { id: 'energy', title: 'Waiter energy', icon: 'waiter', steps: [
    { id: 'out', text: 'Go out as the Waiter', icon: 'waiter', at: 'station:exit', done: { type: 'entered', station: 'exit' } },
    { id: 'hit', text: 'Whack a glowing shrub or shoot down a hive', icon: 'glow', at: 'yard:cache', done: { type: 'cache', act: 'energy' } },
  ] },
  { id: 'bots', title: 'Bots', icon: 'automate', steps: [
    { id: 'on', text: 'Switch a bot on', icon: 'automate', at: 'station:automate', done: { type: 'bot', on: true } },
  ] },
  { id: 'start', title: 'Start a run', icon: 'start', steps: [
    { id: 'out', text: 'Everyone out through the Exit hatch', icon: 'exit', at: 'station:exit', done: { type: 'entered', station: 'exit' } },
    { id: 'pad', text: 'Everyone onto the start pad', icon: 'start', at: 'pad:start', done: { type: 'lobbyCount' } },
  ] },
];
// does event e finish step s for player `me` (a player id)?
export function stepDone(step, e, me) {
  const m = step.done; if (!m) return false;
  if (m.any) return m.any.some(o => stepDone({ done: o }, e, me));
  const who = e.pid ?? (['brewed', 'launched', 'served'].includes(e.type) ? e.by : undefined);
  if (who !== undefined && who !== me) return false;
  return Object.entries(m).every(([k, v]) => e[k] === v);
}
