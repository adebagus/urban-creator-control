// C11 (2.1.0): input indicators on the main page, ioSender style - one compact
// row in the right panel under ATC / TLS / TCZ: X Y Z A/Y2 PROBE E-STOP.
// Source: Pn: in the status report (no extra commands).
//  - grey = off; a limit or the E-stop red while its pin is active; PROBE
//    yellow while touched;
//  - Mythos E-stop (PB5, Pn:R): red while held. Released, the board stays in
//    Alarm (ALARM:3 + [MSG:E-stop active], GRBL_Mythos RELEASE_51.md) until
//    $X / $H succeeds - shown as "locked" until the board leaves Alarm;
//  - E-STOP label only on Mythos (RESET otherwise); A/Y2 label from $309.
// Plus (item 2 follow-up): after "$309=v" is answered ok, "$309 berubah -
// Restart controller untuk menerapkan" by the A DRO until the reset banner.
// The firmware prints "[MSG:$309: reset to apply]" before that ok exactly when
// v differs from the ACTIVE mode (settings.c: v != sys_dy), so that message
// decides - setting the active value back clears the note.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createSim, SRC } = require('./helpers/serial-sim');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// ---------- server: E-stop latch ----------

const STATUS = (state, pn) => '<' + state + '|MPos:0.000,0.000,0.000|FS:0,0' + (pn ? '|Pn:' + pn : '') + '>';

test('E-stop: [MSG:E-stop active] latches; held (Pn:R) and released it stays latched while the board is in Alarm', () => {
  const sim = createSim();
  sim.rx('ALARM:3');
  sim.rx('[MSG:E-stop active]');
  assert.equal(sim.ctx.status.machine.estopLatched, true);
  sim.rx(STATUS('Alarm', 'R'));
  assert.equal(sim.ctx.status.machine.estopLatched, true, 'held');
  sim.rx(STATUS('Alarm'));
  assert.equal(sim.ctx.status.machine.estopLatched, true, 'released, not yet unlocked');
});

test('E-stop: $X while held is refused ([MSG:E-stop active] + error:9) - still latched', () => {
  const sim = createSim();
  sim.rx('ALARM:3');
  sim.rx('[MSG:E-stop active]');
  sim.grbl.alarm = true;
  sim.grbl.on(/^\$X$/, ['[MSG:E-stop active]', 'error:9']);
  sim.type('$X');
  sim.grbl.answer();
  sim.rx(STATUS('Alarm', 'R'));
  assert.equal(sim.ctx.status.machine.estopLatched, true);
});

test('E-stop: $X accepted after release -> unlocked; the next Idle report agrees', () => {
  const sim = createSim();
  sim.rx('ALARM:3');
  sim.rx('[MSG:E-stop active]');
  sim.rx(STATUS('Alarm'));
  sim.grbl.alarm = true;
  sim.type('$X');
  sim.grbl.answer();
  assert.equal(sim.ctx.status.machine.estopLatched, false, '[MSG:Caution: Unlocked]');
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.machine.estopLatched, false);
});

test('E-stop: $H succeeding (the board leaves Alarm) clears the latch', () => {
  const sim = createSim();
  sim.rx('ALARM:3');
  sim.rx('[MSG:E-stop active]');
  sim.rx(STATUS('Alarm'));
  sim.rx(STATUS('Idle'));
  assert.equal(sim.ctx.status.machine.estopLatched, false);
});

test('E-stop: another ALARM:3 (a reset in motion, no E-stop message) does not latch', () => {
  const sim = createSim();
  sim.rx('ALARM:3');
  sim.rx(STATUS('Alarm'));
  assert.ok(!sim.ctx.status.machine.estopLatched);
});

// ---------- server: $309 waits for a reset ----------

// The firmware's $309 rule (settings.c): MSG when the new value differs from
// the active mode; the active mode changes only at reset.
function mythos309(sim) {
  const board = { active: 0, stored: 0 };
  sim.grbl.on(/^\$309=/, (line) => {
    const v = parseInt(line.split('=')[1], 10);
    board.stored = v;
    return v !== board.active ? ['[MSG:$309: reset to apply]', 'ok'] : ['ok'];
  });
  return board;
}

