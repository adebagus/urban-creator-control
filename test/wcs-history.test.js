// Pemulihan 2c (Dec 2026): the work-zero history, Urungkan and the G54 check -
// on the REAL server code (serial simulator) and the real wcsHistory module.
//  - every G10 / G92 the app sends (Set Zero, the Probe panel, typed) is read
//    back with $# once the machine is Idle - never inside a stream ($# is
//    refused while moving) - and kept in wcs-history.json (the last 10, with
//    when and where from); never a write to G55..G59 as a "backup";
//  - Urungkan sends G10 L2 P<n> with the values from before;
//  - Pulihkan (from the history or the note) only with homing on ($22) and
//    homed in this session;
//  - a job start keeps its zero in the history and in the recovery note.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSim } = require('./helpers/serial-sim');
const WCS = require('../wcsHistory');

// a board that keeps its G54 and answers $# like grbl 1.1
function board(sim, start) {
  const g54 = Object.assign({ x: 0, y: 0, z: 0 }, start);
  const pos = { x: 100, y: 50, z: -10 }; // machine position
  sim.grbl.on(/^\$#$/, () => ['[G54:' + [g54.x, g54.y, g54.z].map((v) => v.toFixed(3)).join(',') + ']', '[G55:0.000,0.000,0.000]', '[G56:0.000,0.000,0.000]', '[G57:0.000,0.000,0.000]', '[G58:0.000,0.000,0.000]', '[G59:0.000,0.000,0.000]', '[G28:0.000,0.000,0.000]', '[G30:0.000,0.000,0.000]', '[G92:0.000,0.000,0.000]', '[TLO:0.000]', '[PRB:0.000,0.000,0.000:0]', 'ok']);
  sim.grbl.on(/^G10 P0 L20|^G10 L20 P0/, (l) => {
    for (const [, ax, v] of l.matchAll(/([XYZ])(-?[\d.]+)/g)) g54[ax.toLowerCase()] = pos[ax.toLowerCase()] - parseFloat(v);
    return ['ok'];
  });
  sim.grbl.on(/^G10 L2 P1/, (l) => {
    for (const [, ax, v] of l.matchAll(/([XYZ])(-?[\d.]+)/g)) g54[ax.toLowerCase()] = parseFloat(v);
    return ['ok'];
  });
  return g54;
}

function setup(start) {
  const sim = createSim();
  sim.startStatusPolling();
  sim.ctx.status.machine.modals.coordinatesys = 'G54';
  const g54 = board(sim, start);
  const idle = (ms = 600) => { for (let t = 0; t < ms; t += 200) { sim.grbl.answer(); sim.poll(200); } sim.grbl.answer(); sim.poll(200); };
  idle();
  return { sim, g54, idle, events: (n) => sim.eventsOf(n), wire: () => sim.wire.filter((w) => w !== '?') };
}

test('Set Zero X from the DRO -> $# once Idle -> history entry (setzero, before/after, axis X) + wcsChanged', () => {
  const s = setup({ x: 10, y: 20, z: -5 });
  s.sim.handlers.refreshWcs && s.sim.handlers.refreshWcs();
  s.sim.ctx.wcsWanted = true; // what refreshWcs does (connect / opening the panel)
  s.idle();
  assert.deepEqual(JSON.parse(JSON.stringify(s.sim.ctx.status.machine.wcs.G54)), { x: 10, y: 20, z: -5 });
  const before = s.wire().length;
  s.sim.type('G21\nG10 P0 L20 X0');
  s.idle();
  const w = s.wire().slice(before);
  assert.deepEqual(w, ['G21\n', '$G\n', 'G10 P0 L20 X0\n', '$#\n'], 'the $# only after the G10 was answered and the machine Idle');
  const e = s.events('wcsChanged');
  assert.equal(e.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify({ wcs: e[0].wcs, source: e[0].source, before: e[0].before, after: e[0].after, axes: e[0].axes })), { wcs: 'G54', source: 'setzero', before: { x: 10, y: 20, z: -5 }, after: { x: 100, y: 20, z: -5 }, axes: ['X'] });
  assert.equal(s.sim.ctx.wcsHistory.list()[0].id, e[0].id);
  // Urungkan: G10 L2 P1 X<before>
  s.sim.ctx.wcsSendG10(e[0].wcs, e[0].before, e[0].axes, 'undo');
  s.idle();
  assert.ok(s.wire().includes('G10 L2 P1 X10.000\n'));
  assert.deepEqual(s.g54, { x: 10, y: 20, z: -5 }, 'the board has the old zero back');
  assert.equal(s.sim.ctx.wcsHistory.list()[0].source, 'undo');
  assert.ok(!s.wire().some((l) => /G10 L2 P[2-6]/.test(l)), 'never a write to G55..G59');
});

