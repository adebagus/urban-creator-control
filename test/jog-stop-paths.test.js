// Field bug 2.1.0 (installer 687ce1ee, UC-100 Mythos 53 3A, COM8, 100 %):
//   08:15:36 M3 S1000 ok
//   08:15:41 $J=G91 G21 X1000 F3000 ok
//   08:15:43 ALARM:3 -> banner (soft reset while in motion)
// The jog release sent "!" + 0x18 instead of 0x85. Cause: a manual modal line
// ("M3 S1000") is queued with the sender's own "$G" - 2 lines - and send1Q
// took that for a job ending: jobFinishing = {idle: 0} at status 2, where
// finishJobAtIdle never clears it. stop({jog: true}) then saw "job running"
// and did a full stop. Any modal line did it (M5/M9, G21 from mm/inch...),
// which is also the rarer "ALARM:3 on an incremental jog".
//
// The rules now, run on the REAL server code (serial simulator):
//  - a jog release / Stop Jog is 0x85, whatever M3/M4/M8/G21 came before,
//    and the spindle stays on (no M5, as grbl does);
//  - while the controller says Jog, every stop is 0x85 (Hentikan, Probe
//    Hentikan) - only an explicit Abort / E-stop (abort: true, the hardware
//    reset pin) resets;
//  - Esc is a jog cancel only: 0x85 while jogging, nothing otherwise, never
//    a reset;
//  - every 0x18 / 0x85 / ! / ~ goes to serial.log with its source; '?' is
//    only counted.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSim, CTRL_X } = require('./helpers/serial-sim');

const CANCEL = String.fromCharCode(0x85);
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const RELEASE = { stop: false, jog: true, abort: false, source: 'jog lepas' };

function bench(pre) {
  const sim = createSim();
  const rt = [];
  sim.ctx.serialLog = (lvl, msg) => rt.push(msg);
  sim.startStatusPolling();
  sim.grbl.statusLine = () => '<Idle|MPos:0.000,0.000,0.000|FS:0,0>';
  for (const l of pre) sim.type(l);
  sim.grbl.answer();
  sim.poll(1000);
  return { sim, rt };
}

// a continuous jog in progress (the controller reports Jog)
function jogging(b, line = '$J=G91 G21 X1000 F3000') {
  b.sim.type(line + '\n');
  b.sim.grbl.answer();
  b.sim.grbl.statusLine = () => '<Jog|MPos:10.000,0.000,0.000|FS:3000,1000>';
  b.sim.poll(400);
  assert.equal(b.sim.ctx.status.comms.runStatus, 'Jog');
  return b.sim.wire.length;
}
const after = (b, from) => b.sim.wire.slice(from).filter((w) => w !== '?');

for (const [name, pre] of [
  ['spindle off', []],
  ['M3 S1000 (Tool Nyala)', ['M3 S1000']],
  ['M4 S1000', ['M4 S1000']],
  ['M3 S1000 + M8 coolant', ['M3 S1000', 'M8']],
  ['M5 + M9 (Tool Mati)', ['M5', 'M9']],
  ['G21 (mm button)', ['G21']],
  ['laser: M3 S10 + G1F1000', ['M3 S10\nG1F1000']],
]) {
  test('jog release after ' + name + ': 0x85 only - no "!", no 0x18, no M5; still connected', () => {
    const b = bench(pre);
    assert.equal(b.sim.ctx.jobFinishing, null, 'a manual line never leaves a "job finishing" behind');
    const from = jogging(b);
    b.sim.ctx.stop(RELEASE);
    b.sim.advance(500);
    assert.deepEqual(after(b, from), [CANCEL]);
    assert.equal(b.sim.ctx.status.comms.connectionStatus, 2);
    assert.ok(!b.sim.wire.slice(from).some((w) => /^M5/.test(w)), 'the spindle stays on, as grbl does');
  });
}

