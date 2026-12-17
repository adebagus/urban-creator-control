// C14 (2.1.0): grblHAL (UC-200, BlackPill F401) and standard GRBL 1.1
// (Arduino) next to GRBL Mythos. Mock tests of the banner, $I, status and
// alarms through the real serial handler, and of the window side.
// grblHAL facts from its core sources (alarms.c, errors.c, report.c, master):
//  - states Idle Run Hold:n Jog Home Alarm[:n] Check Door:n Sleep Tool;
//    "Alarm:<code>" when the alarm_substate report option is on;
//  - Pn: R reset, H hold, S start, D door, E E-stop, O probe disconnected,
//    P probe, limits by axis letter;
//  - ALARM:10 = E-stop asserted (cleared by a reset once released), 11-22
//    grblHAL's own; error codes up to 92 and 253.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createSim, SRC } = require('./helpers/serial-sim');
const grblStrings = require('../grblStrings');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const STATUS = (state, pn) => '<' + state + '|MPos:0.000,0.000,0.000|FS:0,0' + (pn ? '|Pn:' + pn : '') + '>';
const HAL_BANNER = "GrblHAL 1.1f ['$' or '$HELP' for help]";
const ARDUINO_BANNER = "Grbl 1.1h ['$' for help]";

// ---------- server: identification ----------

test('grblHAL banner and $I: platform grblHAL, version 1.1f, not Mythos', () => {
  const sim = createSim();
  sim.rx(HAL_BANNER);
  const fw = sim.ctx.status.machine.firmware;
  assert.equal(fw.type, 'grbl');
  assert.equal(fw.platform, 'grblHAL');
  assert.equal(fw.version, '1.1f');
  assert.equal(fw.variant, '');
  for (const l of ['[VER:1.1f.20250408:]', '[OPT:VNMSL,35,1024,3,0]', '[NEWOPT:ENUMS,RT+,ES,TC,SED]', '[FIRMWARE:grblHAL]', '[DRIVER:STM32F401]', '[BOARD:BlackPill]', 'ok']) sim.rx(l);
  assert.equal(fw.platform, 'grblHAL');
  assert.equal(fw.date, '20250408');
  assert.equal(fw.variant, '', 'grblHAL is never taken for Mythos');
});

test('GRBL 1.1 (Arduino) banner: platform gnea, not Mythos; the Mythos banner still is', () => {
  const a = createSim();
  a.rx(ARDUINO_BANNER);
  assert.equal(a.ctx.status.machine.firmware.platform, 'gnea');
  assert.equal(a.ctx.status.machine.firmware.version, '1.1h');
  assert.equal(a.ctx.status.machine.firmware.variant, '');
  const m = createSim();
  m.rx("Grbl 1.1f [GRBL Mythos - CNC Urban Creator 2026]['$' for help]");
  assert.equal(m.ctx.status.machine.firmware.variant, 'mythos');
});

// ---------- server: status and alarms ----------

test('grblHAL "<Alarm:10|...>" (alarm substate) is Alarm: connection state 5, E-stop latched', () => {
  const sim = createSim();
  sim.rx(HAL_BANNER);
  sim.rx(STATUS('Alarm:10', 'E'));
  assert.equal(sim.ctx.status.comms.runStatus, 'Alarm:10');
  assert.equal(sim.ctx.status.comms.connectionStatus, 5, 'was missed: the code compared state == "Alarm"');
  assert.equal(sim.ctx.status.machine.estopLatched, true);
  sim.rx(STATUS('Alarm:10')); // released, not reset yet
  assert.equal(sim.ctx.status.machine.estopLatched, true);
  sim.rx(STATUS('Idle')); // reset + $X done
  assert.equal(sim.ctx.status.machine.estopLatched, false);
});

test('grblHAL "ALARM:10" line latches the E-stop; plain "<Alarm|...>" keeps it until the board leaves Alarm', () => {
  const sim = createSim();
  sim.rx(HAL_BANNER);
  sim.rx('ALARM:10');
  assert.equal(sim.ctx.status.machine.estopLatched, true);
  assert.ok(sim.log.some((l) => /^ALARM: 10 - /.test(l.response)), 'reported (the sim stubs the texts; grblStrings is tested below)');
  sim.rx(STATUS('Alarm', 'E'));
  sim.rx(STATUS('Alarm'));
  assert.equal(sim.ctx.status.machine.estopLatched, true);
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.machine.estopLatched, false);
  // another alarm (a hard limit) does not latch the E-stop
  const b = createSim();
  b.rx(HAL_BANNER);
  b.rx('ALARM:1');
  assert.ok(!b.ctx.status.machine.estopLatched);
});

