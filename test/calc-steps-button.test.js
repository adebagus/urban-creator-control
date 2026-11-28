// Bench 2.1.0 (UC-100) B11: the "Calc Steps" buttons in the Utility column of
// $100-$102 still opened the old OpenBuilds wizard (English, GT3 belts, old
// presets) - a second calculator next to the (i) help's own. Now the button
// ($100-$103) opens that setting's (i) dialog scrolled to its Kalkulator
// ($103, A in steps/degree: the steps_per_degree calculator), and the old
// wizard (wizards/calibration/calibrate.js) is gone - one calculator only.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

function templates() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('app/js/grbl-settings-templates.js').replace(/^(const|let) grblSettingsTemplate2/m, 'var grblSettingsTemplate2'), ctx);
  return ctx.grblSettingsTemplate2;
}

test('$100-$103: the Utility button opens the (i) help at its calculator; no old wizard call left', () => {
  const T = templates();
  for (const n of [100, 101, 102, 103]) {
    const u = T[n].utils;
    assert.ok(u.includes("onclick=\"openSettingsHelp('" + n + "', true)\""), '$' + n + ': ' + u);
    assert.ok(u.includes('data-i18n="ui:grblSettings.calcBtn"'), '$' + n + ' label translated');
    assert.ok(!/stepspermm\(\)|Calc<\/span>|Steps<\/span>/.test(u), '$' + n + ' old button');
  }
});

test('the help data: $100-$102 steps_per_mm, $103 steps_per_degree', () => {
  const h = JSON.parse(read('app/settings-help.id.json')).settings;
  for (const k of ['$100', '$101', '$102']) assert.equal(h[k].kalkulator, 'steps_per_mm');
  assert.equal(h.$103.kalkulator, 'steps_per_degree');
});

test('openSettingsHelp(n, true) scrolls its calculator into view and focuses its first field', () => {
  const src = read('app/js/settings-help.js');
  const a = src.indexOf('function openSettingsHelp(n, toCalc) {');
  assert.notEqual(a, -1);
  const body = src.slice(a, src.indexOf('\n}\n', a));
  assert.match(body, /if \(toCalc\) \{[\s\S]*scrollIntoView\(/);
  assert.match(body, /\.find\('input, select'\)\.first\(\)\.trigger\('focus'\)/);
});

test('the old steps/mm wizard is gone, with its strings; the table labels are translated after each draw', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'app/wizards/calibration/calibrate.js')));
  const html = read('app/index.html');
  assert.ok(!html.includes('wizards/calibration/calibrate.js"'));
  for (const f of ['app/index.html', 'app/js/grbl-settings.js', 'app/js/grbl-settings-templates.js', 'app/js/settings-help.js']) {
    const s = read(f);
    assert.ok(!/xstepspermm|ystepspermm|zstepspermm|grblcalctemplate|actuatorselect|processpreset/.test(s), f);
  }
  assert.match(read('app/js/grbl-settings.js'), /\$\('#grblconfig'\)\.append\(template\)\s*\n\s*if \(typeof applyI18n === 'function'\) applyI18n\('#grblconfig'\);/);
  for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).grblSettings.calcBtn, l);
});
