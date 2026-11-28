// C10 (2.1.0): Check Size.
// Before: $J= moves at a fixed F5000, straight at the current Z, around the
// box and it stopped at the first corner; sent with runJob, so the sender
// counted it as a job (Stop Jog = hold + reset, not a jog cancel).
// Now: Z up to a safe height first (work Z5 by default, or the G53 top of Z
// with homing on; never lower than Z already is), the box, back to the
// starting XY, Z back down; jog speed; $J= lines through the operator queue so
// Stop Jog (0x85) ends it and the rest is dropped.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createSim } = require('./helpers/serial-sim');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

function load(store) {
  const ctx = { localStorage: { getItem: (k) => (store || {})[k] || null, setItem() {} } };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/check-size.js'), ctx);
  return ctx;
}

const BOX = { minX: 0, maxX: 100, minY: -10, maxY: 50 };
const plan = (o) => {
  const r = load().checkSizeMoves(Object.assign({}, BOX, { x: 20, y: 30, z: 0, offsetZ: -40, mode: 'work', homing: false, pullOff: 1, feedXY: 3000, feedZ: 800 }, o));
  return { lines: [...r.lines], mode: r.mode, raised: r.raised };
};

test('default: Z to work Z5, the box, back to the start XY, Z back down - all $J= at the jog speeds', () => {
  assert.deepEqual(plan({}).lines, [
    '$J=G90 G21 Z5.000 F800',
    '$J=G90 G21 X0.000 Y-10.000 F3000',
    '$J=G90 G21 X100.000 Y-10.000 F3000',
    '$J=G90 G21 X100.000 Y50.000 F3000',
    '$J=G90 G21 X0.000 Y50.000 F3000',
    '$J=G90 G21 X0.000 Y-10.000 F3000',
    '$J=G90 G21 X20.000 Y30.000 F3000',
    '$J=G90 G21 Z0.000 F800',
  ]);
});

test('Z already above the safe height: no Z move at all (never lower than it is)', () => {
  const p = plan({ z: 12.5 });
  assert.equal(p.raised, false);
  assert.ok(p.lines.every((l) => !/Z/.test(l)), p.lines.join('\n'));
  assert.equal(p.lines[p.lines.length - 1], '$J=G90 G21 X20.000 Y30.000 F3000');
});

test('G53 mode with homing on: Z to the machine top (G53 Z-$27), back to the work Z after', () => {
  const p = plan({ mode: 'g53', homing: true, pullOff: '1.500', z: -3, offsetZ: -40 });
  assert.equal(p.mode, 'g53');
  assert.equal(p.lines[0], '$J=G53 G21 Z-1.500 F800');
  assert.equal(p.lines[p.lines.length - 1], '$J=G90 G21 Z-3.000 F800');
});

test('G53 mode, Z already at the machine top: no Z move', () => {
  const p = plan({ mode: 'g53', homing: true, pullOff: 1, z: 39, offsetZ: -40 }); // machine Z -1
  assert.equal(p.raised, false);
  assert.ok(p.lines.every((l) => !/Z/.test(l)));
});

test('G53 mode without homing falls back to work Z5', () => {
  const p = plan({ mode: 'g53', homing: false });
  assert.equal(p.mode, 'work');
  assert.equal(p.lines[0], '$J=G90 G21 Z5.000 F800');
});

test('every line is a jog ($J=) - jog cancel can stop any of them; feeds are whole numbers', () => {
  const p = plan({ feedXY: '2999.6', feedZ: '750' });
  for (const l of p.lines) {
    assert.match(l, /^\$J=/);
    assert.match(l, / F\d+$/);
  }
  assert.match(p.lines[1], / F3000$/);
});

test('the setting: "work" unless "g53" is stored', () => {
  assert.equal(load({}).checkSizeSafeZMode(), 'work');
  assert.equal(load({ checkSizeSafeZ: 'g53' }).checkSizeSafeZMode(), 'g53');
  assert.equal(load({ checkSizeSafeZ: 'junk' }).checkSizeSafeZMode(), 'work');
});

test('wiring: the button runs runCheckSize - runCommand, jog speeds, no F5000, no runJob', () => {
  const jog = read('app/js/jog.js');
  const h = jog.slice(jog.indexOf("$('#chkSize')"), jog.indexOf("$('#chkSize')") + 400);
  assert.match(h, /runCheckSize\(\)/);
  assert.ok(!/feedrate = 5000/.test(jog));
  const cs = read('app/js/check-size.js');
  const run = cs.slice(cs.indexOf('function runCheckSize('), cs.indexOf('function showCheckSizeSafeZMode('));
  assert.match(run, /socket\.emit\('runCommand', plan\.lines\.join\('\\n'\)\)/);
  assert.ok(!/runJob/.test(run));
  assert.match(run, /feedXY: Math\.min\(parseFloat\(jogRateX\), parseFloat\(jogRateY\)\), feedZ: jogRateZ/);
  const html = read('app/index.html');
  assert.match(html, /src="js\/check-size\.js"/);
  // after-bench 5: one click runs it (no dropdown); the safe height is an
  // ON/OFF-style button in Troubleshooting > Pengaturan (Z5 / G53)
  assert.match(html, /<button id="chkSize" class="ribbon-button"/);
  assert.match(html, /id="chkSizeSafeBtn" onclick="toggleCheckSizeSafeZMode\(\)"/);
  assert.match(cs, /function toggleCheckSizeSafeZMode\(\) \{[\s\S]*?if \(checkSizeSafeZMode\(\) === 'work' && !homing\) \{/);
});

// ---------- through the real sender ----------

test('sender: the lines go out in order, one at a time; the controller stays "Connected" (not a job)', () => {
  const sim = createSim();
  const lines = plan({}).lines;
  sim.type(lines.join('\n'));
  for (let i = 0; i < lines.length; i++) sim.grbl.answer();
  assert.deepEqual(sim.wire.filter((s) => s.startsWith('$J=')).map((s) => s.trim()), lines);
  assert.equal(sim.ctx.status.comms.connectionStatus, 2);
});

test('sender: Stop Jog mid-way -> 0x85 only (no hold, no reset) and the remaining lines are dropped', () => {
  const sim = createSim();
  const lines = plan({}).lines;
  sim.type(lines.join('\n'));
  sim.grbl.answer(2); // Z up and the first corner done
  const before = sim.wire.filter((s) => s.startsWith('$J=')).length;
  sim.ctx.stop({ stop: false, jog: true, abort: false }); // cancelJog()
  sim.advance(500);
  sim.grbl.answer();
  const after = sim.wire.filter((s) => s.startsWith('$J=')).length;
  assert.ok(sim.wire.includes(String.fromCharCode(0x85)), '0x85 sent');
  assert.ok(!sim.wire.includes(String.fromCharCode(0x18)), 'no reset');
  assert.ok(!sim.wire.includes('!'), 'no feed hold');
  assert.ok(after < lines.length, 'not all lines went out');
  assert.equal(after, before, 'nothing more after the cancel');
  assert.equal(sim.unsent(), 0);
});

test('why not runJob: the same lines as a "job" turn Stop Jog into hold + reset', () => {
  const sim = createSim();
  sim.ctx.runJob({ data: plan({}).lines.join('\n'), isJob: false, fileName: '' });
  sim.grbl.answer(2);
  assert.equal(sim.ctx.status.comms.connectionStatus, 3, 'runJob marks it as streaming');
  sim.ctx.stop({ stop: false, jog: true, abort: false });
  sim.advance(500);
  assert.ok(sim.wire.includes('!') || sim.wire.includes(String.fromCharCode(0x18)), 'a full stop, not a jog cancel');
});