test('alarm and error texts: grblHAL 10-22 and its error codes; an unknown code says so (was "undefined")', () => {
  assert.equal(grblStrings.alarms(10), 'EStop asserted. Clear and reset');
  assert.equal(grblStrings.alarms(17), 'Motor fault.');
  for (let a = 1; a <= 22; a++) assert.ok(grblStrings.alarms(a) && !/Unknown/.test(grblStrings.alarms(a)), 'alarm ' + a);
  for (const e of [39, 40, 45, 46, 49, 50, 51, 57, 58, 60, 64, 65, 66, 70, 75, 79, 80, 84, 87, 88, 92, 253]) {
    assert.ok(grblStrings.errors(e) && !/Unknown/.test(grblStrings.errors(e)), 'error ' + e);
  }
  assert.match(grblStrings.alarms(99), /^Unknown alarm code/);
  assert.match(grblStrings.errors(200), /^Unknown error code/);
  assert.equal(grblStrings.alarms(22), 'Buffer overflow.');
});

test('grblHAL "Tool" (waiting at an M6) counts as busy: closing the app asks first', () => {
  const src = SRC.slice(SRC.indexOf('function isMachineBusy('), SRC.indexOf('\n}\n', SRC.indexOf('function isMachineBusy(')) + 2);
  const busy = (runStatus) => {
    const ctx = { status: { comms: { connectionStatus: 2, runStatus } }, gcodeQueue: [], queuePointer: 0 };
    vm.createContext(ctx);
    vm.runInContext(src, ctx);
    return ctx.isMachineBusy();
  };
  assert.equal(busy('Tool'), true);
  assert.equal(busy('Idle'), false);
  assert.equal(busy('Alarm:10'), false);
  assert.equal(busy('Hold:0'), true);
});

test('grblHAL keeps answering "?" during homing: the watchdog never fires while it reports Home', () => {
  const sim = createSim();
  sim.rx(HAL_BANNER);
  assert.equal(typeof sim.ctx.homingTimeoutMs, 'function');
  // the 3 s window restarts with every line the controller sends (lastControllerRx)
  assert.match(SRC, /lastControllerRx = Date\.now\(\);/);
  sim.rx(STATUS('Home'));
  assert.equal(sim.ctx.status.comms.runStatus, 'Home');
});

// ---------- window: E-STOP chip, Inputs row, ATC/TLS/TCZ ----------

function makeDom() {
  const els = {};
  const el = (sel) => {
    if (!els[sel]) els[sel] = { attrs: {}, classes: new Set(), shown: undefined, text: undefined, html: undefined };
    return els[sel];
  };
  function wrap(sel) {
    const e = el(sel);
    const api = new Proxy({}, {
      get(_, name) {
        switch (name) {
          case 'length': return 1;
          case 'attr': return (k, v) => { if (v === undefined) return e.attrs[k]; e.attrs[k] = v; return api; };
          case 'removeAttr': return (k) => { delete e.attrs[k]; return api; };
          case 'toggle': return (on) => { e.shown = !!on; return api; };
          case 'show': return () => { e.shown = true; return api; };
          case 'hide': return () => { e.shown = false; return api; };
          case 'text': return (t) => { if (t === undefined) return e.text; e.text = t; return api; };
          case 'html': return (t) => { if (t === undefined) return e.html; e.html = t; return api; };
          default: return () => api;
        }
      },
    });
    return api;
  }
  return { $: wrap, el };
}

function load() {
  const dom = makeDom();
  const ctx = { $: dom.$, console: { log() {} }, grblParams: {}, laststatus: null };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/mythos.js'), ctx);
  vm.runInContext(read('app/js/pin-indicators.js'), ctx);
  return { ctx, dom };
}

