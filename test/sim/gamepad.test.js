// The controller bindings (src/game/gamepad.js): plain data, so they are checked here without a browser.
// Every button presses a key the game listens to, in every place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { padBindings, pickToward, BUTTONS, PAD_GUIDE } from '../../src/game/gamepad.js';

const src = ['main.js', 'waiter-out.js', 'overseer-out.js', 'counter-ui.js'].map(f => readFileSync(new URL('../../src/game/' + f, import.meta.url), 'utf8')).join('\n');
const PLACES = [{ phase: 'title' }, { phase: 'end' }, { mode: 'deck' }, { mode: 'deck', atExit: true }, ...['steer', 'counter', 'launch', 'brew', 'map', 'automate'].map(mode => ({ mode })),
  ...['beast', 'waiter', 'overseer'].map(av => ({ mode: 'exit', av }))];

test('gamepad: every binding is a known button and a key the game handles', () => {
  for (const place of PLACES) for (const [btn, code] of Object.entries(padBindings(place))) {
    assert.ok(BUTTONS.includes(btn), `${btn} is a button`);
    if (code[0] === '@') { assert.match(code, /^@(growth|avatar[+-]1)$/); continue; }
    assert.ok(src.includes(`'${code}'`) || src.includes(`${code}: `) || (/^Digit/.test(code) && src.includes('Digit[1-4]')), `${JSON.stringify(place)}: ${btn} -> ${code} is handled`);
  }
});

test('gamepad: the bindings per place', () => {
  assert.equal(padBindings({ phase: 'title' }).A, 'Enter');
  assert.equal(padBindings({ mode: 'deck' }).A, 'KeyE');
  assert.equal(padBindings({ mode: 'launch' }).RT, 'Space');
  assert.equal(padBindings({ mode: 'counter' }).Left, 'Digit1');
  assert.equal(padBindings({ mode: 'steer' }).B, 'KeyQ');
  const w = padBindings({ mode: 'exit', av: 'waiter' });
  assert.deepEqual([w.A, w.B, w.X, w.RT, w.LT, w.Back], ['Space', 'KeyK', 'KeyJ', 'KeyF', 'KeyL', 'KeyQ']);
  assert.equal(padBindings({ mode: 'deck', atExit: true }).RB, '@avatar+1');
  assert.ok(PAD_GUIDE.length > 5);
});

test('gamepad: the focus ring moves to the nearest button that way', () => {
  const r = (x, y) => ({ x, y, w: 10, h: 10 }), from = r(0, 0), rects = [r(100, 0), r(40, 20), r(0, 80), r(-60, 0)];
  assert.equal(pickToward(from, rects, 1, 0), 1);
  assert.equal(pickToward(from, rects, -1, 0), 3);
  assert.equal(pickToward(from, rects, 0, 1), 2);
  assert.equal(pickToward(from, rects, 0, -1), -1);
  assert.equal(pickToward(from, [r(-30, 100)], -1, 0), -1, "not far off to the side");
});
