// Audit 2.1.2 (1): a line longer than the controller's RX buffer can never be
// sent. send1Q() waited for room that never came: the job stayed "Running"
// with no message while the spindle kept turning. A long CAM comment "( ... )"
// was enough, because comments were sent too.
//
// Now: ( ) comments are taken out of job lines (grblHAL's (MSG,..) (PRINT,..)
// (DEBUG,..) stay), runs of spaces become one; a line that still does not fit
// refuses the whole job BEFORE anything is sent, naming the line. A line that
// cannot fit at send time (console line, buffer size learned late) ends the job
// with a message instead of hanging.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');

function sim128() {
  const sim = createSim();
  sim.ctx.status.machine.firmware.rxBufferSize = 128; // classic Grbl: 127 usable
  return sim;
}

test('a long ( ) CAM comment no longer stalls the job: the comment is not sent and the job finishes', () => {
  const sim = sim128();
  const job = 'G0 X1\nG1 X2 F100 (' + 'a'.repeat(140) + ')\nG0 X0';
  sim.ctx.runJob({ isJob: true, data: job, fileName: 'a.nc' });
  for (let i = 0; i < 10; i++) sim.grbl.answer();
  assert.ok(sim.wire.includes('G1 X2 F100\n'), JSON.stringify(sim.wire));
  assert.ok(sim.wire.includes('G0 X0\n'), JSON.stringify(sim.wire));
  assert.equal(sim.state().blocked, false);
  assert.equal(sim.unsent(), 0);
});

test('a comment-only line is not sent at all', () => {
  const sim = sim128();
  sim.ctx.runJob({ isJob: true, data: '(tool 1: 6 mm endmill)\nG0 X1', fileName: 'a.nc' });
  sim.grbl.answer();
  assert.ok(!sim.wire.some((w) => w.includes('(')), JSON.stringify(sim.wire));
  assert.equal(sim.wire[0], 'G0 X1\n');
});

test('grblHAL message comments (MSG,..) are kept', () => {
  const sim = createSim();
  sim.ctx.runJob({ isJob: true, data: 'G0 X1 (MSG, ganti tool)', fileName: 'a.nc' });
  assert.equal(sim.wire[0], 'G0 X1 (MSG, ganti tool)\n');
});

test('a line that still does not fit refuses the job before anything is sent, naming the line and its length', () => {
  const sim = sim128();
  const long = 'G1 X' + '1'.repeat(150);
  sim.ctx.runJob({ isJob: true, data: 'G0 X1\n' + long + '\nG0 X0', fileName: 'a.nc' });
  assert.deepEqual(sim.wire, [], 'nothing sent');
  assert.equal(sim.unsent(), 0, 'nothing queued');
  assert.notEqual(sim.state().connectionStatus, 3, 'not Running');
  const msg = sim.log.filter((l) => l.type === 'error').map((l) => l.response).join('\n');
  assert.match(msg, /baris 2/);
  assert.match(msg, /153/);
  assert.match(msg, /126/);
  assert.equal(sim.ctx.jobRecovery.peek(), null, 'no recovery record for a refused job');
});

test('spaces are dropped from a line that is only too long because of them', () => {
  const sim = sim128();
  const spaced = 'G1 ' + Array.from({ length: 40 }, (_, i) => 'X' + i).join(' ');
  assert.ok(spaced.length > 126 && spaced.replace(/ /g, '').length <= 126);
  sim.ctx.runJob({ isJob: true, data: spaced, fileName: 'a.nc' });
  assert.equal(sim.wire.length, 1);
  assert.equal(sim.wire[0], spaced.replace(/ /g, '') + '\n');
});

test('a console line that can never fit ends with a message instead of blocking the queue forever', () => {
  const sim = sim128();
  sim.type('G1 X' + '1'.repeat(150));
  assert.equal(sim.state().blocked, false, 'not blocked');
  assert.equal(sim.unsent(), 0);
  const msg = sim.log.filter((l) => l.type === 'error').map((l) => l.response).join('\n');
  assert.match(msg, /terlalu panjang/);
  sim.type('G0 X1'); // the next line still goes out
  assert.ok(sim.wire.includes('G0 X1\n'), JSON.stringify(sim.wire));
});

test('BufferSpace counts the newline of every line in flight', () => {
  const sim = sim128();
  sim.ctx.sentBuffer.push('G0 X1', 'G0 X2'); // 5 + 5 chars + 2 newlines
  assert.equal(sim.ctx.BufferSpace('grbl'), 127 - 12);
});
