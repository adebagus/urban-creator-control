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
  for (const f of ['app/wizards/calibration/calibrate-axis.js']) { // bench 2.1.0 C3: the probe wizard is gone (the Probe panel uses ui:probeP.*)
    for (const m of read(f).matchAll(/t\('wizards:([^']+)'/g)) if (!m[1].endsWith('.')) used.add(m[1]); // not k()'s prefix
  }
  for (const m of read('app/wizards/calibration/calibrate-axis.js').matchAll(/k\('([^']+)'\)/g)) used.add('calibrate.' + m[1]);
  assert.ok(used.size > 20, 'found the keys in use: ' + used.size);
  for (const k of used) assert.ok(idKeys.has(k), 'used but missing in wizards.id.json: ' + k);
  // and English covers them today (the fallback is a safety net, not the plan)
  const enKeys = new Set(keysOf(EN, ''));
  for (const k of used) assert.ok(enKeys.has(k), 'missing in wizards.en.json: ' + k);
});

test('the probe dialogs have no hard-coded English sentences left', () => {
  // bench 2.1.0 C3: the old probing wizard (xyzProbeWindow, editCustomProbeDialog,
  // probev2.js) is gone - one way to probe, the Probe panel (ui:probeP.*,
  // test/probe-panel-ui.test.js)
  const html = read('app/index.html');
  assert.ok(!html.includes('id="xyzProbeWindow"') && !html.includes('id="editCustomProbeDialog"'));
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'app', 'wizards', 'probe', 'probev2.js')));
  for (const [start, end] of []) {
    let part = html.slice(html.indexOf('>', html.indexOf(start)) + 1, html.indexOf(end));
    part = part.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<style[\s\S]*?<\/style>/g, '').replace(/="[^"]*"/g, '=""') // attribute values may hold markup
      .replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&middot;/g, ' ');
    const words = part.split(/\s+/).filter((w) => /[a-z]{2,}/i.test(w));
    // what may stay: units and the option values of the unit select
    const left = words.filter((w) => !/^(mm|inch|\d+)$/i.test(w));
    assert.deepEqual(left, [], start);
  }
});

function loadCalibration(lang) {
  const { ctx } = loadI18n(lang);
  vm.runInContext(read('app/js/illustrations.js'), ctx);
  vm.runInContext(read('app/js/num.js'), ctx); // bench 2.1.0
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

// ---------- tahap 2: the main window ----------
const UI_ID = JSON.parse(read('app/i18n/ui.id.json'));
const UI_EN = JSON.parse(read('app/i18n/ui.en.json'));

function uiLookup(dict, key) {
  return key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), dict);
}

// the main window and the phone jog page (C9: the same keys)
for (const [page, min] of [['app/index.html', 150], ['app/jog/index.html', 25]]) test(page + ': the Indonesian text is exactly ui.id.json (one source, no drift)', () => {
  const html = read(page);
  let n = 0;
  // the inner HTML of the element starting at `from` (nested tags of the same name counted)
  const innerOf = (tag, from) => {
    const open = new RegExp('<' + tag + '[\\s>]|</' + tag + '>', 'g');
    open.lastIndex = from;
    let depth = 0, m;
    const start = html.indexOf('>', from) + 1;
    while ((m = open.exec(html))) {
      if (m[0][1] === '/') { if (--depth === 0) return html.slice(start, m.index); } else depth++;
    }
    return null;
  };
  for (const m of html.matchAll(/<([a-z0-9]+)([^>]*?)\sdata-i18n(-html)?="ui:([^"]+)"([^>]*)>/g)) {
    const [, tag, before, isHtml, key, after] = m;
    const inner = innerOf(tag, m.index);
    const varsM = (before + after).match(/data-i18n-vars="([^"]*)"/);
    let expected = uiLookup(UI_ID, key);
    assert.equal(typeof expected, 'string', 'ui.id.json has ' + key);
    if (varsM) expected = expected.replace(/\{p\}/g, varsM[1]);
    if (!isHtml) expected = expected.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    assert.equal(inner.replace(/&amp;/g, '&').replace(/&lt;/g, '<'), expected.replace(/&amp;/g, '&').replace(/&lt;/g, '<'), key);
    n++;
  }
  for (const m of html.matchAll(/title="([^"]*)" data-i18n-title="ui:([^"]+)"/g)) {
    assert.equal(m[1], uiLookup(UI_ID, m[2]), m[2]);
    n++;
  }
  assert.ok(n > min, 'checked ' + n + ' texts');
});

