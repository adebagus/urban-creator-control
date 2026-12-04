// Usulan UI 1 (Des 2026): the language at hand - two small buttons
// "Indonesia" / "English" on the top tab bar (next to Pengaturan Grbl /
// Troubleshooting), the active one highlighted. The Troubleshooting buttons
// stay (same function). Switching never touches the machine connection: the
// page reloads, the server keeps the port; the open file (name + editor text)
// comes back after the reload.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');
const CSS = read('app/css/refresh.css');

test('the tab bar carries "Indonesia" / "English" (the same i18n-lang-item buttons as Troubleshooting)', () => {
  const bar = HTML.slice(HTML.indexOf('<ul class="tabs-holder">'), HTML.indexOf('<div class="content-holder">'));
  assert.match(bar, /<div class="tabbar-extra" id="tabbarExtra">/);
  assert.match(bar, /<button type="button" class="tabbar-btn i18n-lang-item" data-lang="id" onclick="i18nSetLang\('id'\)"[^>]*>Indonesia<\/button>/);
  assert.match(bar, /<button type="button" class="tabbar-btn i18n-lang-item" data-lang="en" onclick="i18nSetLang\('en'\)"[^>]*>English<\/button>/);
  assert.match(bar, /data-i18n-title="ui:tabbar\.langTip"/);
  // Troubleshooting keeps its two
  assert.equal((HTML.match(/class="ribbon-button i18n-lang-item" data-lang="(id|en)"/g) || []).length, 2);
});

function i18nCtx(store, sess) {
  const emitted = [];
  const ctx = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    sessionStorage: { getItem: (k) => (k in sess ? sess[k] : null), setItem: (k, v) => { sess[k] = String(v); }, removeItem: (k) => { delete sess[k]; } },
    location: { reload() { ctx.reloaded = true; } },
    socket: { emit: (e) => emitted.push(e) },
    loadedFileName: 'tutup-kotak.nc',
    editor: { getValue: () => 'G0 X1\nG1 X2 F100\n' },
    emitted,
  };
  vm.createContext(ctx);
  const src = read('app/js/i18n.js');
  for (const fn of ['i18nSetLang', 'i18nKeepOpenFile']) {
    const a = src.indexOf('function ' + fn + '(');
    assert.notEqual(a, -1, fn);
    vm.runInContext(src.slice(a, src.indexOf('\n}\n', a) + 2), ctx);
  }
  vm.runInContext('var I18N_LANGS = { id: 1, en: 1 };', ctx);
  return ctx;
}

test('switching: stores the language, keeps the open file for the reload, sends nothing to the server', () => {
  const store = {}, sess = {};
  const c = i18nCtx(store, sess);
  c.i18nSetLang('en');
  assert.equal(store.uiLanguage, 'en');
  assert.equal(c.reloaded, true);
  assert.deepEqual(c.emitted, [], 'no closePort / nothing to the machine');
  const kept = JSON.parse(sess.i18nOpenFile);
  assert.equal(kept.name, 'tutup-kotak.nc');
  assert.equal(kept.text, 'G0 X1\nG1 X2 F100\n');
  // an unknown language: nothing at all
  const s2 = {}, ss2 = {};
  const d = i18nCtx(s2, ss2);
  d.i18nSetLang('xx');
  assert.equal(d.reloaded, undefined);
  assert.deepEqual(ss2, {});
});

test('after the reload: main.js restores the kept file (name + text) before the server copy, once', () => {
  const main = read('app/js/main.js');
  assert.match(main, /var kept = i18nTakeOpenFile\(\);\s*if \(kept\) \{/);
  assert.match(read('app/js/i18n.js'), /function i18nTakeOpenFile\(\) \{[\s\S]*?sessionStorage\.removeItem\('i18nOpenFile'\)/);
});

test('the server never closes the port when a page goes away (a reload is safe)', () => {
  const idx = read('index.js');
  const m = idx.match(/socket\.on\('disconnect', function\([^)]*\) \{[\s\S]*?\n {2}\}\);/g) || [];
  for (const h of m) assert.doesNotMatch(h, /stopPort|closePort|port\.close/);
  assert.doesNotMatch(read('app/js/i18n.js') + read('app/js/main.js'), /beforeunload|onunload/);
});

test('looks: small, the active one in a darker orange - AA contrast (4.5:1) in light and dark', () => {
  const rule = (sel) => { const i = CSS.indexOf(sel + ' {'); assert.notEqual(i, -1, sel); return CSS.slice(i, CSS.indexOf('}', i)); };
  const prop = (r, p) => (r.match(new RegExp('(?:^|[\\s;{])' + p + ':\\s*([^;!]+)')) || [])[1].trim();
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const on = rule('.tabbar-btn.toggle-btn-on');
  assert.ok(contrast(prop(on, 'color'), prop(on, 'background-color')) >= 4.5, 'active');
  const off = rule('.tabbar-btn');
  assert.match(prop(off, 'color'), /var\(--uc-text\)/);
  assert.match(prop(off, 'background-color'), /var\(--uc-soft\)/);
  // the tokens themselves: light and dark
  assert.ok(contrast('#2b2f33', '#f3f4f6') >= 4.5);
  assert.ok(contrast('#e6e8eb', '#2a2d31') >= 4.5);
  assert.match(rule('.tabbar-extra'), /position: absolute/);
});

test('texts in both languages', () => {
  for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).tabbar.langTip, l);
});
