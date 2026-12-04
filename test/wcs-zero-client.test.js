// Pemulihan 2c (Dec 2026), the page side: Urungkan after a zero change,
// Troubleshooting > Riwayat Nol. v2.1.1 (5): Set Zero no longer asks while a
// note exists - the user is free to ignore the note; Urungkan is the net.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const UI = JSON.parse(read('app/i18n/ui.id.json'));
const t = (key, vars) => {
  let o = UI;
  for (const p of key.replace(/^ui:/, '').split('.')) o = o && o[p];
  let s = typeof o === 'string' ? o : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
};

function env(note) {
  const e = { dialogs: [], emitted: [], sent: [], body: [], timers: [] };
  const el = (html) => {
    const o = { html, kids: [], handlers: {}, removed: false, textv: '',
      find() { return { text: (v) => { o.textv = v; } }; },
      text(v) { o.textv = v; return o; },
      on(ev, f) { o.handlers[ev] = f; return o; },
      append(k) { o.kids.push(k); return o; },
      appendTo() { e.body.push(o); return o; },
      remove() { o.removed = true; } };
    return o;
  };
  const ctx = {
    t, i18nLang: 'id',
    recoveryNote: note || null,
    RECOVERY_AUTO_OFFER_STATES: ['interrupted', 'running', 'completing'],
    Metro: { dialog: { create: (o) => { e.dialogs.push(o); return { o }; }, close() {} } },
    socket: { emit: (ev, a) => { if (typeof a === 'function') a(e.reply); else e.emitted.push([ev, a]); } },
    setTimeout: (f, ms) => e.timers.push([f, ms]),
    ribbonEsc: (s) => String(s).replace(/</g, '&lt;'),
    $: (x) => (typeof x === 'string' && x.startsWith('<') ? el(x) : { remove() {}, on() {}, attr() {} }),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/wcs-zero.js'), ctx);
  e.ctx = ctx;
  return e;
}

test('after a Set Zero: "Nol X (G54) diubah" with Urungkan for 10 s -> wcsUndo with the history id', () => {
  const e = env();
  e.ctx.wcsChangedNotice({ id: 7, wcs: 'G54', source: 'setzero', axes: ['X'], before: { x: 10, y: 0, z: 0 }, after: { x: 100, y: 0, z: 0 } });
  const box = e.body[0];
  assert.equal(box.textv, 'Nol X (G54) diubah');
  assert.equal(box.kids[0].textv, 'Urungkan');
  assert.equal(e.timers[0][1], 10000);
  box.kids[0].handlers.click();
  assert.deepEqual(e.emitted, [['wcsUndo', 7]]);
  // an undo / a restore itself: told, no Urungkan
  const u = env();
  u.ctx.wcsChangedNotice({ id: 8, wcs: 'G54', source: 'undo', axes: ['X'], before: { x: 100, y: 0, z: 0 }, after: { x: 10, y: 0, z: 0 } });
  assert.equal(u.body[0].textv, 'Nol X (G54) dikembalikan');
  assert.equal(u.body[0].kids.length, 0);
});

test('v2.1.1 (5): Set Zero goes straight to the controller while a note exists - no "Ada job terputus" question; the Urungkan notice is the safety net', () => {
  const e = env({ state: 'interrupted', resumeLine: 10 });
  assert.equal(typeof e.ctx.recoveryZeroGuard, 'undefined', 'the guard is gone');
  const ws = read('app/js/websocket.js');
  assert.match(ws, /function sendGcode\(gcode\) \{\s*if \(gcode\) \{\s*socket\.emit\('runCommand', gcode\);/);
  assert.doesNotMatch(ws + read('app/js/wcs-zero.js'), /recoveryZeroGuard|wcsGuardPass/);
  for (const l of ['id', 'en']) assert.equal(JSON.parse(read('app/i18n/ui.' + l + '.json')).zero.guardAsk, undefined, l);
  // the Urungkan notice is unchanged
  e.ctx.wcsChangedNotice({ id: 9, wcs: 'G54', source: 'setzero', axes: ['X'], before: { x: 1, y: 0, z: 0 }, after: { x: 2, y: 0, z: 0 } });
  assert.equal(e.body[0].kids[0].textv, 'Urungkan');
});

test('Troubleshooting > Riwayat Nol: the list (when, source, values, before), Pulihkan only when allowed', () => {
  const e = env();
  e.reply = { restoreAllowed: false, list: [{ id: 3, at: Date.UTC(2026, 11, 4, 9), wcs: 'G54', source: 'setzero', before: { x: 1, y: 2, z: 3 }, after: { x: 10.5, y: 2, z: 3 }, axes: ['X'] }] };
  e.ctx.wcsHistoryDialog();
  const c = e.dialogs[0].content;
  assert.match(c, /<td>Set Zero<\/td><td>G54<\/td><td class="wcs-vals">X 10,5 {2}Y 2 {2}Z 3<br><small>sebelumnya: X 1 {2}Y 2 {2}Z 3<\/small><\/td>/);
  assert.match(c, /class="button small wcs-restore" data-id="3" disabled>Pulihkan/);
  assert.match(c, /Pulihkan hanya untuk mesin dengan homing \(\$22=1\)/);
  e.reply.restoreAllowed = true;
  e.ctx.wcsHistoryDialog();
  assert.doesNotMatch(e.dialogs[1].content, /disabled/);
  const html = read('app/index.html');
  assert.match(html, /<button class="ribbon-button" id="wcsHistoryBtn" onclick="wcsHistoryDialog\(\)">/);
  assert.ok(html.indexOf('src="js/wcs-zero.js"') < html.indexOf('src="wizards/resume/resume.js"'));
  for (const l of ['id', 'en']) {
    const z = JSON.parse(read('app/i18n/ui.' + l + '.json')).zero;
    for (const k of ['caption', 'changed', 'restored', 'undo', 'same', 'changedFromJob', 'noRestoreNoHoming', 'homeToRestore', 'restoreFromNote', 'historyTitle', 'restoreRule']) assert.ok(z[k], l + ' ' + k);
  }
});

test('looks: notice and checks readable in light and dark (AA 4.5:1)', () => {
  const css = read('app/css/refresh.css');
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const rule = (sel) => { const i = css.indexOf(sel + ' {'); assert.notEqual(i, -1, sel); return css.slice(i, css.indexOf('}', i)); };
  const pair = (sel) => { const r = rule(sel); return [/[^-]color: (#[0-9a-f]{6})/i.exec(' ' + r)[1], /background-color: (#[0-9a-f]{6})/i.exec(r)[1]]; };
  for (const sel of ['.wcs-notice', '.wcs-notice-undo', '.recovery-dialog .wcs-same', '.recovery-dialog .wcs-changed', '.recovery-dialog .wcs-unknown',
    'body.theme_dark .recovery-dialog .wcs-same', 'body.theme_dark .recovery-dialog .wcs-changed', 'body.theme_dark .recovery-dialog .wcs-unknown']) {
    const [fg, bg] = pair(sel);
    assert.ok(contrast(fg, bg) >= 4.5, sel + ' ' + contrast(fg, bg).toFixed(2));
  }
});
