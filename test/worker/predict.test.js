// Online prediction end to end in Node: a client (net.js + predict.js) and the room (room-core.js) over a fake
// WebSocket with lag. Our own spirit should move at once and agree with the room once the room catches up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore } from '../../worker/room-core.js';
import { connectRoom } from '../../src/game/net.js';
import { makePredictor } from '../../src/game/predict.js';
import { TICK } from '../../src/sim/index.js';

// a tiny event loop on a fake clock
function world(lagMs, jitterMs = 0, seed = 1) {
  let now = 0, rnd = seed; const due = [];
  const later = (ms, f) => { rnd = (rnd * 16807) % 2147483647; due.push({ at: now + ms + (jitterMs ? (rnd / 2147483647) * jitterMs : 0), f }); };
  const room = new RoomCore({ seed: 4 });
  globalThis.location = { protocol: 'http:', host: 'test' };
  globalThis.WebSocket = class {
    constructor() {
      this.readyState = 0; const ws = this; let lastIn = 0, lastOut = 0;
      // keep each direction in order, as TCP does
      const inOrder = (last, ms) => Math.max(last, now + ms);
      this.server = { send: m => { lastOut = inOrder(lastOut, lagMs); const at = lastOut; due.push({ at, f: () => ws.onmessage?.({ data: m }) }); } };
      later(lagMs, () => { this.readyState = 1; this.onopen?.(); room.join(this.server); });
      this.send = d => { lastIn = inOrder(lastIn, lagMs); due.push({ at: lastIn, f: () => room.message(this.server, d) }); };
      this.close = () => {};
    }
  };
  const run = until => {
    while (true) {
      due.sort((a, b) => a.at - b.at);
      if (!due.length || due[0].at > until) break;
      const d = due.shift(); now = Math.max(now, d.at); d.f();
    }
    now = until;
  };
  return { room, run, get now() { return now; }, later };
}

function play({ lagMs, jitterMs = 0, script }) {
  const W = world(lagMs, jitterMs), wd = W.room.world, pred = makePredictor(wd), drifts = [];
  let S = null, pid = null, open = false;
  const net = connectRoom('TEST', {
    onHello: m => { pid = m.pid; S = m.S; pred.reset(S.players[pid]); },
    onState: m => { S = m.S; pred.reconcile(S, pid, m.ack?.[pid]); if (pred.drift) drifts.push(pred.drift); if (m.ev.some(e => e.type === 'roomStart')) pred.reset(S.players[pid]); },
    onStatus: st => { open = st === 'open'; },
  });
  const send = c => { pred.input(c, net.openSeq); net.cmd(c); };
  // the room ticks at 30 Hz, the client draws at 60 Hz
  let serverT = 0;
  const FRAME = 1000 / 60;
  for (let t = 0; t < script.end; t += FRAME) {
    W.run(t);
    while (serverT <= t) { W.room.step(); serverT += TICK * 1000; }
    if (open && S && S.phase === 'title' && t > 300) net.start();
    for (const [at, c] of script.inputs) if (at >= t && at < t + FRAME && S?.phase === 'play') send(c);
    net.flush(t);
    if (S && pred.mine) pred.advance(S, FRAME / 1000);
  }
  W.run(script.end + 2000); for (let i = 0; i < 60; i++) W.room.step(); W.run(script.end + 5000);
  pred.advance(S, 0); net.close();   // stops its ping timer
  return { pred, room: W.room, pid, drifts };
}

const walk = {
  end: 4000,
  inputs: [[600, { type: 'stick', x: 0, y: -1 }], [1100, { type: 'stick', x: 0.7, y: -1 }], [1700, { type: 'stick', x: -0.5, y: 0.4 }], [2300, { type: 'stick', x: 0, y: 0 }]],
};

test('our spirit moves the moment we push the stick', () => {
  const W = world(120), pred = makePredictor(W.room.world);
  const S = W.room.S; W.room.join({ send() {} }); W.room.start();
  pred.reset(W.room.S.players.p1);
  pred.input({ type: 'stick', x: 0, y: -1 }, 1);
  const z0 = pred.mine.az;
  pred.advance(W.room.S, TICK * 3);
  assert.ok(pred.mine.az > z0, 'moved forward on the deck before the room heard anything');
  assert.ok(S);
});

for (const [lagMs, jitterMs] of [[30, 0], [80, 0], [150, 40]]) {
  test(`deck walking agrees with the room: ${lagMs} ms lag${jitterMs ? `, ${jitterMs} ms jitter` : ''}`, () => {
    const { pred, room, pid, drifts } = play({ lagMs, jitterMs, script: walk });
    const server = room.S.players[pid];
    assert.ok(Math.abs(server.az - room.world.content.balance.deck.start[1]) > 0.5, 'the walk went somewhere');
    // once everything has arrived, prediction and room are the same place
    assert.ok(Math.hypot(pred.mine.ax - server.ax, pred.mine.az - server.az) < 1e-6, `ended ${pred.mine.ax},${pred.mine.az} vs ${server.ax},${server.az}`);
    // and corrections along the way were small (a fraction of one tick's walk)
    const step = room.world.content.balance.deck.walkSpeed * TICK, worst = Math.max(0, ...drifts);
    if (process.env.SHOW_DRIFT) console.log(`lag ${lagMs}: ${drifts.length} corrections, worst ${worst.toFixed(4)}, one tick ${step.toFixed(3)}`);
    assert.ok(worst < step * 1.01, `worst correction ${worst.toFixed(3)} vs one tick's walk ${step.toFixed(3)}`);
  });
}

test('the Beast outside agrees with the room too (80 ms lag)', () => {
  const script = { end: 4500, inputs: [[500, { type: 'enter', station: 'exit' }],
    [1000, { type: 'avatar', x: 0, z: 1, jump: false }], [1500, { type: 'avatar', x: 0.8, z: 0.6, jump: true }],
    [1700, { type: 'avatar', x: 0.8, z: 0.6, jump: false }], [2600, { type: 'avatar', x: 0, z: 0, jump: false }]] };
  const { pred, room, pid, drifts } = play({ lagMs: 80, script });
  const server = room.S.players[pid];
  assert.equal(server.mode, 'exit'); assert.ok(server.av, 'out through the hatch');
  assert.ok(Math.hypot(pred.mine.av.x - server.av.x, pred.mine.av.z - server.av.z) < 1e-6, 'ended in the same place');
  if (process.env.SHOW_DRIFT) console.log(`beast: ${drifts.length} corrections, worst ${Math.max(0, ...drifts).toFixed(4)}`);
});
