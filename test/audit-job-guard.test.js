// Audit 2.1.2 (4): a second job while one is running used to be appended to the
// running one's queue (Run clicked twice, a LightBurn send, the API): two files
// streamed as one, and the first job's recovery record was overwritten.
// Now runJob refuses it while a job is streaming, paused, or still finishing
// (every line sent, the controller not Idle yet).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');

const JOB_A = Array.from({ length: 50 }, (_, i) => 'G1 X' + (i + 1) + ' F500').join('\n');
const JOB_B = Array.from({ length: 50 }, (_, i) => 'G1 Y' + (i + 1) + ' F500').join('\n');

function running() {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: JOB_A, fileName: 'a.nc' });
  return sim;
}

test('a second Run while a job streams is refused: the queue stays the first job only', () => {
  const sim = running();
  const before = sim.state().gcodeQueue.length;
  const ok = sim.ctx.runJob({ isJob: true, data: JOB_B, fileName: 'b.nc' });
  assert.equal(ok, false);
  assert.equal(sim.state().gcodeQueue.length, before);
  assert.ok(!sim.state().gcodeQueue.some((l) => /Y/.test(l)));
  assert.ok(sim.log.some((l) => l.type === 'error' && /job yang berjalan/.test(l.response)), JSON.stringify(sim.log.slice(-3)));
  assert.ok(sim.eventsOf('toastError').length >= 1);
});

test('the running job keeps its recovery record (file name a.nc)', () => {
  const sim = running();
  sim.ctx.runJob({ isJob: true, data: JOB_B, fileName: 'b.nc' });
  sim.ctx.jobRecovery.finish('stopped', 'user'); // the note is written when a job ends
  assert.equal(sim.ctx.jobRecovery.peek().fileName, 'a.nc');
});

test('refused while paused too', () => {
  const sim = running();
  sim.ctx.status.comms.connectionStatus = 4;
  assert.equal(sim.ctx.runJob({ isJob: true, data: JOB_B }), false);
});

test('refused while the last lines are still being executed (all sent, not Idle yet)', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: 'G1 X1 F500\nG1 X2', fileName: 'a.nc' });
  sim.grbl.answer();
  sim.grbl.answer();
  assert.ok(sim.ctx.jobFinishing, 'finishing');
  assert.equal(sim.ctx.runJob({ isJob: true, data: JOB_B }), false);
});

test('after the job finished (Idle), the next job runs', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: 'G1 X1 F500\nG1 X2', fileName: 'a.nc' });
  for (let i = 0; i < 5; i++) sim.grbl.answer();
  sim.startStatusPolling();
  sim.poll(1000);
  assert.equal(sim.state().connectionStatus, 2);
  assert.notEqual(sim.ctx.runJob({ isJob: true, data: 'G0 Y1', fileName: 'b.nc' }), false);
  assert.ok(sim.wire.includes('G0 Y1\n'));
});

test('a macro step (isJob:false) during a real job is refused too', () => {
  const sim = running();
  assert.equal(sim.ctx.runJob({ isJob: false, data: 'G38.2 Z-10 F100' }), false);
  assert.ok(sim.ctx.jobStartTime, 'the running job is still tracked');
});

test('macros keep chaining: an untracked step sent while another untracked step runs is still queued', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: false, data: 'G38.2 X10 F100' });
  assert.equal(sim.ctx.status.comms.connectionStatus, 3);
  assert.notEqual(sim.ctx.runJob({ isJob: false, data: 'G4 P0.3\nG38.2 X-10 F100' }), false);
  assert.ok(sim.state().gcodeQueue.some((l) => /X-10/.test(l)));
});

test('a Run while a probe macro streams is refused (it would mix with the probe moves)', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: false, data: 'G38.2 X10 F100' });
  assert.equal(sim.ctx.runJob({ isJob: true, data: JOB_B, fileName: 'b.nc' }), false);
});
