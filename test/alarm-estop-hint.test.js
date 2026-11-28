// Bench 2.1.0 (UC-100) #4: with the E-stop still pressed (Mythos Pn:R,
// grblHAL Pn:E) the Alarm dialog came back again and again with no word on
// why: Clear Alarm resets / unlocks, the board alarms again at once while the
// E-stop is held. Now the dialog says "Lepas E-stop dulu, baru Clear Alarm."
// while the input is active and Clear Alarm is disabled until it is released
// (live, from the status reports); a new alarm replaces the open dialog
// instead of stacking a second one. The dialog text is translated.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

const MYTHOS = { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f', date: '20261126', build: '53AS', axes: '4A-AS' };
const HAL = { type: 'grbl', platform: 'grblHAL', variant: '', version: '1.1f', date: '', build: '', axes: '' };
const PLAIN = { type: 'grbl', platform: 'gnea', variant: '', version: '1.1h', date: '', build: '', axes: '' };
const st = (fw, inputs) => ({ comms: { connectionStatus: 5 }, machine: { firmware: fw, inputs: inputs || [], has4thAxis: false, estopLatched: false } });

function load() {
  const calls = [];
  const $ = (sel) => ({
    toggle: (v) => calls.push([sel, 'toggle', v]),
    prop: (k, v) => calls.push([sel, 'prop', k, v]),
  });
  const ctx = { $, console: { log() {} }, grblParams: {}, laststatus: null };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/mythos.js'), ctx);
  vm.runInContext(read('app/js/pin-indicators.js'), ctx);
  return { ctx, calls };
}

test('estopHeld: Mythos Pn:R and grblHAL Pn:E are the E-stop; plain GRBL Pn:R is a reset button, not an E-stop', () => {
  const { ctx } = load();
  assert.equal(ctx.estopHeld(st(MYTHOS, ['R'])), true);
  assert.equal(ctx.estopHeld(st(MYTHOS, [])), false);
  assert.equal(ctx.estopHeld(st(HAL, ['E'])), true);
  assert.equal(ctx.estopHeld(st(HAL, ['R'])), false);
  assert.equal(ctx.estopHeld(st(PLAIN, ['R'])), false);
  assert.equal(ctx.estopHeld(null), false);
});

test('applyAlarmEstopHint: held -> hint shown, Clear Alarm disabled; released -> hint hidden, Clear Alarm enabled', () => {
  const { ctx, calls } = load();
  ctx.applyAlarmEstopHint(st(MYTHOS, ['R']));
  assert.deepEqual(calls.map((c) => c.join(' ')), ['.alarm-estop-hint toggle true', '.closeAlarmBtn prop disabled true']);
  calls.length = 0;
  ctx.applyAlarmEstopHint(st(MYTHOS, []));
  assert.deepEqual(calls.map((c) => c.join(' ')), ['.alarm-estop-hint toggle false', '.closeAlarmBtn prop disabled false']);
});

test('the Alarm dialog: hint element, translated texts, replaces an open alarm dialog, hint applied at once and on every status', () => {
  const ws = read('app/js/websocket.js');
  const a = ws.indexOf("socket.on('toastErrorAlarm'");
  const body = ws.slice(a, ws.indexOf("socket.on('toastError',", a));
  assert.match(body, /class="alarm-estop-hint"/);
  assert.match(body, /t\('ui:alarmDlg\.estopHint'\)/);
  assert.match(body, /t\('ui:alarmDlg\.title'\)/);
  assert.match(body, /t\('ui:alarmDlg\.clear'\)/);
  assert.match(body, /t\('ui:alarmDlg\.cancel'\)/);
  assert.match(body, /Metro\.dialog\.close\(alarmDialog\)/, 'the previous alarm dialog is closed first');
  assert.match(body, /typeof applyAlarmEstopHint === 'function'[^\n]*applyAlarmEstopHint\(laststatus\)/);
  assert.match(ws, /typeof applyAlarmEstopHint === 'function'\) \{\s*applyAlarmEstopHint\(status\);/);
  for (const l of ['id', 'en']) {
    const j = JSON.parse(read('app/i18n/ui.' + l + '.json'));
    for (const k of ['title', 'clear', 'cancel', 'estopHint']) assert.ok(j.alarmDlg && j.alarmDlg[k], l + ' alarmDlg.' + k);
  }
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).alarmDlg.estopHint, 'Lepas E-stop dulu, baru Clear Alarm.');
});
