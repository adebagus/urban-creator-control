// Bench 2.1.0 (UC-100) #3: "[ PROBE ] Probe GAGAL" in the log after every $#.
// $# lists the stored offsets and, last, the LAST probe result -
// [PRB:0.000,0.000,0.000:0] when nothing has been probed since power-up - and
// the sender read that line as the answer to a probe. Now the probe message
// (and the prbResult event the probe wizards / Probe Z Zero listen to) only
// follow a G38.2-G38.5 the app or the operator sent: the [PRB:] line then
// comes before that line's "ok", so it is the oldest line still owed an
// answer. The stored probe position is still taken from either.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSim } = require('./helpers/serial-sim');

const DOLLAR_HASH = ['[G54:0.000,0.000,0.000]', '[G55:0.000,0.000,0.000]', '[G28:0.000,0.000,0.000]', '[G30:0.000,0.000,0.000]',
  '[G92:0.000,0.000,0.000]', '[TLO:0.000]', '[PRB:0.000,0.000,0.000:0]', 'ok'];
const probeLines = (sim) => sim.log.filter((l) => l.command === '[ PROBE ]');

test('$# (last probe result 0 since power-up): no "Probe GAGAL", no prbResult', () => {
  const sim = createSim();
  sim.grbl.on(/^\$#$/, DOLLAR_HASH);
  sim.type('$#');
  sim.grbl.answer();
  assert.deepEqual(probeLines(sim), [], JSON.stringify(probeLines(sim)));
  assert.deepEqual(sim.eventsOf('prbResult'), []);
});

test('G38.2 that touches: prbResult with the position (no log line of its own any more)', () => {
  const sim = createSim();
  sim.grbl.on(/^G38\.2/, ['[PRB:10.000,20.000,-4.500:1]', 'ok']);
  sim.type('G38.2 Z-25 F100');
  sim.grbl.answer();
  assert.equal(probeLines(sim).length, 0, 'bench 2.1.0 (29 Nov): no line per touch - the Probe panel reports once');
  const r = sim.eventsOf('prbResult');
  assert.equal(r.length, 1);
  assert.equal(String(r[0].z), '-4.500');
});

test('G38.3 (no error on miss) that does not touch: prbResult with state 0, no "Probe GAGAL"', () => {
  const sim = createSim();
  sim.grbl.on(/^G38\.3/, ['[PRB:0.000,0.000,-25.000:0]', 'ok']);
  sim.type('G38.3 Z-25 F100');
  sim.grbl.answer();
  assert.equal(probeLines(sim).length, 0, 'no "Probe GAGAL" for a guarded move that touched nothing (the panel uses G38.3 that way)');
  assert.equal(sim.eventsOf('prbResult').length, 1);
});

test('a probe line inside a job (Probe Z Zero sends a short job): still reported', () => {
  const sim = createSim();
  sim.grbl.on(/^G38\.2/, ['[PRB:0.000,0.000,-3.000:1]', 'ok']);
  sim.ctx.runJob({ isJob: false, data: 'G21\nG91\nG38.2 Z-25 F100\nG90' });
  sim.grbl.answer();
  assert.equal(probeLines(sim).length, 0);
  assert.equal(sim.eventsOf('prbResult').length, 1);
});

test('$# after a real probe: the probe is not announced a second time', () => {
  const sim = createSim();
  sim.grbl.on(/^G38\.2/, ['[PRB:0.000,0.000,-3.000:1]', 'ok']);
  sim.grbl.on(/^\$#$/, DOLLAR_HASH.map((l) => (l.startsWith('[PRB') ? '[PRB:0.000,0.000,-3.000:1]' : l)));
  sim.type('G38.2 Z-25 F100');
  sim.grbl.answer();
  sim.type('$#');
  sim.grbl.answer();
  assert.equal(probeLines(sim).length, 0);
  assert.equal(sim.eventsOf('prbResult').length, 1);
});