const HAL = { type: 'grbl', platform: 'grblHAL', variant: '', version: '1.1f', date: '20250408' };
const ARDUINO = { type: 'grbl', platform: 'gnea', variant: '', version: '1.1h', date: '20190825' };
const MYTHOS = { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f', date: '20261126', build: '53AS', axes: '4A-AS' };
const st = (fw, inputs, extra) => ({ comms: { connectionStatus: 2 }, machine: Object.assign({ firmware: fw, inputs: inputs || [], has4thAxis: false, estopLatched: false }, extra || {}) });
const last = (list) => list[list.length - 1];

test('E-STOP chip on grblHAL: Pn:E red, ALARM:10 latch locked, Pn:R (its reset input) is not the E-stop', () => {
  const { ctx } = load();
  assert.deepEqual([last(ctx.pinIndicatorStates(st(HAL))).label, last(ctx.pinIndicatorStates(st(HAL))).state], ['E-STOP', 'off']);
  assert.equal(last(ctx.pinIndicatorStates(st(HAL, ['E']))).state, 'on');
  assert.equal(last(ctx.pinIndicatorStates(st(HAL, ['R']))).state, 'off', 'Pn:R on grblHAL is reset, not E-stop');
  const locked = last(ctx.pinIndicatorStates(st(HAL, [], { estopLatched: true })));
  assert.equal(locked.state, 'locked');
  assert.match(locked.title, /ALARM:10/);
  assert.match(locked.title, /Buka Kunci/);
  // Mythos unchanged (Pn:R), Arduino GRBL: RESET (Pn:R), never "locked"
  assert.deepEqual([last(ctx.pinIndicatorStates(st(MYTHOS, ['R']))).label, last(ctx.pinIndicatorStates(st(MYTHOS, ['R']))).state], ['E-STOP', 'on']);
  assert.equal(last(ctx.pinIndicatorStates(st(MYTHOS, ['E']))).state, 'off');
  assert.deepEqual([last(ctx.pinIndicatorStates(st(ARDUINO, ['R']))).label, last(ctx.pinIndicatorStates(st(ARDUINO, ['R']))).state], ['RESET', 'on']);
  assert.equal(last(ctx.pinIndicatorStates(st(ARDUINO, [], { estopLatched: true }))).state, 'off');
});

test('ATC / TLS / TCZ only with Mythos; grblHAL / GRBL hide them; switching boards without restarting follows', () => {
  const { ctx, dom } = load();
  const row = () => dom.el('#toolChangeCard').shown; // C5: the "Ganti Tool" group
  const estopRow = () => dom.el('#inputRowEstop').shown;
  ctx.applyMythosMode(st(MYTHOS));
  assert.equal(row(), true, 'Mythos: shown');
  assert.equal(estopRow(), true);
  ctx.applyMythosMode(st(HAL)); // the next board, same session
  assert.equal(row(), false, 'grblHAL: hidden');
  assert.equal(estopRow(), true, 'grblHAL has an E-stop input (Pn:E)');
  ctx.applyMythosMode(st(ARDUINO));
  assert.equal(row(), false, 'Arduino GRBL: hidden');
  assert.equal(estopRow(), false);
  ctx.applyMythosMode(st({ type: '', platform: 'grblHAL', variant: '' })); // disconnected: nothing detected
  assert.equal(row(), false);
  ctx.applyMythosMode(st(MYTHOS));
  assert.equal(row(), true, 'back to Mythos: shown again');
  // bench 2.1.0: the group is the right column's Tool tab (the tab itself
  // hidden on other firmware); the indicator row is under the jog pad
  const html = read('app/index.html');
  assert.match(html, /<div class="group ribbon-machine" id="toolChangeCard" style="display: none;">/);
  assert.ok(html.indexOf('id="toolChangeCard"') < html.indexOf('id="c5main"') && html.indexOf('id="pinIndicators"') < html.indexOf('id="c5colB"'));
});

test('Grbl Settings help on grblHAL: the Indonesian help of the standard $0-$133 stays, the Mythos-only entries do not show', () => {
  const ctx = { console: { log() {} } };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js'), ctx); // bench 2.1.0: the calculators parse with ucParseNum
  vm.runInContext(read('app/js/settings-help.js'), ctx);
  const data = JSON.parse(read('app/settings-help.id.json'));
  const keys = Object.keys(data.settings);
  const mythosOnly = keys.filter((k) => data.settings[k].khusus_mythos);
  // bench Des 2026 (10): + $16, $44-$46, $342-$345 (Mythos v53 $$; the same numbers differ on grblHAL)
  assert.deepEqual(mythosOnly.sort(), ['$16', '$29', '$44', '$45', '$46', '$309', '$319', '$329', '$341', '$342', '$343', '$344', '$345', '$347', '$394'].sort());
  for (const k of mythosOnly) {
    assert.equal(ctx.settingsHelpFor(k, data, false), null, k + ' hidden off Mythos');
    assert.ok(ctx.settingsHelpFor(k, data, true), k + ' shown on Mythos');
  }
  for (const k of keys.filter((k) => !data.settings[k].khusus_mythos)) {
    assert.ok(Number(k.slice(1)) <= 133, k + ' is a standard setting');
    assert.ok(ctx.settingsHelpFor(k, data, false), k + ' help on grblHAL / GRBL');
  }
});

// ---------- grblHAL M6: the job held while the board is in "Tool" ----------

const JOB = ['G21', 'G90', 'G1 X1 F500', 'M6 T2 (change to 3 mm)', 'G1 X2', 'G1 X3', 'M2'].join('\n');
const sentLines = (sim) => sim.wire.join('').split('\n').filter((l) => l.length > 1 || /^[A-Z]/.test(l));
// answer every line the board has, until nothing new goes out (or a hold stops it)
function pump(sim) {
  for (let i = 0; i < 50; i++) {
    const before = sim.wire.length;
    sim.grbl.answer();
    if (sim.wire.length === before) break;
  }
}
function halJob(platform, data) {
  const sim = createSim();
  sim.ctx.status.machine.firmware.platform = platform || 'grblHAL';
  sim.ctx.runJob({ isJob: true, data: data || JOB });
  pump(sim);
  return sim;
}

test('M6 on grblHAL: nothing of the job follows the M6 until the operator continues (Lanjutkan Job = ~)', () => {
  const sim = halJob();
  const lines = sentLines(sim);
  // audit 2.1.2 (1): ( ) comments are no longer sent with job lines
  assert.ok(lines.includes('M6 T2'), lines.join('|'));
  assert.ok(!lines.includes('G1 X2'), 'held after the M6: ' + lines.join('|'));
  assert.ok(sim.ctx.status.comms.toolChangeHold);
  sim.rx(STATUS('Tool'));
  pump(sim);
  assert.ok(!sentLines(sim).includes('G1 X2'), 'still held in Tool');
  // Lanjutkan Job
  sim.ctx.unpause();
  sim.advance(250);
  pump(sim);
  assert.ok(sim.wire.includes('~'), 'cycle start sent');
  assert.ok(sentLines(sim).includes('G1 X2') && sentLines(sim).includes('G1 X3'), 'the job goes on');
  assert.equal(sim.ctx.status.comms.toolChangeHold, false);
});

test('M6 on grblHAL: a jog in Tool is written at once (not behind the held job) and its ok pairs with it', () => {
  const sim = halJob();
  sim.rx(STATUS('Tool'));
  const qp = sim.ctx.queuePointer;
  sim.handlers.jog('X,5,1000');
  const lines = sentLines(sim);
  assert.equal(lines[lines.length - 1], '$J=G91G21X5F1000');
  assert.ok(!lines.includes('G1 X2'));
  assert.deepEqual([...sim.ctx.sentBuffer], ['$J=G91G21X5F1000']);
  sim.grbl.answer();
  assert.deepEqual([...sim.ctx.sentBuffer], []);
  assert.ok(!sim.log.some((l) => /Ditolak|Ditunda/.test(l.response)), JSON.stringify(sim.log));
  // job progress untouched: the queue still points at the line after the M6
  assert.equal(sim.ctx.queuePointer, qp);
  assert.ok(!sentLines(sim).includes('G1 X2'));
});

test('M6 on grblHAL: the machine\'s own cycle start (it leaves Tool) also lets the job go on', () => {
  const sim = halJob();
  sim.rx(STATUS('Tool'));
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.comms.toolChangeHold, false);
  pump(sim);
  assert.ok(sentLines(sim).includes('G1 X2'));
});

