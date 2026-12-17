// Audit 2.1.2 (6): an error mid-job drops the job's unsent lines, but the
// spindle (or laser) and coolant stayed on: the machine stopped moving with
// the tool still spinning in the material. Now, when a job ends with an
// error, M5 and M9 are queued straight after it. GRBL runs M5 only once the
// moves already in its planner are finished (M5 syncs the planner), so the
// spindle stops when the motion has - no feed hold needed (a feed hold
// followed by M5 would deadlock: M5 waits for a planner that is on hold).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');

const JOB = 'M3 S12000\nM8\nG1 X1 F100\nG1 X2\nG1 X3\nG1 X4';

function errorMidJob() {
  const sim = createSim();
  sim.grbl.on(/^G1 X2$/, ['error:20']);
  sim.ctx.runJob({ isJob: true, data: JOB, fileName: 'a.nc' });
  sim.grbl.answer();
  return sim;
}

test('error mid-job: M5 and M9 go out after the error, nothing else of the job', () => {
  const sim = errorMidJob();
  const after = sim.wire.slice(sim.wire.indexOf('G1 X2\n') + 1);
  // (the $G after each modal command is the sender's usual modal-state query)
  assert.deepEqual(after.filter((w) => w !== '$G\n'), ['M5\n', 'M9\n'], JSON.stringify(sim.wire));
  assert.ok(!sim.wire.some((w) => /^G1 X[34]/.test(w)));
});

test('error mid-job: the log says the spindle and coolant were switched off', () => {
  const sim = errorMidJob();
  assert.ok(sim.log.some((l) => /dimatikan \(M5, M9\)/.test(l.response)), JSON.stringify(sim.log.slice(-4)));
});

test('an error on a console command (no job) sends no M5', () => {
  const sim = createSim();
  sim.grbl.on(/^G1 X9$/, ['error:20']);
  sim.type('G1 X9');
  sim.grbl.answer();
  assert.ok(!sim.wire.includes('M5\n'), JSON.stringify(sim.wire));
});

test('error mid-job: the M5/M9 answers do not report the job as completed', () => {
  const sim = errorMidJob();
  sim.grbl.answer();
  // (a lone command's answer emits jobComplete with failed:true - the page
  // never takes that for a finished job; a real completion has failed:false)
  assert.ok(sim.eventsOf('jobComplete').every((d) => d.failed && !d.jobStartTime), JSON.stringify(sim.eventsOf('jobComplete')));
  assert.equal(sim.eventsOf('jobStopped').length, 1);
});
