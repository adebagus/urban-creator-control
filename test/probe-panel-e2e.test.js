// Bench 2.1.0 (29 Nov, UC-100, installer a1765fa1) BLOCKER: the Probe panel
// stuck at "Berjalan: tahap 1 dari 2" on the real board although both G38
// touched (serial.log 07:33:08-07:33:12). The G10 was never sent.
//
// Cause: probe-panel.js runs before websocket.js; its document-ready bind ran
// while "socket" did not exist yet, skipped the prbResult / jobComplete
// listeners and still marked itself bound - the runner never heard a thing.
// The runner tests drove it directly, so they passed.
//
// This test runs the whole chain the way the app does: the real server code
// (serial simulator: parser, runJob, send1Q, parseFeedback) answering the
// bench transcript, events through a socket that is created AFTER the panel's
// ready handler (the page's load order), serialised like socket.io, and the
// real panel (probe-panel.js + probe-plan.js + num.js) on the client side.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createSim, CTRL_X } = require('./helpers/serial-sim');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// a jQuery stand-in: every call chains, $(fn) is "document ready"
function fakeJq(ready) {
  const chain = new Proxy(function() {}, {
    get: (t, k) => (k === 'length' ? 1 : k === 'is' ? () => false : k === 'val' ? () => '' : k === 'attr' ? () => '' : () => chain),
    apply: () => chain,
  });
  const $ = (arg) => {
    if (typeof arg === 'function') {
      ready.push(arg);
      return chain;
    }
    return chain;
  };
  return $;
}

function bench(opts = {}) {
  const sim = createSim();
  // the bench board: work Z 0 at machine Z 45.410 - 9.8 (plate top at 45.410)
  const m = { z: 60, touchingUntil: -1 };
  const now = () => sim.ctx.Date.now();
  // bench 30 Nov: after the pull-off the clip / switch can stay closed for a
  // while (bounce, a sticky clip) - Pn:P in the status; a G38.2 started then
  // is grbl's ALARM:4 (probe not in the expected initial state)
  const touching = () => now() < m.touchingUntil;
  sim.grbl.statusLine = () => '<' + (sim.grbl.alarm ? 'Alarm' : 'Idle') + '|MPos:84.263,108.550,' + m.z.toFixed(3) + '|FS:0,0|WCO:0.000,0.000,0.000' + (touching() ? '|Pn:P' : '') + '>';
  sim.grbl.on(/^G38\.2 Z-25/, () => {
    if (opts.noContact) { sim.grbl.alarm = true; return ['[PRB:84.263,108.550,35.000:0]', 'ALARM:5']; }
    m.z = 47.410;
    if (opts.stickyMs !== undefined) m.touchingUntil = now() + opts.stickyMs;
    return ['[PRB:84.263,108.550,47.410:1]', 'ok'];
  });
  sim.grbl.on(/^G38\.2 Z-4/, () => {
    if (touching()) { sim.grbl.alarm = true; return ['ALARM:4']; }
    m.z = 45.410; return ['[PRB:84.263,108.550,45.410:1]', 'ok'];
  });
  sim.grbl.on(/^G0 Z2$/, () => { m.z += 2; return ['ok']; });
  sim.grbl.on(/^G0 Z([\d.]+)$/, (l) => { m.z = 45.410 - 9.8 + parseFloat(/Z([\d.]+)/.exec(l)[1]); return ['ok']; });
  sim.grbl.on(/^G10 L20 P0 Z([-\d.]+)$/, () => ['ok']);

  // the client
  const ready = [];
  const store = { probePanel: JSON.stringify({ tab: 'z', z: { plate: '9,8' } }) };
  const logs = [];
  const client = {
    $: fakeJq(ready),
    document: { getElementById: () => ({ scrollIntoView() {}, scrollHeight: 0, scrollTop: 0, clientHeight: 0, offsetHeight: 300, getBoundingClientRect: () => ({ top: 0, bottom: 0 }), style: {} }) },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    t: (k, v) => k + (v ? JSON.stringify(v) : ''),
    printLog: (s) => logs.push(s),
    Metro: { dialog: { create: (o) => { logs.push('dialog ' + o.title + ' ' + o.content); return {}; } } },
    setTimeout: (fn) => fn(),
    laststatus: null,
    Date: sim.ctx.Date, // the panel's clock = the simulator's
  };
  vm.createContext(client);
  vm.runInContext(read('app/js/num.js') + '\n' + read('app/js/probe-plan.js') + '\n' + read('app/js/probe-panel.js'), client);
  for (const fn of ready) fn(); // document ready - BEFORE websocket.js created the socket (the page's order)

  // now websocket.js: the socket, events serialised like socket.io
  const listeners = {};
  client.socket = {
    on: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit: (ev, data) => {
      if (ev === 'runJob') sim.ctx.runJob(JSON.parse(JSON.stringify(data)));
      if (ev === 'stop') sim.ctx.stop(data);
    },
  };
  const serverEmit = sim.ctx.io.sockets.emit;
  sim.ctx.io.sockets.emit = (ev, d) => {
    serverEmit(ev, d);
    const copy = d === undefined ? d : JSON.parse(JSON.stringify(d));
    for (const fn of listeners[ev] || []) fn(copy);
  };
  const statusToClient = () => {
    client.laststatus = JSON.parse(JSON.stringify(sim.ctx.status));
    client.probePanelUpdate(client.laststatus);
  };
  sim.startStatusPolling();
  const run = (ms) => {
    for (let t = 0; t < ms; t += 200) {
      sim.grbl.answer();
      sim.poll(200);
      statusToClient();
    }
  };
  run(400);
  return { sim, client, logs, run, statusToClient, m };
}

