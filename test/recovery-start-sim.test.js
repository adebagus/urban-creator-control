// Pemulihan 2e on the REAL server code (serial simulator): the payload the
// Start from Line dialog builds (resume.js) is streamed as the app does it -
// the prep job (runJob isJob:false) and, only after its jobComplete and
// "Lanjutkan", the cut job. What reaches the serial port, in order: the modal
// state, Z up, over the start point, the spindle and its spin-up wait - then
// NOTHING goes down until Lanjutkan - then the plunge at the file's feed (never
// a rapid) and line K. "Batal" sends M5 + M9 and no reset.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');
const { makeEnv, PROGRAM, lineText } = require('./helpers/recovery-env');

function flow() {
  const sim = createSim();
  sim.startStatusPolling();
  sim.grbl.statusLine = () => '<Idle|MPos:0.000,0.000,0.000|FS:0,0>';
  const idle = (ms = 800) => { for (let t = 0; t < ms; t += 200) { sim.grbl.answer(); sim.poll(200); } };
  idle(400);
  // the page: the dialog for line 120 of PROGRAM, the default 20 mm back -> K = 112
  const env = makeEnv();
  env.ctx.showStartFromLine(120, 'recovery');
  assert.ok(env.clickStart());
  return { sim, env, idle, wire: () => sim.wire.filter((w) => w !== '?').map((w) => w.replace(/\n$/, '')) };
}

test('2e in the simulator: modal state -> Z up -> over K -> spindle -> spin-up; nothing goes down before "Lanjutkan"; then the plunge at the file feed and line K', () => {
  const f = flow();
  const before = f.wire().length;
  f.sim.ctx.runJob(Object.assign({}, f.env.prep())); // what socket.emit('runJob', ...) does on the server
  f.idle(2000);
  const prepWire = f.wire().slice(before);
  assert.deepEqual(prepWire.filter((l) => l !== '$G'), ['G21 G90 G0 Z15', 'G21 G90 G54', 'G21 G90 G54', 'G0 Z15', 'G0 X111 Y6', 'M3 S12000', 'G4 P2']);
  assert.equal(prepWire.filter((l) => /^M3/.test(l)).length, 1, 'the spindle starts once, only over the start point (not with the file\'s opening lines)');
  assert.ok(!prepWire.some((l) => /^G1 Z/.test(l)), 'nothing goes down in the prep job');
  // the prep job is done: the server says so (a short job, no start time) -> the pause
  const done = f.sim.eventsOf('jobComplete').filter((d) => d.completed && !d.failed && !d.jobStartTime);
  assert.equal(done.length, 1);
  f.env.ctx.recoveryPrepDone(done[0]);
  assert.match(f.env.dlg().content, /Mata pisau di atas titik mulai/);
  // the user waits: still nothing down
  f.idle(2000);
  assert.ok(!f.wire().slice(before).some((l) => /^G1 Z/.test(l)));
  // Lanjutkan: the cut job (tracked, /runjob - here straight into runJob as the server does)
  f.env.pauseGo();
  const job = f.env.job();
  const mid = f.wire().length;
  f.sim.ctx.runJob({ isJob: true, data: job.body, lineOffset: parseInt(job.lineOffset, 10), fileName: job.fileName });
  f.idle(2000);
  const cut = f.wire().slice(mid).filter((l) => l !== '$G');
  assert.deepEqual(cut.slice(0, 3), ['G1 Z-1 F300', 'F800', lineText(112)], 'down at the plunge feed (F300, the slowest the file used), never a G0');
  assert.equal(cut[cut.length - 1], lineText(200));
});

test('2e in the simulator: "Batal" at the pause - M5 and M9 go out, no reset, no Z move, nothing cut', () => {
  const f = flow();
  f.sim.ctx.runJob(Object.assign({}, f.env.prep()));
  f.idle(2000);
  f.env.ctx.recoveryPrepDone({ completed: true, failed: false, jobStartTime: false });
  const mid = f.wire().length;
  f.env.pauseCancel();
  for (const g of f.env.gcodeSent) f.sim.type(g); // sendGcode -> runCommand
  f.idle(800);
  const after = f.wire().slice(mid).filter((l) => l !== '$G');
  assert.deepEqual(after, ['M5', 'M9']);
  assert.ok(!f.sim.wire.slice(mid).includes(String.fromCharCode(0x18)), 'no reset');
  assert.equal(f.env.posted.length, 0, 'no cut job');
});
