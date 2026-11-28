// Bench 2.1.0 (after the bench, item 2): every number field takes a decimal
// comma or point (9,8 = 9.8; 6,35 = 6.35) - Indonesian keyboards and habits
// write a comma. A thousands-and-decimals mix (1.234,5 / 1,234.5) or more
// than one separator is refused with a clear message (never guessed). What
// goes to the controller (G-code, $N=) always has a point.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const N = require('../app/js/num.js');

test('ucParseNum: comma or point, sign, spaces around; one separator only', () => {
  for (const [v, n] of [['9,8', 9.8], ['9.8', 9.8], ['6,35', 6.35], ['6.35', 6.35], ['-1,5', -1.5], ['+2', 2], [' 25 ', 25], ['0', 0],
    [',5', 0.5], ['5,', 5], [12.5, 12.5], ['0,001', 0.001]]) {
    assert.equal(N.ucParseNum(v), n, JSON.stringify(v));
  }
  for (const v of ['1.234,5', '1,234.5', '1.2.3', '1,2,3', '1 234', 'abc', '9,8mm', '--1', '', null, undefined, ',', '.']) {
    assert.ok(Number.isNaN(N.ucParseNum(v)), JSON.stringify(v));
  }
});

test('ucNumCheck: says why - empty vs. a format it will not guess', () => {
  assert.deepEqual(N.ucNumCheck('9,8'), { ok: true, value: 9.8, text: '9.8', error: null });
  assert.equal(N.ucNumCheck('').error, 'empty');
  assert.equal(N.ucNumCheck('1.234,5').error, 'format');
  assert.equal(N.ucNumCheck('1,234.5').error, 'format');
  assert.equal(N.ucNumCheck('-0,25').text, '-0.25', 'the G-code form: a point');
  for (const l of ['id', 'en']) assert.match(JSON.parse(read('app/i18n/ui.' + l + '.json')).num.format, /\{v\}/);
});

test('ucSettingText: a Grbl setting with a comma becomes a point; anything without one is left exactly as typed (IP masks, strings)', () => {
  assert.deepEqual(N.ucSettingText('9,8'), { ok: true, text: '9.8' });
  assert.deepEqual(N.ucSettingText('400.5'), { ok: true, text: '400.5' });
  assert.deepEqual(N.ucSettingText('255.255.255.0'), { ok: true, text: '255.255.255.0' });
  assert.deepEqual(N.ucSettingText('1.234,5'), { ok: false, text: '1.234,5' });
});

test('Probe panel: "9,8" plate = 9.8 in the G10; a double format is an error, not a guess', () => {
  const PP = require('../app/js/probe-plan.js');
  const C = { maxDist: '25', seek: '150', slow: '25', pulloff: '2', safeZ: '5' };
  const v = PP.probeValidate('xyz', C, { plateZ: '9,8', wallX: '5,1', wallY: '4.9', toolDia: '6,35', corner: 'LF', moveOut: '10', dropXY: '6' });
  assert.ok(v.ok, JSON.stringify(v.errors));
  assert.equal(v.tab.plateZ, 9.8);
  assert.equal(v.tab.toolDia, 6.35);
  const plan = PP.probePlan('xyz', v.common, v.tab);
  const fin = PP.probeFinalLines(plan, { results: { x: { x: -100, y: 0, z: 0 }, y: { x: 0, y: -50, z: 0 }, z: { x: 0, y: 0, z: -20 } }, cur: { x: -100, y: -50, z: -20 } });
  assert.equal(fin[0], 'G10 L20 P0 X-8.275 Y-8.075 Z9.8', 'points only, the comma values applied');
  assert.ok(!fin.join(' ').includes(','));
  assert.equal(PP.probeValidate('z', C, { plate: '1.234,5' }).errors.plate, 'format');
  for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).probeP.err.format);
});

test('DRO entry (Enter / Shift+Enter): the typed value goes through droInputNum - a comma becomes a point, a bad one sends nothing', () => {
  const jog = read('app/js/jog.js');
  assert.ok(!/\$\("#[xyza]PosInput"\)\.val\(\)/.test(jog), 'no raw value into the G-code any more');
  for (const ax of ['x', 'y', 'z', 'a']) {
    assert.match(jog, new RegExp('\\$\\(this\\)\\.removeAttr\\("disabled"\\);\\s*var ' + ax + 'Val = droInputNum\\("#' + ax + 'PosInput"\\);\\s*if \\(' + ax + 'Val === null\\) return;'));
  }
  const ctx = { ucNumCheck: N.ucNumCheck, $: (s) => ({ val: () => ctx.fields[s] }), printLog() {}, t: (k) => k, warned: [], fields: { '#x': '12,5', '#y': '1.2.3' } };
  ctx.ucNumWarn = (v) => ctx.warned.push(v);
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js'), ctx);
  assert.equal(ctx.droInputNum('#x'), '12.5');
  assert.equal(ctx.droInputNum('#y'), null);
});

test('Grbl Settings save / change check, settings-help calculators, calibration and surfacing: all through the same parser', () => {
  const gs = read('app/js/grbl-settings.js');
  assert.match(gs, /var newText = ucSettingText\(newVal\);/);
  assert.match(gs, /toSaveCommands\.push\(key \+ '=' \+ newText\.text\);/);
  const sh = require('../app/js/settings-help.js');
  void sh;
  const shs = read('app/js/settings-help.js');
  assert.match(shs, /function calcStepsPerMm\(motorSteps, microstep, distPerRev\) \{\s*var v = ucParseNum\(motorSteps\) \* ucParseNum\(microstep\) \/ ucParseNum\(distPerRev\);/);
  assert.match(read('app/wizards/calibration/calibrate-axis.js'), /ucParseNum\(actual\)/);
  assert.doesNotMatch(read('app/wizards/calibration/calibrate-axis.js'), /type="number"/);
  assert.doesNotMatch(read('app/wizards/surfacing/surfacing.js'), /type="number"/);
  assert.match(read('app/wizards/surfacing/surfacing.js'), /surfaceDepth: ucParseNum\(\$\("#surfaceDepth"\)\.val\(\)\)/);
  // loaded first, on both pages
  for (const page of ['app/index.html', 'app/jog/index.html']) {
    const h = read(page);
    assert.ok(h.indexOf('js/num.js') !== -1 && h.indexOf('js/num.js') < h.indexOf('js/jog.js'), page);
  }
});