test('M6 ignored by the board (never Tool): released after two Idle reports with the M6 answered', () => {
  const sim = createSim();
  sim.ctx.status.machine.firmware.platform = 'grblHAL';
  sim.ctx.runJob({ isJob: true, data: JOB });
  for (let i = 0; i < 50 && !sim.ctx.status.comms.toolChangeHold; i++) sim.grbl.answer();
  assert.ok(sim.ctx.status.comms.toolChangeHold);
  // while the M6 is unanswered an Idle report does not count
  sim.ctx.sentBuffer.push('M6 T2 (change to 3 mm)');
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.comms.toolChangeHold.idle, 0, 'not before its ok');
  sim.ctx.sentBuffer.length = 0; // answered
  sim.rx(STATUS('Idle'));
  assert.ok(sim.ctx.status.comms.toolChangeHold, 'one Idle is not enough (it may be about to enter Tool)');
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.comms.toolChangeHold, false);
  pump(sim);
  assert.ok(sentLines(sim).includes('G1 X2'));
});

test('M6 on Mythos / Arduino GRBL: no hold (their tool change is not grblHAL\'s); M60/M61 never hold', () => {
  const g = halJob('gnea');
  assert.ok(!g.ctx.status.comms.toolChangeHold);
  assert.ok(sentLines(g).includes('G1 X2'));
  const sim = halJob('grblHAL', ['G1 X1 F500', 'M61 Q2', 'M60', 'G1 X2'].join('\n'));
  assert.ok(!sim.ctx.status.comms.toolChangeHold);
  assert.ok(sentLines(sim).includes('G1 X2'));
});

