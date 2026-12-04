// bench Des 2026 (10): GRBL SETTINGS - an "Info" button under the parameter
// name (was a small (i) next to the $ key), same help dialog (calculator
// included); no help -> no button. The help text is complete for every setting
// the UC-100 Mythos v53 prints in $$ (3A, 4A, 4A-AS), in id and en, from the
// firmware source (report.c / settings.c / defaults.h). grblHAL: a setting
// without written help shows the controller's own $ES description.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const exists = (f) => fs.existsSync(path.join(__dirname, '..', f));
const ID = JSON.parse(read('app/settings-help.id.json'));

// The $$ of GRBL Mythos v53 (report_grbl_settings, in its order) - 3A has
// X/Y/Z, 4A adds the A axis ($103/$113/$123/$133); 4A-AS adds $309/$319/$329.
const MYTHOS_SETTINGS = [0, 29, 1, 2, 3, 4, 5, 6, 16, 394, 341, 342, 343, 344, 345, 347, 10, 11, 12, 13,
  20, 21, 22, 23, 24, 25, 26, 27, 30, 31, 32, 44, 45, 46,
  100, 101, 102, 103, 110, 111, 112, 113, 120, 121, 122, 123, 130, 131, 132, 133, 309, 319, 329];

function load(extra) {
  const ctx = Object.assign({ console: { log() {} } }, extra || {});
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js'), ctx);
  vm.runInContext(read('app/js/settings-help.js'), ctx);
  return ctx;
}

// ---------- the text ----------

test('every setting Mythos prints in $$ (3A, 4A, 4A-AS) has help, in id and in en', () => {
  assert.ok(exists('app/settings-help.en.json'), 'settings-help.en.json exists');
  const EN = JSON.parse(read('app/settings-help.en.json'));
  for (const n of MYTHOS_SETTINGS) {
    for (const [lang, data] of [['id', ID], ['en', EN]]) {
      const h = data.settings['$' + n];
      assert.ok(h, lang + ' $' + n);
      for (const f of ['ringkas', 'penjelasan', 'satuan']) assert.ok(typeof h[f] === 'string' && h[f].length > 0, lang + ' $' + n + ' ' + f);
      assert.ok(Array.isArray(h.saran) && h.saran.length > 0, lang + ' $' + n + ' saran');
      assert.ok(typeof h.jika_terlalu_besar === 'string' && typeof h.jika_terlalu_kecil === 'string', lang + ' $' + n);
    }
  }
});

test('en is the same help as id: same keys, ranges, calculators, khusus_mythos, number of suggestions', () => {
  const EN = JSON.parse(read('app/settings-help.en.json'));
  assert.deepEqual(Object.keys(EN.settings), Object.keys(ID.settings));
  assert.deepEqual(Object.keys(EN.kalkulator).sort(), Object.keys(ID.kalkulator).sort());
  for (const k of Object.keys(ID.settings)) {
    const a = ID.settings[k];
    const b = EN.settings[k];
    assert.deepEqual(b.rentang_wajar, a.rentang_wajar, k);
    assert.equal(b.kalkulator, a.kalkulator, k);
    assert.equal(b.khusus_mythos, a.khusus_mythos, k);
    assert.equal(b.saran.length, a.saran.length, k);
    assert.notEqual(b.ringkas, a.ringkas, k + ' translated');
  }
});

