// Bench 2.1.0 (UC-100, 28 Nov 2026) BLOCKER: the "Job sedang berjalan - tutup
// aplikasi?" dialog killed the job it was asking about.
//
// serial.log: last "ok" 18:30:18 -> the dialog opened -> the user clicked
// Batal -> 18:30:26 "Koneksi ke controller terputus (tidak ada balasan selama
// 3 detik)" -> 6968 lines dropped, the port closed without a feed hold (the
// last M4/S stayed active in grbl).
//
// Cause: dialog.showMessageBoxSync froze the main process - no line sent, no
// "?" polled, no reply read - for as long as the dialog was up; the moment it
// returned, the watchdog saw 8 s without a reply and dropped the port.
//
// Now: the dialog is async (the job keeps streaming behind it), the watchdog
// is paused while a native dialog is open (its window starts again when the
// dialog closes), Batal keeps the job running, Tetap Tutup still stops the
// machine under control before the port closes. And a port lost to the
// watchdog gets a feed hold + soft reset written first (best effort), so a
// live board is never left with M3/M4 S... active and nobody watching.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createSim, SRC, CTRL_X } = require('./helpers/serial-sim');

function grab(name) {
  const start = SRC.indexOf('function ' + name + '(');
  if (start === -1) return '';
  return SRC.slice(start, SRC.indexOf('\n}\n', start) + 2);
}

// The quit path on top of the serial simulator. Both dialog flavours are
// stubbed: the sync one models what it did on the bench (the clock runs, the
// process does nothing - no rx, no poll, no send); the async one returns a
// promise the test answers whenever it likes.
function quitSim() {
  const sim = createSim();
  const ctx = sim.ctx;
  const calls = { sync: 0, async: [], exit: [] };
  sim.blockedMs = 8000;
  sim.syncAnswer = 0;
  Object.assign(ctx, {
    isQuitting: false, quitPromptOpen: false, httpserver: null, nativeDialogsOpen: 0,
    APP_DISPLAY_NAME: 'Urban Creator CONTROL',
    jogWindow: { id: 1, setProgressBar() {} },
    Promise,
    electronApp: { exit: (code) => calls.exit.push(code) },
    dialog: {
      showMessageBoxSync() {
        calls.sync++;
        sim.advance(sim.blockedMs); // the main process is frozen: time passes, nothing else happens
        return sim.syncAnswer;
      },
      showMessageBox(win, opts) {
        return new Promise((resolve) => calls.async.push({ opts, answer: (response) => resolve({ response }) }));
      },
    },
  });
  ctx.io.close = () => {};
  const extra = ['isMachineBusy', 'stopMachineBeforeQuit', 'closeBackendServers', 'quitAndCleanup',
    'askQuitWhileBusy', 'beginQuit', 'showNativeMessageBox'];
  vm.runInContext(extra.map(grab).join('\n'), ctx);
  sim.calls = calls;
  return sim;
}

function jobRunning(sim, n = 7000) {
  sim.startStatusPolling();
  const lines = [];
  for (let i = 1; i <= n; i++) lines.push('G1 X' + (i % 100) + ' S800 F1500');
  sim.ctx.runJob({ isJob: true, data: 'M4 S800\n' + lines.join('\n'), fileName: 'laser.gcode' });
  sim.ctx.status.comms.connectionStatus = 3;
  sim.ctx.status.comms.runStatus = 'Run';
  sim.grbl.answer(20);
  sim.poll(400);
}

const flush = () => new Promise((r) => setImmediate(r));
const lost = (sim) => sim.log.filter((l) => l.command === 'disconnect');

test('bench: close during a job -> dialog -> Batal: the job keeps running, the port stays open, no "terputus"', async () => {
  const sim = quitSim();
  jobRunning(sim);
  const sentBefore = sim.ctx.queuePointer;
  const ret = sim.ctx.quitAndCleanup(0);
  assert.equal(ret, false, 'the window must stay open (close handler preventDefault) until the user has answered');
  // the dialog is up for 8 s; the board keeps answering what it gets
  for (let i = 0; i < 40; i++) {
    sim.grbl.answer(2);
    sim.poll(200);
  }
  assert.equal(sim.calls.sync, 0, 'never the sync dialog: it freezes the main process (no send, no poll, no rx)');
  assert.equal(sim.calls.async.length, 1);
  sim.calls.async[0].answer(0); // Batal
  await flush();
  for (let i = 0; i < 10; i++) {
    sim.grbl.answer(2);
    sim.poll(200);
  }
  assert.deepEqual(lost(sim), [], JSON.stringify(lost(sim)));
  assert.equal(sim.ctx.status.comms.connectionStatus, 3, 'still running the job');
  assert.equal(sim.ctx.port.isOpen, true);
  assert.ok(sim.ctx.queuePointer > sentBefore + 50, 'lines kept streaming while the dialog was up: ' + sentBefore + ' -> ' + sim.ctx.queuePointer);
  assert.ok(!sim.wire.includes('!') && !sim.wire.includes(CTRL_X), 'Batal sends nothing to the machine');
  assert.deepEqual(sim.calls.exit, []);
  assert.equal(sim.ctx.isQuitting, false);
  assert.equal(sim.ctx.quitPromptOpen, false, 'a later close asks again');
});