test('main window: every ui: key used exists in Indonesian and English; English has no extra keys', () => {
  const idKeys = new Set(keysOf(UI_ID, ''));
  const enKeys = new Set(keysOf(UI_EN, ''));
  for (const k of enKeys) assert.ok(idKeys.has(k), 'en-only ' + k);
  const used = new Set();
  for (const page of ['app/index.html', 'app/jog/index.html']) {
    for (const m of read(page).matchAll(/data-i18n(?:-html|-title|-placeholder|-prepend)?="ui:([^"]+)"/g)) used.add(m[1]);
  }
  // every window script (C9: the console/log messages too)
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'app', 'js')).filter((n) => n.endsWith('.js'))) {
    for (const m of read('app/js/' + f).matchAll(/t\('ui:([^']+)'/g)) if (!m[1].endsWith('.')) used.add(m[1]); // a prefix: probe-panel.js probeT(), its keys checked in test/probe-panel-ui.test.js
  }
  assert.ok([...used].filter((k) => k.startsWith('log.')).length >= 30, 'the log messages are among them');
  for (const k of used) {
    assert.ok(idKeys.has(k), 'missing in ui.id.json: ' + k);
    assert.ok(enKeys.has(k), 'missing in ui.en.json: ' + k);
  }
});

test('the agreed glossary: CNC terms stay English, the agreed Indonesian wordings', () => {
  const g = (k) => uiLookup(UI_ID, k);
  assert.equal(g('estop.unlock'), 'Buka<br>Kunci');
  assert.equal(g('settings.unlock'), 'Buka Kunci');
  assert.equal(g('job.run'), 'Jalankan<br>Job');
  assert.equal(g('job.stop'), 'Hentikan<br>Job');
  assert.equal(g('job.fromLine'), 'Mulai dari<br>Baris');
  assert.equal(g('checkSize.caption'), 'Cek<br>Ukuran');
  assert.equal(g('control.homeAll'), 'Home<br>Semua');
  assert.equal(g('jog.continuous'), 'JOG KONTINU');
  assert.equal(g('tabs.macros'), 'Macro');
  // "Set Zero" is not translated ("setzero" labels untouched); Abort stays
  const html = read('app/index.html');
  // (exceptions: the user's own wordings in Pemulihan, Dec 2026 - the skip button
  // and, bench penutup (5), the manual way "Set nol manual (jog ke titik lama)")
  assert.ok(!/Set nol|set nol/i.test(JSON.stringify(UI_ID).replace('Saya sudah set nol sendiri', '').replace('Set nol manual (jog ke titik lama)', '') + html));
  assert.match(html, />setzero</);
  assert.match(html, /<span class="caption">Abort<\/span>/);
});

test('wiring: i18n.js loads before the wizards; the language menu offers both languages', () => {
  const html = read('app/index.html');
  const scripts = [...html.matchAll(/src="((?:js|wizards)\/[^"]+\.js)"/g)].map((m) => m[1]);
  assert.ok(scripts.indexOf('js/i18n.js') !== -1);
  // found live: theme.js sets its caption with t() while loading - i18n.js must come before every app script
  assert.equal(scripts.findIndex((s) => s.startsWith('js/')), scripts.indexOf('js/i18n.js'), 'i18n.js is the first app script');
  assert.ok(scripts.indexOf('js/i18n.js') < scripts.indexOf('wizards/calibration/calibrate-axis.js'));
  assert.ok(scripts.indexOf('js/i18n.js') < scripts.indexOf('js/probe-panel.js'));
  // after-bench 5: two buttons, no dropdown
  assert.match(html, /<button class="ribbon-button i18n-lang-item" data-lang="id" onclick="i18nSetLang\('id'\)"/);
  assert.match(html, /<button class="ribbon-button i18n-lang-item" data-lang="en" onclick="i18nSetLang\('en'\)"/);
});

test('phone jog page: no English UI text left (brand and glossary terms only)', () => {
  const html = read('app/jog/index.html').replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '');
  for (const gone of ['Waiting for USB', '> Disconnect<', 'Unlock\n', 'mm-mode', 'inch-mode', '>WORK<', 'Work Coord', 'Machine Coord',
    'Pre-Defined Position', 'CONTINUOUS JOG', 'Jog Rate', 'Not Connected', 'Job Queue', 'Flashes red']) {
    assert.ok(!html.includes(gone), gone);
  }
  assert.doesNotMatch(read('app/js/mobilejog.js'), /"Fullscreen View"|Would you like|caption: "(Yes|Cancel)"/);
});