test('the new Mythos entries follow the firmware source (defaults.h / settings.c)', () => {
  const s = ID.settings;
  // $16 spindle PWM invert, default 0, 0/1
  assert.deepEqual(s.$16.rentang_wajar, [0, 1]);
  assert.ok(s.$16.saran.includes('Default firmware: 0'));
  // $44-$46 homing passes: default 4 / 3 / 0, X/Y/Z bits only (A has no switch)
  for (const k of ['$44', '$45', '$46']) {
    assert.deepEqual(s[k].rentang_wajar, [0, 7], k);
    assert.equal(s[k].kalkulator, 'mask_axis', k);
    assert.match(s[k].saran[0], /\$44=4 .*\$45=3 .*\$46=0/, k);
    assert.ok(s[k].khusus_mythos, k);
  }
  // $342-$345 tool change ($341=3): defaults 30 mm, 25 / 200 / 100 mm/min; the
  // firmware only refuses <= 0, so no range is invented
  const def = { $342: 'Default firmware: 30', $343: 'Default firmware: 25', $344: 'Default firmware: 200 (profil pabrik)', $345: 'Default firmware: 100' };
  for (const [k, d] of Object.entries(def)) {
    assert.equal(s[k].saran[0], d, k);
    assert.equal(s[k].rentang_wajar, null, k);
    assert.match(s[k].ringkas, /\$341=3/, k);
  }
  assert.equal(s.$342.satuan, 'mm');
  for (const k of ['$343', '$344', '$345']) assert.equal(s[k].satuan, 'mm/menit', k);
  // $341: 1 is the MANUAL pause (report.c), 3 the automatic toolsetter; 2 refused
  assert.match(s.$341.penjelasan, /1: M6 menjeda untuk ganti bit manual/);
  assert.match(s.$341.penjelasan, /3: ganti tool otomatis/);
  assert.match(s.$341.penjelasan, /Nilai 2 ditolak/);
  assert.doesNotMatch(s.$341.penjelasan, /1 dan 3: mode tool change otomatis/);
});

test('the help UI labels exist in en for every id label', () => {
  const c = load();
  const idKeys = Object.keys(c.SETTINGS_HELP_UI.id);
  assert.ok(c.SETTINGS_HELP_UI.en, 'en labels');
  assert.deepEqual(Object.keys(c.SETTINGS_HELP_UI.en).sort(), idKeys.sort());
  assert.equal(c.SETTINGS_HELP_UI.id.info, 'Info');
  assert.equal(c.SETTINGS_HELP_UI.en.info, 'Info');
  c.settingsHelpLang = 'en';
  assert.equal(c.settingsHelpUi('close'), 'Close');
});

// ---------- the Info button ----------

// A tiny DOM for the settings table: Metro's hidden service cell, then Key,
// Parameter, Value, Utility.
function fakeTable(rows) {
  const cells = {};
  const tr = {};
  for (const [n, name] of rows) {
    const list = ['', '$' + n, name, '', ''].map((text, i) => ({ text, html: '', idx: i, n }));
    cells[n] = list;
    tr[n] = { n };
  }
  const wrap = (arr) => {
    const api = {
      length: arr.length,
      first() { return wrap(arr.slice(0, 1)); },
      filter(fn) { return wrap(arr.filter((c) => fn.call(c))); },
      children() { return wrap(cells[arr[0].n]); },
      next() { const c = arr[0]; return wrap(c && cells[c.n][c.idx + 1] ? [cells[c.n][c.idx + 1]] : []); },
      text() { return arr.map((c) => c.text).join(''); },
      find(sel) {
        return { remove() { if (sel === '.settings-help-info-wrap') arr.forEach((c) => { c.html = c.html.replace(/<div class="settings-help-info-wrap">.*?<\/button><\/div>/g, ''); }); } };
      },
      append(h) { arr.forEach((c) => { c.html += h; }); return api; },
      closest() { return wrap(arr.length ? [tr[arr[0].n]] : []); },
      toggleClass() { return api; },
      val() { return ''; },
    };
    return api;
  };
  const $ = (sel) => {
    if (sel && typeof sel === 'object') return wrap([sel]);
    if (sel === '#grblSettingsTable') return { length: 1 };
    const m = /^#val-(\d+)-input$/.exec(sel);
    if (m && cells[m[1]]) {
      const input = { n: m[1] };
      const w = wrap([input]);
      w.closest = () => {
        const row = wrap([tr[m[1]]]);
        row.children = () => wrap(cells[m[1]]);
        return row;
      };
      w.val = () => '';
      w.toggleClass = () => w;
      return w;
    }
    return wrap([]);
  };
  return { $, cells };
}