test('M6 hold ends with a reset / stop / alarm (sender state reset)', () => {
  const sim = halJob();
  assert.ok(sim.ctx.status.comms.toolChangeHold);
  sim.ctx.resetSenderState('stopped');
  assert.equal(sim.ctx.status.comms.toolChangeHold, false);
});

test('Pn:O (grblHAL: probe cable not plugged in): the PROBE chip shows it, dashed, with a tooltip', () => {
  const { ctx } = load();
  const probe = (inputs) => ctx.pinIndicatorStates(st(HAL, inputs)).find((p) => p.label === 'PROBE');
  assert.equal(probe(['O']).state, 'nocable');
  assert.equal(probe(['O']).title, 'Kabel probe tidak terpasang (Pn:O)');
  assert.equal(probe(['P']).state, 'probe');
  assert.equal(probe([]).state, 'off');
  assert.match(read('app/css/main.css'), /\.pin-ind\.pin-nocable \{[^}]*border: 1px dashed/);
});

test('window in "Tool": Lanjutkan Job enabled (pause hidden), jog allowed; the tool change card opens once and closes when it ends', () => {
  const ui = read('app/js/ui.js');
  assert.match(ui, /status\.comms\.runStatus === 'Tool'\) \{\s*\/\/ C14[^\n]*\n\s*\$\('#resumeBtn'\)\.show\(\)\.attr\('disabled', false\);\s*\$\('#pauseBtn'\)\.hide\(\)/);
  assert.match(ui, /\$\('\.jogbtn'\)\.attr\('disabled', !\(status && status\.comms && status\.comms\.runStatus === 'Tool'\)\);/);
  assert.equal((read('app/js/jog.js').match(/laststatus\.comms\.runStatus == "Tool"/g) || []).length, 9, 'every jog handler');
  // the card
  const dialogs = [];
  const closed = [];
  const ctx = {
    t: require('./helpers/i18n-t').i18nT(),
    Metro: { dialog: { create: (o) => { dialogs.push(o); }, close: (el) => closed.push(el) } },
    $: () => ({ each: (fn) => fn.call('card') }),
    socket: { emit: (e) => dialogs.push('emit:' + e) },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/tool-change-card.js'), ctx);
  const s = (rs) => ({ comms: { runStatus: rs } });
  ctx.toolChangeCardUpdate(s('Run'));
  ctx.toolChangeCardUpdate(s('Tool'));
  ctx.toolChangeCardUpdate(s('Tool'));
  assert.equal(dialogs.length, 1, 'once per entry');
  assert.match(dialogs[0].title, /Ganti tool \(M6\)/);
  assert.match(dialogs[0].content, /Lanjutkan Job/);
  dialogs[0].actions[0].onclick();
  assert.equal(dialogs[1], 'emit:resume');
  ctx.toolChangeCardUpdate(s('Run'));
  assert.deepEqual(closed.map(String), ['card']);
  ctx.toolChangeCardUpdate(s('Tool'));
  assert.equal(dialogs.filter((d) => typeof d === 'object').length, 2, 'the next M6 opens it again');
  const en = JSON.parse(read('app/i18n/ui.en.json')).toolChange;
  assert.ok(en.title && en.body && en.resume && en.close);
  assert.match(read('app/index.html'), /<script type="text\/javascript" src="js\/tool-change-card\.js"><\/script>/);
});