test('$309: changed -> pending until the reset banner; the banner clears it', () => {
  const sim = createSim();
  const board = mythos309(sim);
  sim.type('$309=1');
  sim.grbl.answer();
  assert.equal(sim.ctx.status.machine.pendingReset309, true);
  sim.restart();
  board.active = board.stored;
  sim.grbl.answer(); // the banner
  assert.equal(sim.ctx.status.machine.pendingReset309, false);
});

test('$309: set back to the active value before a reset -> no longer pending', () => {
  const sim = createSim();
  mythos309(sim);
  sim.type('$309=1');
  sim.grbl.answer();
  assert.equal(sim.ctx.status.machine.pendingReset309, true);
  sim.type('$309=0');
  sim.grbl.answer();
  assert.equal(sim.ctx.status.machine.pendingReset309, false);
});

test('$309: written with the value already active (4A-AS, $309=1) -> nothing pending', () => {
  const sim = createSim();
  const board = mythos309(sim);
  board.active = 1;
  sim.type('$309=1');
  sim.grbl.answer();
  assert.ok(!sim.ctx.status.machine.pendingReset309);
});

test('$309: an unrelated setting after the message does not inherit it', () => {
  const sim = createSim();
  mythos309(sim);
  sim.type('$309=1');
  sim.grbl.answer();
  sim.type('$309=0'); // back: no message
  sim.grbl.answer();
  sim.type('$110=5000');
  sim.grbl.answer();
  assert.equal(sim.ctx.status.machine.pendingReset309, false);
});

test('status struct and stopPort: estopLatched / pendingReset309 exist and are cleared on disconnect', () => {
  const machine = SRC.slice(SRC.indexOf('  machine: {\n    name: \'\','), SRC.indexOf('overrides: {'));
  assert.match(machine, /estopLatched: false,/);
  assert.match(machine, /pendingReset309: false,/);
  const s = SRC.indexOf('function stopPort(');
  const stopPort = SRC.slice(s, s + 3000);
  assert.match(stopPort, /status\.machine\.estopLatched = false;/);
  assert.match(stopPort, /status\.machine\.pendingReset309 = false;/);
});

// ---------- client ----------

function makeDom() {
  const els = {};
  const el = (sel) => {
    if (!els[sel]) els[sel] = { attrs: {}, classes: new Set(), shown: undefined, text: undefined, html: undefined, htmlCalls: 0 };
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
          case 'show': return () => { e.shown = true; return api; };
          case 'hide': return () => { e.shown = false; return api; };
          case 'toggle': return (on) => { e.shown = !!on; return api; };
          case 'addClass': return (c) => { e.classes.add(c); return api; };
          case 'removeClass': return (c) => { e.classes.delete(c); return api; };
          case 'toggleClass': return (c, on) => { if (on) e.classes.add(c); else e.classes.delete(c); return api; };
          case 'text': return (t) => { if (t === undefined) return e.text; e.text = t; return api; };
          case 'html': return (t) => { if (t === undefined) return e.html; e.html = t; e.htmlCalls++; return api; };
          default: return () => api;
        }
      },
    });
    return api;
  }
  return { $: wrap, el };
}

function load(params) {
  const dom = makeDom();
  const ctx = { $: dom.$, console: { log() {} }, grblParams: params || {}, laststatus: null };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/mythos.js'), ctx);
  vm.runInContext(read('app/js/pin-indicators.js'), ctx);
  return { ctx, dom };
}