test('while the controller says Jog: Hentikan (ribbon) and the Probe panel Hentikan are 0x85 too', () => {
  for (const data of [{ stop: true, jog: false, abort: false, source: 'tombol Hentikan' }, { stop: true, jog: false, abort: false, source: 'Hentikan (panel Probe)' }]) {
    const b = bench(['M3 S1000']);
    const from = jogging(b);
    b.sim.ctx.stop(data);
    b.sim.advance(500);
    assert.deepEqual(after(b, from), [CANCEL], data.source);
  }
});

test('an explicit Abort / E-stop still resets during a jog (abort: true; the hardware reset pin)', () => {
  const b = bench([]);
  let from = jogging(b);
  b.sim.ctx.stop({ stop: false, jog: false, abort: true, source: 'tombol Abort' });
  b.sim.advance(500);
  assert.deepEqual(after(b, from), [CTRL_X]);
  assert.ok(b.rt.some((l) => l.startsWith('[RT 0x18] sumber=tombol Abort')), JSON.stringify(b.rt));
  const c = bench([]);
  from = jogging(c);
  c.sim.ctx.stop(true); // pin R
  c.sim.advance(500);
  assert.deepEqual(after(c, from), ['!', CTRL_X]);
  assert.ok(c.rt.some((l) => /^\[RT 0x18\] sumber=pin reset \(R\) hardware/.test(l)));
});

test('Esc: 0x85 while jogging; nothing when not jogging; nothing during a job - never a reset', () => {
  const ESC = { stop: false, jog: true, abort: false, escOnly: true, source: 'tombol esc' };
  const b = bench(['M3 S1000']);
  const from = jogging(b);
  b.sim.ctx.stop(ESC);
  b.sim.advance(500);
  assert.deepEqual(after(b, from), [CANCEL]);
  // idle
  const i = bench([]);
  const f2 = i.sim.wire.length;
  i.sim.ctx.stop(ESC);
  i.sim.advance(500);
  assert.deepEqual(after(i, f2), []);
  // during a job: the job goes on untouched
  const j = bench([]);
  j.sim.ctx.runJob({ data: 'G1 X10 F100\nG1 X20\nG1 X30\nG1 X40', isJob: true, fileName: 'a.nc' });
  const f3 = j.sim.wire.length;
  const q = j.sim.ctx.gcodeQueue.length;
  j.sim.ctx.stop(ESC);
  j.sim.advance(500);
  assert.deepEqual(after(j, f3), []);
  assert.equal(j.sim.ctx.gcodeQueue.length, q, 'the job queue is not dumped');
  assert.equal(j.sim.ctx.status.comms.connectionStatus, 3);
});

test('a real job is still stopped in full by Hentikan (unchanged): ! then 0x18', () => {
  const j = bench([]);
  j.sim.ctx.runJob({ data: 'G1 X10 F100\nG1 X20\nG1 X30', isJob: true, fileName: 'a.nc' });
  const from = j.sim.wire.length;
  j.sim.ctx.stop({ stop: true, jog: false, abort: false, source: 'tombol Hentikan' });
  j.sim.advance(500);
  assert.deepEqual(after(j, from), ['!', CTRL_X]);
});

test('a new incremental jog click while a jog runs only queues the next $J - no stop byte', () => {
  const b = bench([]);
  const from = jogging(b, '$J=G91 G21 X100 F3000');
  b.sim.handlers.jog('X,10,3000');
  b.sim.handlers.jog('X,100,3000');
  b.sim.grbl.answer();
  b.sim.poll(400);
  const w = after(b, from);
  assert.ok(w.every((x) => /^\$J=/.test(x)), JSON.stringify(w));
});