test('Info sits UNDER the parameter name (its own line in the name cell); nothing next to the $ key', () => {
  const t = fakeTable([['100', 'X-axis travel resolution'], ['999', 'Some unknown setting']]);
  const c = load({ $: t.$ });
  c.settingsHelp = ID;
  c.decorateSettingsHelp();
  const key = t.cells['100'][1];
  const name = t.cells['100'][2];
  assert.equal(key.html, '', 'the key cell stays "$100"');
  assert.match(name.html, /^<div class="settings-help-info-wrap"><button type="button" class="settings-help-info" data-key="100" title="[^"]+">Info<\/button><\/div>$/);
  assert.doesNotMatch(name.html, /fa-info-circle|settings-help-icon/);
  assert.equal(t.cells['999'][2].html, '', 'no help -> no button');
  c.decorateSettingsHelp();
  assert.equal((name.html.match(/settings-help-info"/g) || []).length, 1, 'idempotent on a redraw');
});

test('Mythos-only help: the button only on Mythos; on grblHAL the controller\'s $ES text gives a button instead', () => {
  const rows = [['16', 'Spindle PWM invert'], ['341', 'Tool change mode'], ['400', 'Encoder']];
  // grblHAL (not Mythos), $ES describes $341 and $400 but not $16
  let t = fakeTable(rows);
  let c = load({ $: t.$, grblEnum: { settings: { 341: { id: 341, name: 'Tool change mode', type: 3, format: 'Normal,Manual touch off,Manual touch off @ G59.3,Automatic touch off,Ignore M6', min: '', max: '', unit: '' }, 400: { id: 400, name: 'Encoder mode', type: 3, format: 'Universal,Feed rate override', unit: '', min: '', max: '' } } } });
  c.settingsHelp = ID;
  c.decorateSettingsHelp();
  assert.equal(t.cells['16'][2].html, '', '$16 is Mythos-only and grblHAL said nothing: no button');
  assert.match(t.cells['341'][2].html, /data-key="341"/);
  assert.match(t.cells['400'][2].html, /data-key="400"/);
  assert.equal(c.settingsHelpKind('341', ID, false), 'controller');
  assert.equal(c.settingsHelpKind('100', ID, false), 'text');
  assert.equal(c.settingsHelpKind('16', ID, false), null);
  // Mythos: the written help; the $ES table is not Mythos's
  t = fakeTable(rows);
  c = load({ $: t.$, grblEnum: { settings: { 400: { id: 400, name: 'Encoder mode' } } }, isMythosFirmware: () => true, laststatus: { machine: { firmware: { variant: 'mythos' } } } });
  c.settingsHelp = ID;
  c.decorateSettingsHelp();
  assert.match(t.cells['16'][2].html, /data-key="16"/);
  assert.match(t.cells['341'][2].html, /data-key="341"/);
  assert.equal(t.cells['400'][2].html, '');
});

test('the grblHAL panel shows the controller\'s own words, escaped: name, unit, range, options, restart', () => {
  const c = load();
  c.grblEnumLabels = (f) => String(f).split(',').map((label, index) => ({ index, label: label.trim() })).filter((l) => l.label && l.label !== 'N/A');
  const html = c.settingsHelpControllerHtml({ name: 'Spindle <PWM> mode', unit: 'mm/min', type: 3, format: 'Off,On', min: '0', max: '1', reboot: true });
  assert.match(html, /Spindle &lt;PWM&gt; mode/);
  assert.match(html, /Keterangan dari controller \(\$ES\)/);
  assert.match(html, /Satuan:<\/b> mm\/min/);
  assert.match(html, /Rentang wajar:<\/b> 0 – 1/);
  assert.match(html, /<li>0 = Off<\/li><li>1 = On<\/li>/);
  assert.match(html, /Restart controller setelah menyimpan/);
  const bits = c.settingsHelpControllerHtml({ name: 'Invert', type: 2, format: 'X,Y,N/A,A', min: '', max: '' });
  assert.match(bits, /<li>bit 0 = X<\/li><li>bit 1 = Y<\/li><li>bit 3 = A<\/li>/);
  assert.doesNotMatch(bits, /Rentang/);
});

test('wiring: the click on Info opens the same help (with its calculator); the old (i) icon is gone', () => {
  const src = read('app/js/settings-help.js');
  assert.match(src, /\$\(document\)\.on\('click', '\.settings-help-info', function\(e\) \{\n\s+e\.preventDefault\(\);\n\s+e\.stopPropagation\(\);\n\s+openSettingsHelp\(String\(\$\(this\)\.data\('key'\)\)\);/);
  assert.doesNotMatch(src, /settings-help-icon|fa-info-circle/);
  // openSettingsHelp: the written help first (calculator and all), else the controller's
  const open = src.slice(src.indexOf('function openSettingsHelp('), src.indexOf('function settingsHelpControllerHtml('));
  assert.match(open, /if \(!h\) \{\n\s+var def = settingsHelpControllerDef\(n, mythos\);\n\s+if \(def\) openSettingsHelpController\(n, def\);\n\s+return;\n\s+\}/);
  assert.match(open, /if \(h\.kalkulator\) html \+= settingsHelpCalculatorHtml\(h, n\);/);
  // the Utility column's Kalkulator buttons keep opening it
  assert.match(read('app/js/grbl-settings-templates.js'), /openSettingsHelp\('100', true\)/);
});

test('looks: Info is a small text button with a tap-size floor, AA contrast in light and dark', () => {
  const css = read('app/css/main.css');
  assert.doesNotMatch(css, /\.settings-help-icon/);
  const rule = (sel) => { const i = css.indexOf(sel + ' {'); assert.notEqual(i, -1, sel); return css.slice(i, css.indexOf('}', i)); };
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const pair = (sel) => { const r = rule(sel); return [/[^-]color: (#[0-9a-f]{6})/i.exec(' ' + r)[1], /background-color: (#[0-9a-f]{6})/i.exec(r)[1]]; };
  for (const sel of ['.settings-help-info', '.settings-help-info:hover', 'body.theme_dark .settings-help-info', 'body.theme_dark .settings-help-info:hover']) {
    const [fg, bg] = pair(sel);
    assert.ok(contrast(fg, bg) >= 4.5, sel + ' ' + contrast(fg, bg).toFixed(2));
  }
  // found live: the calculator box stayed light grey under the dark theme's white text
  for (const sel of ['body.theme_dark .settings-help-calc', 'body.theme_dark .settings-help-calc-note']) {
    const [fg, bg] = pair(sel);
    assert.ok(contrast(fg, bg) >= 4.5, sel + ' ' + contrast(fg, bg).toFixed(2));
  }
  assert.match(rule('.settings-help-info'), /min-height: 24px/);
  assert.match(rule('.settings-help-info'), /font-size: 12px/);
});

// bench penutup Des 2026 (4): $341 took "Rentang wajar 0 – 3", but 2 is refused by the firmware
test('$341: the range reads "0, 1, 3 (2 ditolak)"; 2 gets the yellow warning; other entries unchanged', () => {
  const EN = JSON.parse(read('app/settings-help.en.json'));
  assert.equal(ID.settings.$341.rentang_teks, '0, 1, 3 (2 ditolak)');
  assert.equal(EN.settings.$341.rentang_teks, '0, 1, 3 (2 is refused)');
  assert.deepEqual(ID.settings.$341.nilai_ditolak, [2]);
  const c = load({ Metro: { dialog: { create(o) { c.__dlg = o; } } }, $: () => ({ length: 0, find() { return { length: 0 }; } }), isMythosFirmware: () => true, laststatus: { machine: { firmware: { variant: 'mythos' } } } });
  c.settingsHelp = ID;
  c.openSettingsHelp('341');
  assert.match(c.__dlg.content, /<b>Rentang wajar:<\/b> 0, 1, 3 \(2 ditolak\) <small/);
  assert.doesNotMatch(c.__dlg.content, /0 – 3/);
  const w = (v) => [...c.settingsHelpWarnings('341', v, ID, { isMythos: true })];
  assert.deepEqual(w('2'), ['Di luar rentang wajar (0, 1, 3 (2 ditolak))']);
  assert.deepEqual(w('4'), ['Di luar rentang wajar (0, 1, 3 (2 ditolak))']);
  assert.deepEqual(w('0'), []);
  assert.deepEqual(w('3'), []);
  // an ordinary entry still reads min – max with its unit
  assert.deepEqual([...c.settingsHelpWarnings('24', '5', ID, {})], ['Di luar rentang wajar (10 – 200 mm/menit)']);
});
