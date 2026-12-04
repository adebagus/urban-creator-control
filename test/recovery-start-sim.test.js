// Start from Line on the REAL server code (serial simulator): the ONE job the
// dialog builds (resume.js, v2.1.1) is streamed as the app does it. What
// reaches the serial port, in order: the raise, the opening lines, the modal
// state at K, Z safe, over the start point, the spindle and its spin-up wait,
// the plunge at the file's plunge feed (never a rapid), the feed, then line K -
// with no pause and no separate job in between. Also for a program that is NOT
// a recovery (any loaded file).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');
const { makeEnv, lineText } = require('./helpers/recovery-env');

function flow(open) {
  const sim = createSim();
  sim.startStatusPolling();
  sim.grbl.statusLine = () => '<Idle|MPos:0.000,0.000,0.000|FS:0,0>';
  const idle = (ms = 800) => { for (let t = 0; t < ms; t += 200) { sim.grbl.answer(); sim.poll(200); } };
  idle(400);
  const env = makeEnv();
  open(env);
  assert.ok(env.clickStart());
  return { sim, env, idle, wire: () => sim.wire.filter((w) => w !== '?').map((w) => w.replace(/\n$/, '')) };
}

function run(f) {
  assert.equal(f.env.prepJobs.length, 0, 'no prep job (v2.1.1)');
  assert.equal(f.env.posted.length, 1, 'one job');
  const job = f.env.job();
  const before = f.wire().length;
  f.sim.ctx.runJob({ isJob: true, data: job.body, lineOffset: parseInt(job.lineOffset, 10), fileName: job.fileName }); // what /runjob does
  f.idle(3000);
  return f.wire().slice(before).filter((l) => l !== '$G');
}

test('from line 112 (e.g. the K the Pemulihan tab suggested): raise -> modal -> Z safe -> over K -> spindle -> spin-up -> plunge at the file feed -> line K, one job, no pause', () => {
  const f = flow((env) => env.ctx.showStartFromLine(112));
  const out = run(f);
  assert.deepEqual(out.slice(0, 11), ['G21 G90 G0 Z15', 'G21 G90 G54', 'G21 G90 G54', 'G0 Z15', 'G0 X111 Y6', 'M3 S12000', 'G4 P2', 'G1 Z-1 F300', 'F800', lineText(112), lineText(113)]);
  assert.equal(out.filter((l) => /^M3/.test(l)).length, 1, 'the spindle starts once, only over the start point');
  assert.ok(out.indexOf('M3 S12000') < out.indexOf('G1 Z-1 F300'), 'up to speed before it goes down');
  assert.ok(!out.slice(0, out.indexOf('G1 Z-1 F300')).some((l) => /^G1 Z/.test(l)), 'nothing goes down before the plunge');
  assert.equal(out[out.length - 1], lineText(200));
  assert.equal(f.env.dialogs.length, 1, 'no pause dialog');
});

test('any loaded program (not a recovery, from the ribbon): the same sequence from the line the user typed', () => {
  const f = flow((env) => { env.ctx.recoverCrashedJob(); env.type(60); });
  const out = run(f);
  assert.deepEqual(out.slice(0, 10), ['G21 G90 G0 Z15', 'G21 G90 G54', 'G21 G90 G54', 'G0 Z15', 'G0 X59 Y3', 'M3 S12000', 'G4 P2', 'G1 Z-1 F300', 'F800', lineText(60)]);
});
