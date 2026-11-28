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
  const row = () => dom.el('#atcTlsTczRow').shown;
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
  // the indicator row is the next sibling and simply moves up (no space kept)
  const html = read('app/index.html');
  assert.ok(html.indexOf('id="atcTlsTczRow"') < html.indexOf('id="pinIndicators"'));
  assert.doesNotMatch(html.slice(html.indexOf('id="atcTlsTczRow"') - 200, html.indexOf('id="pinIndicators"')), /visibility:\s*hidden/);
});

test('Grbl Settings help on grblHAL: the Indonesian help of the standard $0-$133 stays, the Mythos-only entries do not show', () => {
  const ctx = { console: { log() {} } };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/settings-help.js'), ctx);
  const data = JSON.parse(read('app/settings-help.id.json'));
  const keys = Object.keys(data.settings);
  const mythosOnly = keys.filter((k) => data.settings[k].khusus_mythos);
  assert.deepEqual(mythosOnly.sort(), ['$29', '$309', '$319', '$329', '$341', '$347', '$394'].sort());
  for (const k of mythosOnly) {
    assert.equal(ctx.settingsHelpFor(k, data, false), null, k + ' hidden off Mythos');
    assert.ok(ctx.settingsHelpFor(k, data, true), k + ' shown on Mythos');
  }
  for (const k of keys.filter((k) => !data.settings[k].khusus_mythos)) {
    assert.ok(Number(k.slice(1)) <= 133, k + ' is a standard setting');
    assert.ok(ctx.settingsHelpFor(k, data, false), k + ' help on grblHAL / GRBL');
  }
});