test('a probe run (short jobs): no $# inside the stream - only once Idle after it', () => {
  const s = setup({ x: 1, y: 2, z: 3 });
  s.sim.ctx.status.machine.wcs = { G54: { x: 1, y: 2, z: 3 } };
  s.sim.ctx.runJob({ data: 'G91\nG0 Z1\nG90\nG10 L20 P0 Z5', isJob: false });
  // while it streams: nothing like $# in the wire
  s.sim.grbl.answer(2);
  s.sim.poll(200);
  assert.ok(!s.wire().includes('$#\n'));
  s.idle(1200);
  const w = s.wire();
  assert.ok(w.indexOf('$#\n') > w.indexOf('G10 L20 P0 Z5\n'));
  assert.equal(s.events('wcsChanged')[0].source, 'probe');
});

test('a tracked job: a G10 inside the file is not read back mid-job; the job start keeps the zero in the history and in the note', () => {
  const s = setup({ x: 7, y: 8, z: 9 });
  s.sim.ctx.status.machine.wcs = { G54: { x: 7, y: 8, z: 9 } };
  s.sim.ctx.runJob({ data: 'G1 X1 F100\nG10 L20 P0 X0\nG1 X2', isJob: true, fileName: 'a.nc' });
  const h = s.sim.ctx.wcsHistory.list();
  assert.equal(h[0].source, 'job');
  assert.deepEqual(JSON.parse(JSON.stringify(h[0].after)), { x: 7, y: 8, z: 9 });
  s.sim.grbl.answer(1);
  s.sim.poll(200);
  s.sim.ctx.jobRecovery.finish('interrupted', 'disconnect');
  assert.deepEqual(JSON.parse(JSON.stringify(s.sim.ctx.jobRecovery.peek().wcsAtJob)), { wcs: 'G54', x: 7, y: 8, z: 9 });
  // a second job with the same zero adds nothing to the history
  const n = s.sim.ctx.wcsHistory.list().length;
  s.sim.ctx.wcsNoteJobStart('G54', { x: 7, y: 8, z: 9 });
  assert.equal(s.sim.ctx.wcsHistory.list().length, n);
});

test('Pulihkan only with homing on ($22) and a homing done in this session', () => {
  const s = setup({});
  s.sim.ctx.controllerSettings['22'] = 0;
  s.sim.ctx.status.machine.modals.homedOk = true;
  assert.equal(s.sim.ctx.wcsRestoreAllowed(), false, '$22=0');
  s.sim.ctx.controllerSettings['22'] = 1;
  s.sim.ctx.status.machine.modals.homedOk = false;
  assert.equal(s.sim.ctx.wcsRestoreAllowed(), false, 'not homed yet');
  s.sim.ctx.status.machine.modals.homedOk = true;
  assert.equal(s.sim.ctx.wcsRestoreAllowed(), true);
  const SRC = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(SRC, /socket\.on\("wcsRestore", function\(req\) \{\s*if \(!wcsRestoreAllowed\(\)\) \{\s*rejectCommand\('G10 L2', serverText\.text\('reject\.restoreNeedsHoming'\)\);\s*return;/);
  assert.match(SRC, /if \(note && note\.wcsAtJob\) wcsSendG10\(note\.wcsAtJob\.wcs, note\.wcsAtJob, \['X', 'Y', 'Z'\], 'restore'\);/);
  // homing: a full $H answered ok sets it; the banner (a reset) clears it
  const h = setup({});
  h.sim.type('$H');
  h.idle();
  assert.equal(h.sim.ctx.status.machine.modals.homedOk, true);
  h.sim.rx("Grbl 1.1f ['$' for help]");
  assert.equal(h.sim.ctx.status.machine.modals.homedOk, false);
  // no G10 while a job runs
  const j = setup({});
  j.sim.ctx.status.comms.connectionStatus = 3;
  assert.equal(j.sim.ctx.wcsSendG10('G54', { x: 1, y: 2, z: 3 }, ['X'], 'undo'), false);
});

test('the history module: the last 10, newest first, atomic writes, a damaged file is an empty list', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-wcs-'));
  let t = 1000;
  const h = WCS.createWcsHistory({ getDir: () => dir, now: () => t++ });
  for (let i = 0; i < 12; i++) h.add({ wcs: 'G54', source: 'setzero', before: { x: i, y: 0, z: 0 }, after: { x: i + 1, y: 0, z: 0 } });
  const l = h.list();
  assert.equal(l.length, 10);
  assert.equal(l[0].after.x, 12);
  assert.deepEqual(l[0].axes, ['X']);
  assert.deepEqual(fs.readdirSync(dir), [WCS.HISTORY_FILENAME], 'no temp file left');
  assert.equal(h.add({ wcs: 'G60', source: 'x', after: { x: 1, y: 1, z: 1 } }), null);
  assert.equal(WCS.wcsIndex('G54'), 1);
  assert.equal(WCS.wcsIndex('G59'), 6);
  fs.writeFileSync(path.join(dir, WCS.HISTORY_FILENAME), '[{"id":1,"wcs":"G54"');
  assert.deepEqual(h.list(), []);
  const src = fs.readFileSync(path.join(__dirname, '..', 'wcsHistory.js'), 'utf8');
  assert.match(src, /fs\.fsyncSync\(fd\);[\s\S]*fs\.renameSync\(tmp, target\);/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'), /"wcsHistory\.js",/);
});