test('watchdog paused while the dialog is open (even if no reply comes), its window starts again when it closes', async () => {
  const sim = quitSim();
  jobRunning(sim);
  sim.ctx.quitAndCleanup(0);
  sim.grbl.dead = true; // whatever stalls replies while the dialog is up
  sim.poll(6000);
  assert.deepEqual(lost(sim), [], 'not while the dialog is open');
  sim.grbl.dead = false;
  sim.calls.async[0].answer(0);
  await flush();
  sim.poll(400);
  assert.deepEqual(lost(sim), [], 'the 3 s window starts when the dialog closes');
  assert.equal(sim.ctx.status.comms.connectionStatus, 3);
  // a really silent board is still caught after the dialog
  sim.grbl.dead = true;
  sim.poll(3600);
  assert.equal(lost(sim).length, 1);
});

test('a second close while the dialog is up: no second dialog, the window stays', async () => {
  const sim = quitSim();
  jobRunning(sim);
  assert.equal(sim.ctx.quitAndCleanup(0), false);
  assert.equal(sim.ctx.quitAndCleanup(0), false);
  assert.equal(sim.calls.async.length, 1);
  sim.calls.async[0].answer(0);
  await flush();
  assert.equal(sim.ctx.quitAndCleanup(0), false, 'asked again after Batal');
  assert.equal(sim.calls.async.length, 2);
});

test('Tetap Tutup: feed hold, then soft reset, then the port closes and the app exits; recovery "interrupted"', async () => {
  const sim = quitSim();
  jobRunning(sim);
  sim.ctx.quitAndCleanup(0);
  const opts = sim.calls.async[0].opts;
  assert.deepEqual([...opts.buttons], ['Batal', 'Tetap Tutup']);
  assert.equal(opts.cancelId, 0);
  assert.equal(opts.defaultId, 0);
  sim.calls.async[0].answer(1);
  await flush();
  assert.equal(sim.ctx.isQuitting, true);
  sim.advance(2000);
  const hold = sim.wire.indexOf('!');
  assert.ok(hold !== -1 && sim.wire.indexOf(CTRL_X) > hold, 'hold before reset: ' + JSON.stringify(sim.wire.slice(-4)));
  assert.equal(sim.ctx.port.isOpen, false);
  assert.deepEqual(sim.calls.exit, [0]);
  assert.equal(sim.ctx.jobRecovery.peek().state, 'interrupted');
});

test('the dialog cannot be shown: the quit goes ahead (guarded), never an app that cannot be closed', async () => {
  const sim = quitSim();
  jobRunning(sim);
  sim.ctx.dialog.showMessageBox = () => Promise.reject(new Error('no dialogs'));
  sim.ctx.quitAndCleanup(0);
  await flush();
  sim.advance(2000);
  assert.ok(sim.wire.includes('!'));
  assert.deepEqual(sim.calls.exit, [0]);
});

test('idle machine: no dialog, quits at once (returns true)', () => {
  const sim = quitSim();
  sim.startStatusPolling();
  assert.equal(sim.ctx.quitAndCleanup(0), true);
  sim.advance(2000);
  assert.equal(sim.calls.async.length + sim.calls.sync, 0);
  assert.deepEqual(sim.calls.exit, [0]);
});

test('port lost to the watchdog during a job: feed hold + soft reset written before the close (M4/S never left on)', () => {
  const sim = quitSim();
  jobRunning(sim);
  const before = sim.wire.length;
  sim.grbl.dead = true; // the board still takes writes - it is the replies that stop
  sim.poll(3600);
  assert.equal(lost(sim).length, 1);
  const after = sim.wire.slice(before);
  const hold = after.indexOf('!');
  assert.ok(hold !== -1, 'feed hold written: ' + JSON.stringify(after.slice(-5)));
  assert.ok(after.indexOf(CTRL_X) > hold, 'then the soft reset');
  assert.equal(sim.ctx.port.isOpen, false);
});

test('structure: no showMessageBoxSync left anywhere in index.js; the close / will-quit handlers still preventDefault on false', () => {
  assert.doesNotMatch(SRC, /showMessageBoxSync\(/);
  assert.match(SRC, /jogWindow\.on\('close', function\(event\) \{\s*if \(!quitAndCleanup\(0\)\) \{\s*event\.preventDefault\(\);/);
  assert.match(SRC, /electronApp\.on\('will-quit', function\(event\) \{[\s\S]*?if \(!quitAndCleanup\(0\)\) \{\s*event\.preventDefault\(\);/);
});