test('serial.log: [RT 0x85] sumber=..., [RT 0x18] sumber=..., ! and ~ with theirs; "?" only counted', () => {
  const b = bench(['M3 S1000']);
  const n = b.rt.length;
  assert.ok(!b.rt.some((l) => /\[RT \?\]/.test(l)), 'no line per "?"');
  jogging(b);
  b.sim.ctx.stop(RELEASE);
  const line = b.rt.slice(n).find((l) => l.startsWith('[RT 0x85]'));
  assert.match(line, /^\[RT 0x85\] sumber=jog lepas \(\? x\d+ sejak catatan RT sebelumnya\)$/);
  b.sim.ctx.status.comms.connectionStatus = 3;
  b.sim.ctx.pause();
  b.sim.ctx.unpause();
  assert.ok(b.rt.some((l) => /^\[RT !\] sumber=Jeda/.test(l)));
  assert.ok(b.rt.some((l) => /^\[RT ~\] sumber=Lanjut/.test(l)));
  // a client source is a label, nothing more
  const c = bench([]);
  jogging(c);
  c.sim.ctx.stop({ jog: true, source: '<img src=x onerror=alert(1)>'.repeat(5) });
  const l2 = c.rt.find((l) => l.startsWith('[RT 0x85]'));
  assert.ok(!/[<>=]/.test(l2.slice('[RT 0x85] sumber='.length)), l2);
});

test('port lost (watchdog / USB): ! + 0x18 as before, logged with the source', () => {
  const b = bench([]);
  jogging(b);
  b.sim.ctx.onPortLost('tes');
  assert.ok(b.rt.some((l) => l.startsWith('[RT !] sumber=port hilang (tes)')), JSON.stringify(b.rt));
  assert.ok(b.rt.some((l) => l.startsWith('[RT 0x18] sumber=port hilang (tes)')));
});

// ---- the client: who sends what ----

test('client: Esc is a jog cancel (escOnly), never abort; Stop Jog / release name themselves; key repeat never re-sends', () => {
  const kb = read('app/js/keyboard.js');
  const esc = kb.slice(kb.indexOf('keyboardShortcuts.estop.length'), kb.indexOf('keyboardShortcuts.playpause.length'));
  assert.match(esc, /socket\.emit\('stop', \{\s*stop: false,\s*jog: true,\s*abort: false,\s*escOnly: true,\s*source: 'tombol ' \+ keyboardShortcuts\.estop\s*\}\)/);
  assert.doesNotMatch(esc.replace(/\/\/.*$/gm, ''), /abort: true/);
  // every jog key: the mousedown only on the first keydown (no repeat)
  for (const k of ['xM', 'xP', 'yM', 'yP', 'zM', 'zP', 'aM', 'aP']) {
    const at = kb.indexOf("bind('keydown', keyboardShortcuts." + k + ',');
    assert.notEqual(at, -1, k);
    assert.match(kb.slice(at, at + 400), /if \(!event\.originalEvent\.repeat\)/, k);
  }
  const jog = read('app/js/jog.js');
  assert.match(jog, /function cancelJog\(source\) \{\s*jogHoldStop\(\);\s*socket\.emit\('stop', \{\s*stop: false,\s*jog: true,\s*abort: false,\s*source: source \|\| 'jog lepas'\s*\}\)/);
  assert.match(jog, /\$\('#stopJog'\)\.on\('click', function\(ev\) \{\s*cancelJog\('tombol Stop Jog'\);/);
  // nothing in jog.js / keyboard.js sends a reset or an abort
  for (const src of [jog, kb]) {
    const code = src.replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /0x18|fromCharCode\(24\)|abort: true/);
  }
});

test('client: every Abort button says so; Hentikan and the Probe panel name themselves (index + phone jog page)', () => {
  const html = read('app/index.html');
  assert.equal((html.match(/socket\.emit\('stop', \{ stop: false, jog: false, abort: true, source: 'tombol Abort' \}\)/g) || []).length, 4);
  assert.doesNotMatch(html, /abort: true\}\)/);
  assert.match(html, /socket\.emit\('stop', \{ stop: true, jog: false, abort: false, source: 'tombol Hentikan' \}\)/);
  assert.match(read('app/jog/index.html'), /abort: true, source: 'tombol Abort \(halaman jog HP\)'/);
  assert.match(read('app/js/probe-panel.js'), /source: 'Hentikan \(panel Probe\)'/);
});
