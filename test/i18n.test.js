// C9 (2.1.0): UI language - Indonesian by default, English as an option.
// The probe and steps/mm calibration wizards take their texts from
// app/i18n/wizards.<lang>.json (not from the code); a text missing in English
// is shown in Indonesian, never empty. The new drawings carry symbols only;
// their meaning is a legend under the picture, in the app language.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const ID = JSON.parse(read('app/i18n/wizards.id.json'));
const EN = JSON.parse(read('app/i18n/wizards.en.json'));

function loadI18n(lang, dicts) {
  const store = { uiLanguage: lang };
  const ctx = {
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    location: { reloads: 0, reload() { this.reloads++; } },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/i18n.js'), ctx);
  ctx.i18nDict.id.wizards = (dicts && dicts.id) || ID;
  ctx.i18nDict.en.wizards = (dicts && dicts.en) || EN;
  return { ctx, store };
}

function keysOf(o, prefix) {
  return Object.entries(o).flatMap(([k, v]) => (k === '_meta' ? [] : typeof v === 'object' ? keysOf(v, prefix + k + '.') : [prefix + k]));
}

test('default language is Indonesian; English only when chosen; anything else -> Indonesian', () => {
  assert.equal(loadI18n(null).ctx.i18nLang, 'id');
  assert.equal(loadI18n('en').ctx.i18nLang, 'en');
  assert.equal(loadI18n('fr').ctx.i18nLang, 'id');
});

test('t(): chosen language, else Indonesian (a missing English text), else the key; {vars} filled', () => {
  const { ctx } = loadI18n('en', { id: { a: { b: 'Satu {axis}', only: 'hanya ID' } }, en: { a: { b: 'One {axis}' } } });
  assert.equal(ctx.t('wizards:a.b', { axis: 'X' }), 'One X');
  assert.equal(ctx.t('wizards:a.only'), 'hanya ID', 'missing in English -> Indonesian, not empty');
  assert.equal(ctx.t('wizards:a.none'), 'wizards:a.none', 'missing everywhere -> the key, visible');
  const id = loadI18n('id', { id: { a: { b: 'Satu {axis}' } }, en: {} }).ctx;
  assert.equal(id.t('wizards:a.b', { axis: 'Y' }), 'Satu Y');
});

test('choosing a language stores it (the key settings-help.js reads too) and reloads', () => {
  const { ctx, store } = loadI18n('id');
  ctx.i18nSetLang('en');
  assert.equal(store.uiLanguage, 'en');
  assert.equal(ctx.location.reloads, 1);
  ctx.i18nSetLang('xx');
  assert.equal(store.uiLanguage, 'en', 'unknown language ignored');
  assert.match(read('app/js/settings-help.js'), /localStorage\.getItem\('uiLanguage'\)/);
});

test('wizards.en.json has no keys Indonesian lacks; every key the UI uses exists in Indonesian', () => {
  const idKeys = new Set(keysOf(ID, ''));
  for (const k of keysOf(EN, '')) assert.ok(idKeys.has(k), 'en-only key ' + k);
  const used = new Set();
  const html = read('app/index.html');
  for (const m of html.matchAll(/data-i18n(?:-html|-title|-placeholder|-prepend)?="wizards:([^"]+)"/g)) used.add(m[1]);
  for (const f of ['app/wizards/probe/probev2.js', 'app/wizards/calibration/calibrate-axis.js']) {
    for (const m of read(f).matchAll(/t\('wizards:([^']+)'/g)) if (!m[1].endsWith('.')) used.add(m[1]); // not k()'s prefix
  }
  for (const m of read('app/wizards/calibration/calibrate-axis.js').matchAll(/k\('([^']+)'\)/g)) used.add('calibrate.' + m[1]);
  assert.ok(used.size > 50, 'found the keys in use: ' + used.size);
  for (const k of used) assert.ok(idKeys.has(k), 'used but missing in wizards.id.json: ' + k);
  // and English covers them today (the fallback is a safety net, not the plan)
  const enKeys = new Set(keysOf(EN, ''));
  for (const k of used) assert.ok(enKeys.has(k), 'missing in wizards.en.json: ' + k);
});

test('the probe dialogs have no hard-coded English sentences left', () => {
  const html = read('app/index.html');
  for (const [start, end] of [['id="xyzProbeWindow"', '<!-- End XYZ Probe -->'], ['id="editCustomProbeDialog"', '<!-- End Edit Custom Probe -->']]) {
    let part = html.slice(html.indexOf('>', html.indexOf(start)) + 1, html.indexOf(end));
    part = part.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<style[\s\S]*?<\/style>/g, '').replace(/="[^"]*"/g, '=""') // attribute values may hold markup
      .replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&middot;/g, ' ');
    const words = part.split(/\s+/).filter((w) => /[a-z]{2,}/i.test(w));
    // what may stay: units and the option values of the unit select
    const left = words.filter((w) => !/^(mm|inch|\d+)$/i.test(w));
    assert.deepEqual(left, [], start);
  }
  // nor in the code that rewrites the buttons (found live: "Confirm Probe Position" came back)
  const probe = read('app/wizards/probe/probev2.js');
  assert.ok(!/innerHTML = "(Confirm Probe Position|Touched)"/.test(probe));
  assert.match(probe, /\$\('#confirmNewProbeBtn'\)\.text\(t\('wizards:probe\.touched'\)\)/);
});

function loadCalibration(lang) {
  const { ctx } = loadI18n(lang);
  vm.runInContext(read('app/js/illustrations.js'), ctx);
  vm.runInContext(read('app/wizards/calibration/calibrate-axis.js'), ctx);
  return ctx;
}

test('calibration: one wizard for X/Y/Z, Indonesian by default, English when chosen', () => {
  const id = loadCalibration('id');
  const x = id.calTemplate('x');
  assert.match(x, /Langkah 1: Tandai posisi awal/);
  assert.match(x, /jog sumbu X sampai dekat posisi X-/);
  assert.match(x, /img\/illustrations\/calibrate\/x1\.svg/);
  assert.match(x, /class="illustration-legend"><b>1<\/b>, <b>2<\/b> = tanda di mesin/);
  const en = loadCalibration('en').calTemplate('y');
  assert.match(en, /Step 1: Mark the start position/);
  assert.match(en, /Move Y\+ <span class="calMoveDist">100<\/span> mm/);
});

test('calibration: Z moves Z+ 50 mm (the old Z copy said "Y+ direction"); settings $100/$101/$102; same formula', () => {
  const c = loadCalibration('en');
  const z = c.calTemplate('z');
  assert.match(z, /move the Z axis in the Z\+ direction/);
  assert.ok(!/Y\+/.test(z), 'no Y+ in the Z wizard');
  assert.match(z, /value="50"/);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(c.CAL_AXES).map(([a, v]) => [a, v.setting]))), JSON.stringify({ x: '$100', y: '$101', z: '$102' }));
  assert.equal(c.calNewSteps(400, 100, 98), '408.16');
  const src = read('app/wizards/calibration/calibrate-axis.js');
  assert.match(src, /sendGcode\(c\.setting \+ '=' \+ newsteps\)/);
  assert.match(src, /autoBackup\('Calibrated ' \+ calAxis\.toUpperCase\(\)\)/);
  for (const a of ['x', 'y', 'z']) assert.match(src, new RegExp('function ' + a + 'stepscalibrate\\(\\) \\{\\n  openAxisCalibration\\(\'' + a + '\'\\);'));
  for (const a of ['x', 'y', 'z']) assert.ok(!fs.existsSync(path.join(ROOT, 'app/wizards/calibration/calibrate-' + a + '.js')));
});

test('wiring: i18n.js loads before the wizards; the language menu offers both languages', () => {
  const html = read('app/index.html');
  const scripts = [...html.matchAll(/src="((?:js|wizards)\/[^"]+\.js)"/g)].map((m) => m[1]);
  assert.ok(scripts.indexOf('js/i18n.js') !== -1);
  assert.ok(scripts.indexOf('js/i18n.js') < scripts.indexOf('wizards/calibration/calibrate-axis.js'));
  assert.ok(scripts.indexOf('js/i18n.js') < scripts.indexOf('wizards/probe/probev2.js'));
  assert.match(html, /<li class="i18n-lang-item" data-lang="id" onclick="i18nSetLang\('id'\)">/);
  assert.match(html, /<li class="i18n-lang-item" data-lang="en" onclick="i18nSetLang\('en'\)">/);
  assert.match(html, /class="illustration-legend"[^>]*data-i18n-html="wizards:probe\.legend_html"/);
});