const MYTHOS = { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f', date: '20261126', build: '53AS', axes: '4A-AS' };
const PLAIN = { type: 'grbl', platform: 'gnea', variant: '', version: '1.1h', date: '20190825', build: '', axes: '' };
const st = (fw, inputs, extra) => ({ comms: { connectionStatus: 2 }, machine: Object.assign({ firmware: fw, inputs: inputs || [], has4thAxis: true, estopLatched: false }, extra || {}) });
const view = (list) => list.map((p) => p.label + ':' + p.state).join(' ');

test('C11: Mythos, $309=1 - X Y Z Y2 PROBE E-STOP, all off', () => {
  const { ctx } = load({ $309: '1' });
  assert.equal(view(ctx.pinIndicatorStates(st(MYTHOS))), 'X:off Y:off Z:off Y2:off PROBE:off E-STOP:off');
});

test('C11: limits red, probe its own colour, E-stop red while Pn:R', () => {
  const { ctx } = load({ $309: '1' });
  assert.equal(view(ctx.pinIndicatorStates(st(MYTHOS, ['X', 'A', 'P', 'R']))), 'X:on Y:off Z:off Y2:on PROBE:probe E-STOP:on');
});

test('C11: E-stop released but not unlocked -> locked; unlocked -> off', () => {
  const { ctx } = load({ $309: '1' });
  const locked = ctx.pinIndicatorStates(st(MYTHOS, [], { estopLatched: true })).find((p) => p.pin === 'R');
  assert.equal(locked.state, 'locked');
  assert.match(locked.title, /\$X/);
  assert.match(locked.title, /\$H/);
  // still held: red wins over locked
  assert.equal(ctx.pinIndicatorStates(st(MYTHOS, ['R'], { estopLatched: true })).find((p) => p.pin === 'R').state, 'on');
  assert.equal(ctx.pinIndicatorStates(st(MYTHOS, [], { estopLatched: false })).find((p) => p.pin === 'R').state, 'off');
});

test('C11: $309=0 -> the 4th chip is A; 3-axis board -> no A chip', () => {
  const { ctx } = load({ $309: '0' });
  assert.equal(view(ctx.pinIndicatorStates(st(MYTHOS, ['A']))), 'X:off Y:off Z:off A:on PROBE:off E-STOP:off');
  assert.equal(view(ctx.pinIndicatorStates(st(MYTHOS, [], { has4thAxis: false }))), 'X:off Y:off Z:off PROBE:off E-STOP:off');
});

test('C11: other firmware - RESET instead of E-STOP, never "locked"', () => {
  const { ctx } = load({ $309: '1' });
  assert.equal(view(ctx.pinIndicatorStates(st(PLAIN, ['R'], { has4thAxis: false, estopLatched: true }))), 'X:off Y:off Z:off PROBE:off RESET:on');
  assert.equal(ctx.pinIndicatorStates(st(PLAIN, [], { has4thAxis: false, estopLatched: true })).find((p) => p.pin === 'R').state, 'off');
});

test('C11: every chip has a tooltip naming its pin', () => {
  const { ctx } = load({ $309: '1' });
  for (const p of ctx.pinIndicatorStates(st(MYTHOS))) assert.match(p.title, new RegExp('Pn:' + p.pin), p.label);
});

test('C11: render - one span per chip with its state class; the DOM is touched only on change; offline dims the row', () => {
  const { ctx, dom } = load({ $309: '1' });
  ctx.applyPinIndicators(st(MYTHOS, ['Y']));
  const html = dom.el('#pinIndicators').html;
  assert.equal((html.match(/<span class="pin-ind /g) || []).length, 6);
  assert.match(html, /<span class="pin-ind pin-on" title="Limit Y1 \(Pn:Y\)">Y<\/span>/);
  ctx.applyPinIndicators(st(MYTHOS, ['Y']));
  assert.equal(dom.el('#pinIndicators').htmlCalls, 1);
  ctx.applyPinIndicators(st(MYTHOS, ['Y'], {}));
  assert.equal(dom.el('#pinIndicators').classes.has('pin-ind-offline'), false);
  const off = st(MYTHOS);
  off.comms.connectionStatus = 0;
  ctx.applyPinIndicators(off);
  assert.equal(dom.el('#pinIndicators').classes.has('pin-ind-offline'), true);
});

test('$309 note: shown by the A DRO while pendingReset309, on Mythos only', () => {
  const { ctx, dom } = load({ $309: '1' });
  ctx.applyMythosMode(st(MYTHOS, [], { pendingReset309: true }));
  assert.equal(dom.el('#mythos309PendingRow').shown, true);
  ctx.applyMythosMode(st(MYTHOS, [], { pendingReset309: false }));
  assert.equal(dom.el('#mythos309PendingRow').shown, false);
  ctx.applyMythosMode(st(PLAIN, [], { pendingReset309: true }));
  assert.equal(dom.el('#mythos309PendingRow').shown, false);
});

test('wiring: index.html has the row under ATC/TLS/TCZ and the $309 note; websocket.js renders per status', () => {
  const html = read('app/index.html');
  const atc = html.indexOf('id="atcTlsTczRow"');
  const row = html.indexOf('id="pinIndicators"');
  assert.ok(atc !== -1 && row > atc, 'indicator row after the ATC/TLS/TCZ row');
  // C5: the right column (#c5colB), not under the DRO / 3D view
  assert.ok(row > html.indexOf('id="c5colB"') && html.indexOf('id="c5colB"') > html.indexOf('id="c5right"'), 'still in the right panel, not under the DRO / 3D view');
  assert.match(html, /id="mythos309PendingRow"[\s\S]{0,400}\$309 berubah — Restart controller untuk menerapkan/);
  const scripts = [...html.matchAll(/src="js\/([a-z-]+)\.js"/g)].map((m) => m[1]);
  assert.ok(scripts.indexOf('pin-indicators') > scripts.indexOf('mythos'), 'pin-indicators.js after mythos.js');
  assert.match(read('app/js/websocket.js'), /applyPinIndicators\(status\)/);
  // a $$ line with $309 changes the 4th chip at once, like the A DRO label
  const gs = read('app/js/grbl-settings.js');
  const settings = gs.slice(gs.indexOf('function grblSettings('), gs.indexOf("if (grblParams['$22'] > 0) {", gs.indexOf('function grblSettings(')));
  assert.match(settings, /applyPinIndicators\(laststatus\)/);
  assert.match(read('app/css/main.css'), /\.pin-ind\.pin-on\s*\{/);
});

// C10 review: the 4th chip and the A DRO come from the same $309 and change
// together - c10-menu.png showed "A" on the chip next to "A = Y2 (auto-square)"
// (the chip waited for the next status report). The REAL grblSettings() (what
// every $$ line and every accepted "$309=" goes through) with mythos.js and
// pin-indicators.js, no status report in between.
test('a $$ line $309=1 -> chip Y2 and DRO "A = Y2" together; $309=0 -> A and the DRO back, together', () => {
  const dom = makeDom();
  const ctx = {
    $: dom.$, jQuery: dom.$, console: { log() {} }, setTimeout, clearTimeout,
    grblParams: {},
    laststatus: st(MYTHOS, []),
    localStorage: { getItem: () => null }, jogOverride() {}, updateToolOnSValues() {},
    document: { getElementById: () => null },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/grbl-settings.js'), ctx);
  vm.runInContext(read('app/js/mythos.js'), ctx);
  vm.runInContext(read('app/js/pin-indicators.js'), ctx);
  const chips = () => (dom.el('#pinIndicators').html || '').match(/>([A-Z0-9-]+)<\/span>/g).map((s) => s.slice(1, -7));
  ctx.grblSettings('$309=0');
  assert.deepEqual(chips(), ['X', 'Y', 'Z', 'A', 'PROBE', 'E-STOP']);
  assert.equal(dom.el('#aY2Label').shown, false);
  ctx.grblSettings('$309=1');
  assert.deepEqual(chips(), ['X', 'Y', 'Z', 'Y2', 'PROBE', 'E-STOP']);
  assert.equal(dom.el('#aY2Label').shown, true);
  ctx.grblSettings('$309=0');
  assert.equal(chips()[3], 'A');
  assert.equal(dom.el('#aY2Label').shown, false);
});

// C11 review: readable from 1-2 m - chips ~1.5x (28 px high, 13-14 px
// letters) and the row as wide as the ATC/TLS/TCZ row (its column).
test('C11 size: the row fills the column (flex), chips 28 px high with 13-14 px bold letters', () => {
  const css = read('app/css/main.css');
  const block = (sel) => {
    const m = css.match(new RegExp(sel.replace(/[.#]/g, '\\$&') + '\\s*\\{([^}]*)\\}'));
    assert.ok(m, sel);
    return m[1];
  };
  const row = block('#pinIndicators');
  assert.match(row, /display:\s*flex;/);
  assert.match(row, /width:\s*100%;/);
  const chip = block('.pin-ind');
  assert.match(chip, /flex:\s*1 1 auto;/);
  assert.match(chip, /height:\s*28px;/);
  const font = chip.match(/font:\s*bold (\d+)px/);
  assert.ok(font && +font[1] >= 13 && +font[1] <= 14, 'font 13-14 px');
});
