// Audit 2.1.2 (2): hold-to-jog (Continuous) sends "$J=... X-1000" on press and
// a jog cancel (0x85) on release. If the release never arrives - the phone's
// WiFi drops, the screen locks, a touch is cancelled by the browser - the
// machine kept jogging up to 1000 mm or the soft limit: socket.io notices a
// dead connection only after ~20 s.
// Now the page sends a "jogHold" beat about every 200 ms while a button is
// held; the server cancels the jog when the beats stop (JOG_DEADMAN_MS) or the
// socket that was holding disconnects. During a job nothing is sent.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSim, SRC } = require('./helpers/serial-sim');

const JOG_JS = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'jog.js'), 'utf8');
const JC = String.fromCharCode(0x85);

function holding() {
  const sim = createSim();
  sim.type('$J=G91 G21 X-1000 F2000');
  sim.ctx.status.comms.runStatus = 'Jog';
  sim.grbl.realtime.length = 0;
  sim.ctx.jogHoldBeat('phone');
  return sim;
}

test('beats every 200 ms keep the jog going', () => {
  const sim = holding();
  for (let i = 0; i < 20; i++) { sim.advance(200); sim.ctx.jogHoldBeat('phone'); }
  assert.ok(!sim.grbl.realtime.includes(JC));
});

test('the beats stop (WiFi gone): the jog is cancelled with 0x85 within JOG_DEADMAN_MS', () => {
  const sim = holding();
  sim.advance(200); sim.ctx.jogHoldBeat('phone');
  assert.ok(sim.ctx.JOG_DEADMAN_MS >= 500 && sim.ctx.JOG_DEADMAN_MS <= 1000, 'deadman ' + sim.ctx.JOG_DEADMAN_MS);
  sim.advance(sim.ctx.JOG_DEADMAN_MS + 10);
  assert.ok(sim.grbl.realtime.includes(JC), JSON.stringify(sim.grbl.realtime));
  assert.ok(!sim.grbl.realtime.includes(String.fromCharCode(0x18)), 'a jog cancel, never a reset');
  assert.ok(sim.eventsOf('toastError').some((m) => /jog/i.test(m)));
});

test('the holding page disconnects: cancelled at once', () => {
  const sim = holding();
  sim.ctx.jogHoldLost('phone');
  assert.ok(sim.grbl.realtime.includes(JC));
});

test('another page disconnecting does not cancel the jog', () => {
  const sim = holding();
  sim.ctx.jogHoldLost('desktop');
  assert.ok(!sim.grbl.realtime.includes(JC));
});

test('a normal release ends the hold: no second cancel later', () => {
  const sim = holding();
  sim.ctx.jogHoldEnd();
  sim.advance(5000);
  assert.ok(!sim.grbl.realtime.includes(JC));
});

test('during a job the deadman sends nothing (a jog cancel there would stop the job)', () => {
  const sim = holding();
  sim.ctx.status.comms.connectionStatus = 3; // a job is streaming
  sim.ctx.status.comms.runStatus = 'Run';
  sim.grbl.realtime.length = 0;
  sim.advance(5000);
  assert.ok(!sim.grbl.realtime.includes(JC));
  assert.ok(!sim.grbl.realtime.includes('!'));
});

test('a jog inside a paused job (tool change) gets 0x85 only, and the job queue is kept', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: Array.from({ length: 40 }, (_, i) => 'G1 X' + i + ' F500').join('\n'), fileName: 'a.nc' });
  sim.ctx.status.comms.connectionStatus = 4;
  sim.ctx.status.comms.runStatus = 'Jog';
  const queued = sim.state().gcodeQueue.length;
  sim.grbl.realtime.length = 0;
  sim.ctx.jogHoldBeat('phone');
  sim.advance(sim.ctx.JOG_DEADMAN_MS + 10);
  assert.ok(sim.grbl.realtime.includes(JC));
  assert.ok(!sim.grbl.realtime.includes('!'));
  assert.equal(sim.state().gcodeQueue.length, queued);
  assert.equal(sim.ctx.status.comms.connectionStatus, 4);
});

test('server wires the beat, the release and the disconnect', () => {
  assert.match(SRC, /socket\.on\('jogHold', function\(\) \{\s*jogHoldBeat\(socket\.id\);/);
  assert.match(SRC, /socket\.on\('disconnect', function\(\) \{\s*jogHoldLost\(socket\.id\);/);
  assert.match(SRC, /socket\.on\('stop', function\(data\) \{\s*if \(data && data\.jog\) jogHoldEnd\(\);/);
});

test('page: every hold-jog start begins the beat BEFORE the jog is sent; cancelJog ends it', () => {
  const starts = JOG_JS.match(/continuousJogRunning = true;/g) || [];
  const beats = JOG_JS.match(/jogHoldStart\(\);\s*socket\.emit\('(runCommand|jogXY)'/g) || [];
  assert.ok(starts.length >= 7, 'hold-jog starts found: ' + starts.length);
  assert.equal(beats.length, starts.length, 'every continuous start beats first');
  assert.match(JOG_JS, /function cancelJog\(source\) \{[\s\S]*?jogHoldStop\(\);/);
});

test('page: a cancelled touch, a hidden page and a lost focus release the jog', () => {
  assert.match(JOG_JS, /touchcancel/);
  assert.match(JOG_JS, /visibilitychange/);
  assert.match(JOG_JS, /pagehide/);
  assert.match(JOG_JS, /\$\(window\)\.on\('blur/);
});