test('bench transcript, tab Z, plate 9,8: touch, touch, then the G10 goes out and Z ends above the plate - the panel says done once', () => {
  const b = bench();
  b.client.probePanel.touched = true;
  b.client.probePanelStart();
  b.run(6000);
  const wire = b.sim.wire.filter((w) => w !== '?');
  const g10 = wire.find((w) => /^G10 /.test(w));
  assert.ok(g10, 'the G10 was sent: ' + JSON.stringify(wire));
  // work Z at the current position = plate + (current - touch) = 9.8 + 2
  assert.equal(g10, 'G10 L20 P0 Z11.8\n');
  assert.ok(wire.indexOf(g10) > wire.lastIndexOf('G38.2 Z-4 F25\n'), 'after the slow touch');
  assert.equal(b.client.probePanel.runner.state, 'done');
  const done = b.logs.filter((l) => /ui:probeP\.done/.test(l));
  assert.equal(done.length, 1, 'one "selesai", at the end: ' + JSON.stringify(b.logs));
  // the server says nothing per touch any more (that was "[ PROBE ] Probe selesai." after every G38)
  assert.deepEqual(b.sim.log.filter((l) => l.command === '[ PROBE ]'), []);
});

test('no contact (ALARM:5): failed, no G10', () => {
  const b = bench({ noContact: true });
  b.client.probePanel.touched = true;
  b.client.probePanelStart();
  b.run(3000);
  assert.equal(b.client.probePanel.runner.state, 'failed');
  assert.ok(!b.sim.wire.some((w) => /^G10/.test(w)));
});

test('the ribbon Hentikan during a step: the panel says "dihentikan sebelum selesai" (not "gagal"), no G10, no failure dialog', () => {
  const b = bench();
  b.client.probePanel.touched = true;
  b.client.probePanelStart();
  // probing: the touch is out, the board still moving (no answer yet); the
  // panel has seen the step run (status 3)
  b.sim.poll(400);
  b.statusToClient();
  assert.equal(b.client.laststatus.comms.connectionStatus, 3);
  // the operator stops
  b.sim.ctx.stop({ stop: true, jog: false, abort: false });
  b.sim.advance(400);
  b.sim.rx("Grbl 1.1f ['$' for help]");
  b.run(1200);
  assert.equal(b.client.probePanel.runner.state, 'failed');
  assert.match(b.client.probePanel.lastResult, /ui:probeP\.stoppedShort/);
  assert.ok(!b.logs.some((l) => /^dialog .*failTitle/.test(l)), 'no "Probe gagal" dialog for a stop the operator asked for');
  assert.ok(!b.sim.wire.some((w) => /^G10/.test(w)));
  assert.ok(b.sim.wire.includes(CTRL_X));
});

test('the panel binds its socket listeners whenever a socket exists - never "bound" without them', () => {
  const src = read('app/js/probe-panel.js');
  assert.match(src, /function probePanelBindSocket\(\) \{\s*if \(typeof socket === 'undefined' \|\| !socket \|\| probePanel\.boundSocket === socket\) return;/);
  assert.match(src, /function probePanelRun\(plan\) \{\s*probePanelBind\(\);\s*probePanelBindSocket\(\);/);
});

// ---- bench 30 Nov: the probe still touching after the pull-off ----

test('pull-off, G4 P0.3, the clip still closed for 0.8 s: the panel waits for Pn:P to clear, then the slow touch - success, no ALARM:4', () => {
  const b = bench({ stickyMs: 800 });
  b.client.probePanel.touched = true;
  b.client.probePanelStart();
  b.run(8000);
  const wire = b.sim.wire.filter((w) => w !== '?');
  assert.ok(wire.includes('G4 P0.3\n'), 'a settle dwell after the pull-off: ' + JSON.stringify(wire));
  assert.ok(wire.indexOf('G4 P0.3\n') > wire.indexOf('G0 Z2\n') && wire.indexOf('G4 P0.3\n') < wire.indexOf('G38.2 Z-4 F25\n'));
  assert.ok(!b.sim.log.some((l) => /ALARM: 4/.test(l.response)), 'no ALARM:4');
  assert.equal(b.client.probePanel.runner.state, 'done');
  assert.ok(wire.some((w) => /^G10 L20 P0 Z11\.8/.test(w)));
});

test('the clip never lets go: stopped after 2 s with "Probe masih tersentuh setelah mundur", no slow G38, no G10, no ALARM:4', () => {
  const b = bench({ stickyMs: 60000 });
  b.client.probePanel.touched = true;
  b.client.probePanelStart();
  b.run(6000);
  const wire = b.sim.wire.filter((w) => w !== '?');
  assert.ok(!wire.includes('G38.2 Z-4 F25\n'), 'the slow touch is never started while touching');
  assert.ok(!wire.some((w) => /^G10/.test(w)));
  assert.ok(!b.sim.log.some((l) => /ALARM: 4/.test(l.response)));
  assert.equal(b.client.probePanel.runner.state, 'failed');
  assert.ok(b.logs.some((l) => /ui:probeP\.fail\.stillTouching/.test(l)), JSON.stringify(b.logs));
  for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).probeP.fail.stillTouching, l);
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).probeP.fail.stillTouching, 'Probe masih tersentuh setelah mundur – perbesar Jarak mundur / periksa klip.');
});
