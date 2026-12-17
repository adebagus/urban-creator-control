// audit 2.1.2 (12): Resume pressed while nothing runs (machine idle) turned
// the sender status into "Resuming" / running (connectionStatus 3), so Run
// was disabled and Pause / Stop shown for a job that does not exist.
// Now the cycle start (~) still goes out - harmless when idle, and it still
// releases a hold the user set by hand - but the status only changes for a
// job that is paused or running.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');

test('Resume while idle: ~ is sent, the status stays idle (not "Resuming", not running)', () => {
  const sim = createSim();
  sim.ctx.status.comms.connectionStatus = 2;
  sim.ctx.status.comms.runStatus = 'Idle';
  sim.ctx.unpause();
  sim.advance(300);
  assert.ok(sim.wire.includes('~'), 'cycle start still sent');
  assert.equal(sim.ctx.status.comms.connectionStatus, 2);
  assert.equal(sim.ctx.status.comms.runStatus, 'Idle');
});

test('Resume after Pause in a job: back to running, as before', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: 'G1 X1 F500\nG1 X2\nG1 X3', fileName: 'a.nc' });
  sim.ctx.status.comms.connectionStatus = 3;
  sim.ctx.pause();
  assert.equal(sim.ctx.status.comms.connectionStatus, 4);
  sim.ctx.unpause();
  assert.equal(sim.ctx.status.comms.connectionStatus, 3);
  assert.equal(sim.ctx.status.comms.runStatus, 'Resuming');
});

test('Resume with no machine connected: nothing changes', () => {
  const sim = createSim();
  sim.ctx.status.comms.connectionStatus = 0;
  sim.ctx.unpause();
  assert.equal(sim.ctx.status.comms.connectionStatus, 0);
});
