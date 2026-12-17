// Sound effects must not pile up on the audio thread. A long online session on iPad slowly began to stutter:
// every sound left its nodes hooked to the bus (and each echo left a feedback loop running for good), and each
// reverb built its own convolver. These tests run the player on a fake AudioContext that records the graph.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { render, createSfx, sharedFx } from '../../src/audio/sfx.js';
import { SOUNDS } from '../../src/content/sounds.js';

// ---------------------------------------------------------------- a fake Web Audio graph
class Param {
  constructor(v = 0) { this.value = v; }
  setValueAtTime() { return this; } linearRampToValueAtTime() { return this; } exponentialRampToValueAtTime() { return this; }
  setTargetAtTime() { return this; } cancelScheduledValues() { return this; }
}
class Node {
  constructor(ctx, kind) {
    this.ctx = ctx; this.kind = kind; this.outs = new Set(); ctx.made.push(this);
    for (const p of ['gain', 'frequency', 'detune', 'Q', 'pan', 'delayTime', 'threshold', 'ratio']) this[p] = new Param(1);
  }
  connect(to) { this.outs.add(to); return to; }
  disconnect(to) { if (to) this.outs.delete(to); else this.outs.clear(); }
  start() {} stop() {}
}
class FakeCtx {
  constructor() { this.made = []; this.currentTime = 0; this.sampleRate = 22050; this.state = 'running'; this.destination = new Node(this, 'destination'); }
  resume() { return Promise.resolve(); }
  createBuffer(ch, n) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { getChannelData: i => d[i] }; }
}
for (const k of ['Gain', 'Oscillator', 'BiquadFilter', 'BufferSource', 'StereoPanner', 'WaveShaper', 'Delay', 'Convolver', 'DynamicsCompressor'])
  FakeCtx.prototype['create' + k] = function () { return new Node(this, k); };

// every node that can still reach the destination: that is what the audio thread keeps rendering
function reachable(ctx) {
  const into = new Map();
  for (const n of ctx.made) for (const o of n.outs) { if (!(o instanceof Node)) continue; if (!into.has(o)) into.set(o, []); into.get(o).push(n); }
  const seen = new Set(), stack = [ctx.destination];
  while (stack.length) { const n = stack.pop(); if (seen.has(n)) continue; seen.add(n); for (const i of into.get(n) || []) stack.push(i); }
  return seen;
}

test('a sound unhooks every node it made once its tail has rung out, echo loops included', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const ctx = new FakeCtx();
    const echoey = Object.values(SOUNDS).find(r => r.echo && r.verb);
    assert.ok(echoey, 'the bank has a sound with echo and reverb');
    const v = render(ctx, echoey, ctx.destination, 0);
    assert.ok(reachable(ctx).size > 5);
    ctx.currentTime = v.end + 0.1; mock.timers.tick(20000);
    assert.equal(reachable(ctx).size, 1, 'only the destination is left');
    assert.ok(ctx.made.every(n => n.outs.size === 0), 'no node keeps a connection (a delay loop would keep itself alive)');
  } finally { mock.timers.reset(); }
});

test('twenty minutes of busy online play: the graph stays the same size, with one reverb per room size, not per sound', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const realAC = globalThis.AudioContext;
  globalThis.AudioContext = FakeCtx;
  try {
    const sfx = createSfx({ bank: SOUNDS });
    sfx.unlock();
    const ctx = sfx.ctx, names = Object.keys(SOUNDS);
    let most = 0;
    // 4 players' worth of events: a burst of sounds every tenth of a second (one state message), for 20 minutes
    for (let i = 0; i < 12000; i++) {
      ctx.currentTime = i * 0.1;
      for (let k = 0; k < 3; k++) sfx.play(names[(i * 7 + k * 13) % names.length]);
      mock.timers.tick(100);
      if (i % 500 === 499) most = Math.max(most, reachable(ctx).size);
    }
    const convolvers = ctx.made.filter(n => n.kind === 'Convolver').length, delays = ctx.made.filter(n => n.kind === 'Delay').length;
    assert.ok(convolvers <= 12, `${convolvers} convolvers made (one per room size, shared)`);
    assert.equal(convolvers, sfx.fx.size - delays);
    assert.ok(most < 900, `${most} live nodes at most`);
    ctx.currentTime += 30; mock.timers.tick(60000);
    assert.equal(sfx.voices, 0, 'every voice is over');
    const left = reachable(ctx).size;
    assert.ok(left <= 3 + sfx.fx.size * 3, `${left} nodes still hooked up once it is quiet (bus, compressor, shared fx)`);
  } finally { globalThis.AudioContext = realAC; mock.timers.reset(); }
});

test('shared fx: room sizes snap, so near-equal reverbs share one convolver; each echo setting has one loop', () => {
  const ctx = new FakeCtx(), fx = sharedFx(ctx, ctx.destination);
  assert.equal(fx.verb(1.16), fx.verb(1.22));
  assert.notEqual(fx.verb(1.0), fx.verb(2.0));
  assert.equal(fx.echo(0.2, 0.4), fx.echo(0.2, 0.4));
  assert.notEqual(fx.echo(0.2, 0.4), fx.echo(0.25, 0.4));
  assert.equal(fx.size, 5);   // three room sizes, two echoes
});
