// Bench 2.1.0 (UC-100) #2: "JOB COMPLETE" / "SELESAI" and an enabled Run
// button the moment the LAST LINE WAS SENT - with the machine still moving
// (status Run): the controller still had the tail in its RX buffer and
// planner. A job is done when every line is answered AND the controller
// reports Idle; until then the sender stays "running" (connectionStatus 3):
// Pause / Stop stay, the close-app question still asks, and a Stop in that
// window is recorded as a stopped (incomplete) job, not a completed one.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim, CTRL_X } = require('./helpers/serial-sim');

function jobSim(n = 30) {
  const sim = createSim();
  sim.startStatusPolling();
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push('G1 X' + i + ' F500');
  sim.ctx.runJob({ isJob: true, data: lines.join('\n'), fileName: 'job.nc' });
  sim.ctx.status.comms.connectionStatus = 3; // what the runJob socket handler sets
  sim.ctx.status.comms.runStatus = 'Run';
  return sim;
}
// the board: answers what it got, reports `state` to every "?"
function board(sim, state) {
  sim.grbl.statusLine = () => '<' + state + '|MPos:0.000,0.000,0.000|FS:500,0>';
}
const completes = (sim) => sim.eventsOf('jobComplete').filter((d) => d.completed && !d.failed);

test('last line sent, machine still Run: no "complete", still running (Pause / Stop stay)', () => {
  const sim = jobSim();
  board(sim, 'Run');
  for (let i = 0; i < 40; i++) {
    sim.grbl.answer(1);
    sim.poll(200);
  }
  assert.equal(sim.unsent(), 0, 'every line sent');
  sim.grbl.answer(); // and answered - the planner still runs them
  sim.poll(1000);
  assert.deepEqual(sim.eventsOf('jobComplete'), [], 'nothing about completion while the machine runs');
  assert.equal(sim.ctx.status.comms.connectionStatus, 3, 'still a running job: Run disabled, Pause / Stop shown');
});

test('…then the controller reports Idle with everything answered: ONE "complete", with the real end time; then "connected"', () => {
  const sim = jobSim();
  board(sim, 'Run');
  for (let i = 0; i < 40; i++) {
    sim.grbl.answer(1);
    sim.poll(200);
  }
  sim.grbl.answer();
  sim.poll(2000);
  board(sim, 'Idle');
  sim.poll(1000);
  const done = completes(sim);
  assert.equal(done.length, 1, JSON.stringify(sim.eventsOf('jobComplete')));
  assert.ok(done[0].jobStartTime > 0);
  assert.ok(done[0].jobEndTime - done[0].jobStartTime >= 10000, 'the end is when it went Idle, not when the last line was sent');
  assert.equal(sim.ctx.status.comms.connectionStatus, 2);
  sim.poll(1000);
  assert.equal(completes(sim).length, 1, 'only once');
});

test('Idle while a line is still unanswered is not the end', () => {
  const sim = jobSim(5);
  board(sim, 'Run');
  sim.grbl.answer(4); // the last one is still owed
  sim.poll(200);
  assert.equal(sim.unsent(), 0);
  board(sim, 'Idle');
  sim.poll(1000);
  assert.deepEqual(completes(sim), []);
  assert.equal(sim.ctx.status.comms.connectionStatus, 3);
  sim.grbl.answer();
  sim.poll(600);
  assert.equal(completes(sim).length, 1);
});

test('Stop after the last line was sent but before Idle: recorded as stopped (jobStopped), never as complete; hold + reset sent', () => {
  const sim = jobSim(5);
  board(sim, 'Run');
  sim.grbl.answer();
  sim.poll(400);
  sim.grbl.answer();
  assert.equal(sim.unsent(), 0);
  sim.ctx.stop({ stop: true, jog: false, abort: false });
  sim.advance(400);
  assert.ok(sim.wire.includes('!') && sim.wire.includes(CTRL_X));
  assert.equal(sim.eventsOf('jobStopped').length, 1, 'the job history gets an incomplete run');
  board(sim, 'Idle');
  sim.rx("Grbl 1.1f ['$' for help]");
  sim.poll(1000);
  assert.deepEqual(completes(sim), []);
});

test('Pause after the last line was sent: Hold, then Resume, then Idle -> complete', () => {
  const sim = jobSim(5);
  board(sim, 'Run');
  sim.grbl.answer();
  sim.poll(400);
  sim.grbl.answer();
  sim.ctx.pause();
  assert.equal(sim.ctx.status.comms.connectionStatus, 4, 'Pause works in that window');
  board(sim, 'Hold:0');
  sim.poll(600);
  sim.ctx.unpause();
  board(sim, 'Run');
  sim.poll(600);
  assert.deepEqual(completes(sim), []);
  board(sim, 'Idle');
  sim.poll(600);
  assert.equal(completes(sim).length, 1);
});

test('an alarm in that window ends the job as stopped, and a later Idle (after $X) is not a "complete"', () => {
  const sim = jobSim(5);
  board(sim, 'Run');
  sim.grbl.answer();
  sim.poll(400);
  sim.grbl.answer();
  sim.grbl.alarm = true;
  sim.rx('ALARM:1');
  board(sim, 'Alarm');
  sim.poll(400);
  sim.type('$X');
  sim.grbl.answer();
  board(sim, 'Idle');
  sim.poll(1000);
  assert.deepEqual(completes(sim), []);
  assert.equal(sim.eventsOf('jobStopped').length, 1);
});

test('check mode ($C): the controller says "Check", never "Idle" - the job still completes', () => {
  const sim = jobSim(5);
  board(sim, 'Check');
  sim.grbl.answer();
  sim.poll(400);
  sim.grbl.answer();
  sim.poll(600);
  assert.equal(completes(sim).length, 1);
});

test('a console command (not a job) is unchanged: no "complete" ever', () => {
  const sim = createSim();
  sim.startStatusPolling();
  sim.type('G0 X10');
  sim.grbl.answer();
  board(sim, 'Idle');
  sim.poll(600);
  assert.deepEqual(completes(sim), []);
  assert.equal(sim.ctx.status.comms.connectionStatus, 2);
});
