// Usulan UI 2 (Dec 2026): "Pekerjaan belum selesai" vanished once closed, and
// the user forgot the line by the time the machine was homed and zeroed.
// Now a Pemulihan button on the tab bar: dim; orange with a dot while an
// unfinished job is on record. It opens a panel with the file, when, why,
// "terhenti di baris N dari M", "disarankan mulai baris K", the last work
// position and "Homing / Set Zero dulu"; buttons "Buka file & Mulai dari
// Baris K", "Salin info", "Hapus catatan" (asks first). Closing never deletes
// the note; the app-start notice is the same panel, once per note.
// (The server side - the note file, the kill test - is in job-recovery.test.js.)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const RESUME = read('app/wizards/resume/resume.js');
const UI = { id: JSON.parse(read('app/i18n/ui.id.json')), en: JSON.parse(read('app/i18n/ui.en.json')) };

function fn(name) {
  const a = RESUME.indexOf('function ' + name + '(');
  assert.notEqual(a, -1, name);
  return RESUME.slice(a, RESUME.indexOf('\n}\n', a) + 2);
}
const FNS = ['recoveryEscapeHtml', 'recoveryRewindLines', 'recoverySuggestedLine', 'recoveryOfferKey', 'recoveryMarkOffered', 'showRecoveryOffer',
  'recoveryNoteUsable', 'recoveryNoteSet', 'recoveryShownBefore', 'recoveryRememberShown', 'recoveryCauseText', 'recoveryWhen', 'recoveryPosText',
  'recoveryStoppedLine', 'recoveryModalsText', 'recoveryFacts', 'recoveryInfoText', 'showRecoveryPanel', 'recoveryOpenAndStart', 'recoveryCopyInfo', 'recoveryCopyFallback',
  'recoveryAskDelete', 'recoveryEditorHasProgram', 'recoveryProgramText', 'recoveryStartAt',
  'recoveryHomingOn', 'recoveryHomedNow', 'recoveryFlowFor', 'recoverySteps', 'recoveryReady', 'recoveryStepsHtml', 'recoveryDoStep', 'recoveryProbeDone', 'recoveryWatchStatus', 'recoveryGo', 'recoveryZeroHtml', 'recoveryAskSelfZero',
  'recoveryKFor', 'recoveryKInfo', 'recoveryRewindReason', 'recoveryIsLaser', 'recoveryDefaultRewindMm', 'recoveryPathLengths', 'recoveryRewindByDistance', 'recoveryCodeOf',
  'recoverySourceText', 'recoveryEditorIsNote', 'recoveryFileModals', 'recoveryModalState', // bench Des 2026 (1, 2)
  'recoveryZeroWays', 'recoveryZeroChanged']; // bench penutup Des 2026 (5)
const WZ = read('app/js/wcs-zero.js');
const VARS = ['var RECOVERY_DEFAULT_REWIND', 'var recoveryOfferOpen', 'var RECOVERY_AUTO_OFFER_STATES', 'var recoveryOfferedKeys', 'var recoveryNote', 'var recoveryPanelOpen', 'var recoveryFlow', 'var RECOVERY_REWIND_MM', 'var RECOVERY_REWIND_DEFAULT_MM'];

function tFor(lang) {
  return (key, vars) => {
    let o = UI[lang];
    for (const p of key.replace(/^ui:/, '').split('.')) o = o && o[p];
    let s = typeof o === 'string' ? o : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  };
}

function env(opts = {}) {
  const e = { dialogs: [], emitted: [], started: [], classes: {}, store: {}, pending: [], clip: null, text: {}, ack: opts.ack };
  const ctx = {
    t: tFor(opts.lang || 'id'),
    i18nLang: opts.lang || 'id',
    window: { localStorage: { getItem: (k) => (k in e.store ? e.store[k] : null), setItem: (k, v) => { e.store[k] = String(v); } } },
    editor: { getValue: () => (opts.program === undefined ? 'G0 X0\nG1 X1 F100\n' : opts.program), session: { getLength: () => 1000 } },
    gcode: false,
    loadedFileName: opts.loaded || '',
    Metro: { dialog: { create: (o) => { const d = { opts: o }; o.__el = d; e.dialogs.push(o); return d; }, close: () => { e.closed = (e.closed || 0) + 1; } } },
    grblParams: opts.homing === undefined ? {} : { $22: opts.homing ? '1' : '0' },
    laststatus: { machine: { modals: { homedOk: !!opts.homed } }, comms: { connectionStatus: 2 } },
    home: () => e.started.push('home'),
    probePanelOpen: (tab) => e.started.push(['probePanelOpen', tab]),
    socket: { emit: (ev, a) => { if (ev === 'refreshWcs') { e.refresh = (e.refresh || 0) + 1; return; } e.emitted.push(a && typeof a === 'object' ? [ev, a] : ev); if (typeof a === 'function' && ev === 'openRecoveryFile') a(e.ack); } },
    setTimeout: (f) => { e.pending.push(f); },
    navigator: { clipboard: { writeText: (s) => { e.clip = s; return { then: (ok) => ok() }; } } },
    document: {},
    showStartFromLine: (line, src) => e.started.push(['showStartFromLine', line, src]),
    sendGcode: () => e.started.push('sendGcode'), runJob: () => e.started.push('runJob'), XMLHttpRequest: function() { e.started.push('xhr'); },
    $: (sel) => {
      if (sel === '#splash') return { is: () => false };
      return {
        toggleClass(c, on) { e.classes[sel] = Object.assign(e.classes[sel] || {}, { [c]: !!on }); return this; },
        text(v) { e.text[sel] = v; return this; },
        on(ev, filter, f) { if (sel && sel.opts) sel.opts.__on = { ev, filter, f }; return this; },
      };
    },
  };
  vm.createContext(ctx);
  for (const d of VARS) { const i = RESUME.indexOf(d); assert.notEqual(i, -1, d); vm.runInContext(RESUME.slice(i, RESUME.indexOf('\n', i)), ctx); }
  for (const n of FNS) vm.runInContext(fn(n), ctx);
  for (const n of ['wcsNum', 'wcsSigned', 'wcsCompareNote']) { const a = WZ.indexOf('function ' + n + '('); vm.runInContext(WZ.slice(a, WZ.indexOf('\n}\n', a) + 2), ctx); }
  if (opts.wcs) ctx.laststatus.machine.wcs = opts.wcs;
  e.ctx = ctx;
  e.flush = () => { while (e.pending.length) e.pending.shift()(); };
  e.last = () => e.dialogs[e.dialogs.length - 1];
  return e;
}

// bench Des 2026 (2): the modal state at N is the program's (fileModals, read by
// the server from the job's copy); "modals" is the controller's $G from before the job
const NOTE = (o) => Object.assign({ state: 'interrupted', cause: 'disconnect', fileName: 'tutup-kotak.nc', filePath: 'D:\\cnc\\tutup-kotak.nc', resumeLine: 1503, ackedLine: 1502, totalLines: 4200, workPos: { x: 120.5, y: 33.25, z: -3 }, modals: { wcs: 'G54', units: 'G21', dist: 'G90', plane: 'G17', spindle: 'M5', coolant: null, F: 0, S: 0, T: 0 }, fileModals: { wcs: null, units: 'G21', dist: 'G90', plane: 'G17', spindle: 'M3', coolant: 'M8', F: 800, S: 12000, T: 1 }, startedAt: 1, savedAt: Date.UTC(2026, 11, 4, 9, 30) }, o);

test('the button: dim without a note; orange + dot for an unfinished job; a job stopped on purpose is listed, not lit', () => {
  const e = env();
  e.ctx.recoveryNoteSet(null);
  assert.deepEqual(e.classes['#recoveryTabBtn'], { 'recovery-on': false, 'recovery-has': false });
  e.ctx.recoveryNoteSet(NOTE());
  assert.deepEqual(e.classes['#recoveryTabBtn'], { 'recovery-on': true, 'recovery-has': true });
  for (const state of ['running', 'completing']) { e.ctx.recoveryNoteSet(NOTE({ state })); assert.equal(e.classes['#recoveryTabBtn']['recovery-on'], true, state); }
  e.ctx.recoveryNoteSet(NOTE({ state: 'stopped', cause: 'stopped' }));
  assert.deepEqual(e.classes['#recoveryTabBtn'], { 'recovery-on': false, 'recovery-has': true });
  e.ctx.recoveryNoteSet({ resumeLine: 0 });
  assert.equal(e.classes['#recoveryTabBtn']['recovery-has'], false, 'an unusable note is no note');
});

test('the panel: file, when, why, "terhenti di baris N dari M", "disarankan mulai baris K", the work position, Homing / Set Zero first', () => {
  const e = env();
  e.ctx.recoveryNoteSet(NOTE());
  e.ctx.showRecoveryPanel();
  const d = e.last();
  assert.match(d.title, /Pemulihan job terputus/);
  const c = d.content;
  for (const s of ['tutup-kotak.nc', 'Koneksi ke controller terputus (USB / port)', '1502 dari 4200', '<td class="recovery-k">1492</td>', 'X 120.500   Y 33.250   Z -3.000', 'Set ulang nol X, Y dan Z', 'D:\\cnc\\tutup-kotak.nc']) {
    assert.ok(c.includes(s), s + ' in ' + c);
  }
  assert.ok(/2026/.test(c), 'the time it stopped');
  assert.deepEqual(Array.from(d.actions, (a) => a.caption.replace(/<[^>]+>\s*/g, '')), ['Lanjut: Mulai dari Baris 1492', 'Salin info', 'Hapus catatan', 'Tutup']);
  // unknown position / no total / every cause has a text in both languages
  e.ctx.recoveryPanelOpen = false; vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.ctx.showRecoveryPanel(NOTE({ workPos: null, totalLines: 0, ackedLine: 0 }));
  assert.ok(e.last().content.includes('tidak diketahui'));
  assert.ok(e.last().content.includes('<td>1503</td>'));
  for (const l of ['id', 'en']) for (const k of ['crash', 'disconnect', 'alarm', 'reset', 'error', 'quit', 'stopped', 'unknown']) assert.ok(UI[l].recovery.cause[k], l + ' ' + k);
});

test('closing keeps the note: nothing is sent; the button opens the same panel with the same data again', () => {
  const e = env();
  e.ctx.recoveryNoteSet(NOTE());
  e.ctx.showRecoveryPanel();
  const first = e.last().content;
  e.last().onClose();
  e.last().actions[3].onclick && e.last().actions[3].onclick();
  assert.deepEqual(e.emitted, []);
  e.ctx.showRecoveryPanel();
  assert.equal(e.dialogs.length, 2);
  assert.equal(e.last().content, first);
  e.ctx.showRecoveryPanel(); // one at a time
  assert.equal(e.dialogs.length, 2);
});

test('the app-start notice is the same panel, once per note (also across restarts); never for a job stopped on purpose', () => {
  const e = env();
  e.ctx.showRecoveryOffer(NOTE());
  e.flush();
  assert.equal(e.dialogs.length, 1);
  assert.match(e.last().title, /Pemulihan job terputus/);
  e.last().onClose();
  assert.deepEqual(e.emitted, [], 'closing the notice keeps the note');
  // the app restarts (a fresh page, same localStorage): not shown again for the same note
  const e2 = env();
  e2.store = e.store; e2.ctx.window.localStorage = e.ctx.window.localStorage;
  e2.ctx.showRecoveryOffer(NOTE());
  e2.flush();
  assert.equal(e2.dialogs.length, 0);
  // a new note (another savedAt) is shown
  e2.ctx.showRecoveryOffer(NOTE({ savedAt: 99 }));
  e2.flush();
  assert.equal(e2.dialogs.length, 1);
  const s = env();
  s.ctx.showRecoveryOffer(NOTE({ state: 'stopped' }));
  s.flush();
  assert.equal(s.dialogs.length, 0);
});

test('"Buka file & Mulai dari Baris K": the loaded file -> Start from Line (K filled in); otherwise the server opens the note\'s file first', () => {
  const same = env({ loaded: 'tutup-kotak.nc', homing: true, homed: true });
  same.ctx.showRecoveryPanel(NOTE());
  same.last().actions[0].onclick();
  assert.deepEqual(same.started, [['showStartFromLine', 1502, 'recovery']], 'the same N as the panel: the last line the controller answered (8)');
  assert.deepEqual(same.emitted, []);
  const other = env({ loaded: 'lain.nc', ack: { ok: true, path: 'D:\\cnc\\tutup-kotak.nc' }, homing: true, homed: true });
  other.ctx.showRecoveryPanel(NOTE());
  other.last().actions[0].onclick();
  assert.deepEqual(other.emitted, ['openRecoveryFile']);
  other.flush();
  assert.deepEqual(other.started, [['showStartFromLine', 1502, 'recovery']]);
  const gone = env({ loaded: '', ack: { ok: false, path: 'D:\\cnc\\tutup-kotak.nc' }, homing: true, homed: true });
  gone.ctx.showRecoveryPanel(NOTE());
  gone.last().actions[0].onclick();
  gone.flush();
  assert.deepEqual(gone.started, []);
  assert.match(gone.last().content, /File tidak ditemukan lagi di disk[\s\S]*Mulai dari Baris 1492[\s\S]*tutup-kotak\.nc/);
  // nothing in the panel sends G-code or starts a job by itself
  for (const n of ['showRecoveryPanel', 'recoveryOpenAndStart', 'recoveryCopyInfo', 'recoveryAskDelete']) assert.doesNotMatch(fn(n), /sendGcode|runJob|XMLHttpRequest|runJobFile/, n);
});

test('"Salin info": the facts as text on the clipboard; the panel stays open', () => {
  const e = env();
  e.ctx.showRecoveryPanel(NOTE());
  assert.equal(e.last().actions[1].cls, '', 'not js-dialog-close');
  e.last().actions[1].onclick();
  assert.match(e.clip, /^Pemulihan job terputus\nSumber: tutup-kotak\.nc\nWaktu terputus: .+\nPenyebab: Koneksi ke controller terputus \(USB \/ port\)\nTerhenti di baris: 1502 dari 4200\nDisarankan mulai baris: 1492\nAlasan: Perkiraan 10 baris sebelum baris 1502 - buka file-nya untuk menghitung dari panjang jalur\.\nPosisi kerja terakhir: X 120\.500 {3}Y 33\.250 {3}Z -3\.000\nSistem koordinat: G54\nModal di baris 1502: G21 G90 G17 F800 S12000 M3 M8 T1\nD:\\cnc\\tutup-kotak\.nc\nHoming \/ Set Zero dulu/);
  assert.equal(e.text['#recoveryCopied'], 'Info tersalin.');
});

test('"Hapus catatan": asks first; only "Ya, hapus catatan" sends discardRecovery', () => {
  const e = env();
  e.ctx.showRecoveryPanel(NOTE());
  e.last().actions[2].onclick();
  const ask = e.last();
  assert.match(ask.title, /Hapus catatan pemulihan\?/);
  assert.deepEqual(e.emitted, []);
  ask.actions[1].onclick && ask.actions[1].onclick();
  assert.deepEqual(e.emitted, []);
  ask.actions[0].onclick();
  assert.deepEqual(e.emitted, ['discardRecovery']);
  assert.equal((RESUME.match(/socket\.emit\('discardRecovery'\)/g) || []).length, 1, 'the only place that deletes it');
});

test('English', () => {
  const e = env({ lang: 'en' });
  e.ctx.showRecoveryPanel(NOTE({ cause: 'crash' }));
  assert.match(e.last().content, /App \/ PC went down \(power cut \/ crash\)[\s\S]*1502 of 4200/);
  assert.match(e.last().actions[0].caption, /Continue: Start from Line 1492/);
});

test('wiring: the tab bar button, the socket event, the server pushes the note on connect and on every change', () => {
  const html = read('app/index.html');
  const bar = html.slice(html.indexOf('<div class="tabbar-extra"'), html.indexOf('<div class="content-holder">'));
  assert.match(bar, /<button type="button" class="tabbar-recovery" id="recoveryTabBtn" onclick="showRecoveryPanel\(\)"[^>]*data-i18n-title="ui:recovery\.buttonTip">\s*<span class="fas fa-route"><\/span> <span data-i18n="ui:recovery\.button">Pemulihan<\/span><span class="tabbar-dot"><\/span>/);
  assert.ok(bar.indexOf('recoveryTabBtn') < bar.indexOf('tabbar-lang'), 'next to the language');
  assert.match(read('app/js/websocket.js'), /socket\.on\('recoveryNote', function\(note\) \{\s*if \(typeof recoveryNoteSet === 'function'\) recoveryNoteSet\(note\);/);
  const idx = read('index.js');
  assert.match(idx, /onNoteChange: function\(note\) \{\s*if \(typeof io !== 'undefined' && io && io\.sockets\) io\.sockets\.emit\('recoveryNote', note\);/);
  assert.match(idx, /socket\.emit\("recoveryNote", jobRecovery\.peek\(\)\);/);
  assert.match(idx, /socket\.on\("openRecoveryFile", function\(ack\) \{\s*openRecoveryNoteFile\(typeof ack === 'function' \? ack : function\(\) \{\}\);/);
  assert.match(idx, /function openRecoveryNoteFile\(ack\) \{\s*var note = jobRecovery\.peek\(\);\s*var p = note && note\.filePath;/);
  assert.match(idx, /filePath: recentPathFor\(object\.fileName\)/);
  // every way a job dies names its cause
  for (const c of ["'stopped', 'error'", "'interrupted', 'alarm'", "recoveryState, 'reset'", "'interrupted', 'reset'", "'interrupted', 'disconnect'", "'interrupted', 'quit'", "'stopped', 'stopped'"]) {
    assert.ok(idx.includes('jobRecovery.finish(' + c + ')'), c);
  }
  assert.doesNotMatch(idx.replace(/\/\/.*$/gm, ''), /jobRecovery\.finish\('[a-z]+'\)/, 'no finish without a cause');
});

test('looks: AA contrast for the lit button; the dot shows only when lit', () => {
  const css = read('app/css/refresh.css');
  const rule = (sel) => { const i = css.indexOf(sel + ' {'); assert.notEqual(i, -1, sel); return css.slice(i, css.indexOf('}', i)); };
  assert.match(rule('.tabbar-recovery.recovery-on'), /color: #ffffff !important;\s*background-color: #c2410c !important;/);
  assert.match(rule('.tabbar-recovery .tabbar-dot'), /display: none;/);
  assert.match(rule('.tabbar-recovery.recovery-on .tabbar-dot'), /display: block;/);
  assert.match(rule('.tabbar-recovery'), /color: var\(--uc-muted\);/);
  // the panel body: white (light) / #222 (dark) - measured in the app
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (x, y) => { const [p, q] = [lum(x), lum(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
  const col = (sel) => /color: (#[0-9a-f]{6})/i.exec(rule(sel))[1];
  for (const [sel, bg] of [['.recovery-dialog .recovery-k', '#ffffff'], ['.recovery-dialog .recovery-path', '#ffffff'], ['.recovery-dialog .recovery-copied', '#ffffff'],
    ['body.theme_dark .recovery-dialog .recovery-k', '#222222'], ['body.theme_dark .recovery-dialog .recovery-path', '#222222'], ['body.theme_dark .recovery-dialog .recovery-copied', '#222222']]) {
    assert.ok(contrast(col(sel), bg) >= 4.5, sel + ' ' + contrast(col(sel), bg).toFixed(2));
  }
  assert.ok(contrast('#ffffff', '#c2410c') >= 4.5);
  assert.match(rule('.dialog.recovery-dialog'), /width: 720px !important;\s*max-width: calc\(100vw - 32px\) !important;/);
});

test('texts in both languages', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, p + k + '.') : [p + k]));
  assert.deepEqual(keys(UI.id.recovery).sort(), keys(UI.en.recovery).sort());
  assert.equal(UI.id.recovery.button, 'Pemulihan');
});

test('2a: the panel shows the coordinate system and the last modal state', () => {
  const e = env();
  e.ctx.showRecoveryPanel(NOTE());
  assert.ok(e.last().content.includes('<th>Sistem koordinat</th><td>G54</td>'));
  // bench Des 2026 (2): the program's state AT line N, not the $G from before the job (F0 S0 M5)
  assert.ok(e.last().content.includes('<th>Modal di baris 1502</th><td>G21 G90 G17 F800 S12000 M3 M8 T1</td>'));
  assert.doesNotMatch(e.last().content, /F0 |S0 |M5/);
  vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.ctx.showRecoveryPanel(NOTE({ modals: null, fileModals: null }));
  assert.ok(e.last().content.includes('<th>Sistem koordinat</th><td>-</td>'));
  assert.ok(e.last().content.includes('<th>Modal di baris 1502</th><td>tidak diketahui - buka file-nya</td>'), 'no copy, no file: unknown - never the $G');
});

// ---- Pemulihan 2b: the steps depend on $22 ----
const stepIds = (e) => [...e.last().content.matchAll(/data-step="(\w+)"/g)].map((m) => m[1]);

test('2b: homing on ($22=1): 1 Homing -> 2 (optional) Probe Z -> 3 Lanjut; Lanjut waits for homing', () => {
  const e = env({ homing: true, homed: false });
  e.ctx.recoveryNoteSet(NOTE()); // as the server sends it
  e.ctx.showRecoveryPanel(NOTE());
  assert.deepEqual(stepIds(e), ['home', 'probeZ']);
  assert.match(e.last().content, /Langkah melanjutkan \(mesin dengan homing\)/);
  assert.match(e.last().content, /Probe Z \(bila bit diganti \/ dilepas\) <small>\(opsional\)<\/small>/);
  assert.doesNotMatch(e.last().content, /Tanpa homing, posisi nol hilang/);
  assert.match(e.last().actions[0].cls, /recovery-go-later/, 'not ready yet');
  // Homing: the dialog goes, $H, and the panel comes back when homing answered ok
  const btn = e.dialogs[0].__el.opts.__on;
  assert.equal(btn.filter, '.recovery-step-btn');
  e.ctx.$ = ((orig) => (x) => (x && x.getAttribute ? { attr: () => x.getAttribute() } : orig(x)))(e.ctx.$);
  btn.f.call({ getAttribute: () => 'home' });
  assert.ok(e.started.includes('home'));
  e.ctx.recoveryWatchStatus({ machine: { modals: { homedOk: true } }, comms: { connectionStatus: 2 } });
  e.ctx.laststatus.machine.modals.homedOk = true;
  vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.flush();
  const again = e.last();
  assert.match(again.content, /<div class="recovery-step done"><span class="recovery-step-n">✓<\/span> <span class="recovery-step-l">Homing/);
  assert.match(again.actions[0].cls, /warning/, 'Lanjut ready after homing (Probe Z is optional)');
});

test('2b: homing off ($22=0): 1 set X, Y and Z again (a choice of ways) -> 2 Lanjut, with the reason', () => {
  const e = env({ homing: false });
  e.ctx.showRecoveryPanel(NOTE());
  assert.deepEqual(stepIds(e), ['probeXYZ', 'probeCenter', 'probeZ', 'manualXY', 'probeZ']);
  assert.match(e.last().content, /Tanpa homing, X, Y dan Z kehilangan acuan setelah mati listrik — set ulang ketiganya di titik nol yang sama seperti awal job\./);
  assert.match(e.last().content, /Lanjut: Mulai dari Baris 1492/);
  // the XYZ probe done (the Probe panel tells us) -> tick, the panel back, Lanjut ready
  e.ctx.recoveryNoteSet(NOTE());
  e.ctx.$ = ((orig) => (x) => (x && x.getAttribute ? { attr: () => x.getAttribute() } : orig(x)))(e.ctx.$);
  e.last().__el.opts.__on.f.call({ getAttribute: () => 'probeXYZ' });
  assert.deepEqual(e.started.pop(), ['probePanelOpen', 'xyz']);
  e.ctx.recoveryProbeDone('z'); // a Z probe is not the XYZ one
  e.ctx.recoveryProbeDone('xyz');
  vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.flush();
  assert.match(e.last().content, /recovery-step done[\s\S]*Set ulang nol X, Y dan Z[\s\S]*<div class="recovery-way done" data-way="corner"><span class="recovery-way-l">✓ Nol di pojok benda kerja/);
  assert.match(e.last().actions[0].cls, /warning/);
});

test('2b: Lanjut before the required step: asks "Saya sudah set nol sendiri" first; only that goes on', () => {
  const e = env({ homing: false, loaded: 'tutup-kotak.nc' });
  e.ctx.showRecoveryPanel(NOTE());
  e.last().actions[0].onclick();
  const ask = e.last();
  assert.match(ask.title, /Langkah belum selesai/);
  assert.equal(ask.actions[0].caption, 'Saya sudah set nol sendiri');
  assert.deepEqual(e.started, []);
  ask.actions[0].onclick();
  assert.deepEqual(e.started, [['showStartFromLine', 1502, 'recovery']]);
  for (const l of ['id', 'en']) for (const k of ['flowHoming', 'flowNoHoming', 'noHomingWhy', 'stepHome', 'doHome', 'stepProbeZ', 'doProbeZ', 'stepProbeXYZ', 'doProbeXYZ', 'optional', 'stepGo', 'goStart', 'skipTitle', 'skipAsk', 'skipYes']) assert.ok(UI[l].recovery[k], l + ' ' + k);
});

test('2b: wiring - homedOk only from a full $H answered ok, gone at a reset / disconnect; the Probe panel and the status feed the steps', () => {
  const idx = read('index.js');
  assert.match(idx, /command = sentBuffer\.shift\(\);\s*sentBufferInternal\.shift\(\);\s*noteAnswerAfterAlarm\(\);\s*if \(typeof command === 'string' && \/\^\\\$H\$\/i\.test\(command\.trim\(\)\)\) status\.machine\.modals\.homedOk = true;/);
  assert.equal((idx.match(/status\.machine\.modals\.homedOk = false;/g) || []).length, 3);
  assert.match(read('app/js/probe-panel.js'), /if \(typeof recoveryProbeDone === 'function'\) recoveryProbeDone\(plan\.tab\);/);
  assert.match(read('app/js/websocket.js'), /laststatus = status;\s*if \(typeof recoveryWatchStatus === 'function'\) recoveryWatchStatus\(status\);/);
});

// ---- Pemulihan 2c: the zero now vs the zero the job ran with ----
const JOBZERO = { wcs: 'G54', x: 100.5, y: 50, z: -12.25 };

test('2c: G54 the same -> "Nol kerja masih sama"; changed -> the axes and how much; Pulihkan only homing on + homed', () => {
  const same = env({ homing: true, homed: true, wcs: { G54: { x: 100.5, y: 50, z: -12.25 } } });
  same.ctx.showRecoveryPanel(NOTE({ wcsAtJob: JOBZERO }));
  assert.match(same.last().content, /<div class="wcs-check wcs-same">✅ Nol kerja masih sama \(G54\)\.<\/div>/);
  assert.ok(same.refresh >= 1, 'fresh $# values asked for');
  const moved = { G54: { x: 112.8, y: 50, z: -12.25 } };
  const ok = env({ homing: true, homed: true, wcs: moved });
  ok.ctx.showRecoveryPanel(NOTE({ wcsAtJob: JOBZERO }));
  assert.match(ok.last().content, /⚠️ Nol berubah \(G54: X \+12,3 mm\)\./);
  assert.match(ok.last().content, /<button type="button" class="button small warning recovery-zero-restore">Pulihkan nol dari catatan job<\/button>/);
  ok.last().__el.opts.__on = null;
  // the button: G10 L2 from the note - the server sends it (and checks the rule again)
  const handler = ok.dialogs[0].__el.opts;
  assert.ok(ok.ctx.recoveryZeroHtml);
  const noHoming = env({ homing: false, wcs: moved });
  noHoming.ctx.showRecoveryPanel(NOTE({ wcsAtJob: JOBZERO }));
  assert.match(noHoming.last().content, /Tidak bisa dipulihkan tanpa homing — probe ulang XYZ\./);
  assert.doesNotMatch(noHoming.last().content, /recovery-zero-restore/);
  const notHomed = env({ homing: true, homed: false, wcs: moved });
  notHomed.ctx.showRecoveryPanel(NOTE({ wcsAtJob: JOBZERO }));
  assert.match(notHomed.last().content, /Homing dulu \(langkah 1\)/);
  assert.doesNotMatch(notHomed.last().content, /recovery-zero-restore/);
  const unknown = env({ homing: true, homed: true });
  unknown.ctx.showRecoveryPanel(NOTE({ wcsAtJob: null }));
  assert.match(unknown.last().content, /Nol saat job berjalan tidak tercatat/);
});

test('2c: the restore button asks the server for the note\'s zero (wcsRestore fromNote)', () => {
  const e = env({ homing: true, homed: true, wcs: { G54: { x: 1, y: 2, z: 3 } } });
  e.ctx.showRecoveryPanel(NOTE({ wcsAtJob: JOBZERO }));
  const on = e.dialogs[0].__el.opts.__on;
  assert.ok(on, 'handlers bound');
  assert.match(fn('showRecoveryPanel'), /\$\(dlg\)\.on\('click', '\.recovery-zero-restore', function\(\) \{[\s\S]*?socket\.emit\('wcsRestore', \{ fromNote: true \}\);/);
});

test('2d: the panel K follows the path length when the file of the note is in the editor (the same as the Start from Line dialog)', () => {
  const prog = ['G21 G90', 'G0 X0 Y0 Z0', 'G1 Z-1 F100'];
  for (let i = 1; i <= 40; i++) prog.push('G1 X' + (i * 3));
  const e = env({ loaded: 'tutup-kotak.nc', program: prog.join(String.fromCharCode(10)) });
  e.ctx.showRecoveryPanel(NOTE({ resumeLine: 40, ackedLine: 39, totalLines: 43 }));
  // 20 mm back from 40 at 3 mm a line: 39..33 = 21 mm -> K = 33
  assert.ok(e.last().content.includes('<td class=\"recovery-k\">33</td>'), e.last().content);
  const other = env({ loaded: 'lain.nc', program: prog.join(String.fromCharCode(10)) });
  other.ctx.showRecoveryPanel(NOTE({ resumeLine: 40, ackedLine: 39 }));
  assert.ok(other.last().content.includes('<td class=\"recovery-k\">29</td>'), 'another file loaded: the line-count estimate');
});

// bench Des 2026 (8): "Disarankan mulai baris" was the same as "Terhenti di baris" (29 = 29)
test('8: short lines -> K goes back several lines, with the reason; a long stopped line -> K = that line, "panjang ... mm"', () => {
  const nl = String.fromCharCode(10);
  // 2 mm a line: N = 40 (the last ACKed); 20 mm = lines 40..31 -> K = 31
  const short = ['G21 G90', 'G0 X0 Y0 Z0', 'G1 Z-1 F100'];
  for (let i = 1; i <= 45; i++) short.push('G1 X' + (i * 2));
  const a = env({ loaded: 'tutup-kotak.nc', program: short.join(nl) });
  a.ctx.showRecoveryPanel(NOTE({ resumeLine: 41, ackedLine: 40, totalLines: 48 }));
  assert.ok(a.last().content.includes('<th>Terhenti di baris</th><td>40 dari 48</td>'));
  assert.ok(a.last().content.includes('<td class="recovery-k">31</td>'), 'several lines back');
  assert.ok(a.last().content.includes('<th>Alasan</th><td>Mundur ±20 mm jalur dari baris 40 → mulai dari awal baris 31.</td>'));
  // a long stopped line (85 mm) -> it starts at its own beginning, and says why
  const long = ['G21 G90', 'G0 X0 Y0 Z0', 'G1 Z-1 F100', 'G1 X5', 'G1 X90'];
  const b = env({ loaded: 'tutup-kotak.nc', program: long.join(nl) });
  b.ctx.showRecoveryPanel(NOTE({ resumeLine: 6, ackedLine: 5, totalLines: 5 }));
  assert.ok(b.last().content.includes('<td class="recovery-k">5</td>'));
  assert.ok(b.last().content.includes('<th>Alasan</th><td>Baris 5 panjang 85 mm → mulai dari awal baris 5.</td>'));
  for (const l of ['id', 'en']) for (const k of ['startWhy', 'rewindWhy', 'rewindLong', 'rewindEstimate']) assert.ok(UI[l].recovery[k], l + ' ' + k);
});

// bench Des 2026 (9): without homing, "Saya sudah set nol sendiri" (asked) also opens Lanjut
test('9: homing off - "Saya sudah set nol sendiri" next to the XYZ step; asked first; then the step is ticked and Lanjut is ready', () => {
  const e = env({ homing: false });
  e.ctx.recoveryNoteSet(NOTE());
  e.ctx.showRecoveryPanel(NOTE());
  assert.match(e.last().content, /<button type="button" class="button small recovery-self-zero">Saya sudah set nol sendiri<\/button>/);
  assert.match(e.last().actions[0].cls, /recovery-go-later/);
  e.ctx.$ = ((orig) => (x) => (x && x.getAttribute ? { attr: () => x.getAttribute() } : orig(x)))(e.ctx.$);
  // the panel binds two click handlers: the last one bound is the step button; find the self-zero one by its filter
  const binds = [];
  const realOn = e.dialogs[0].__el.opts;
  assert.ok(realOn);
  e.ctx.recoveryAskSelfZero(NOTE());
  const ask = e.last();
  assert.match(ask.title, /Nol kerja sudah di-set sendiri\?/);
  assert.match(ask.content, /lanjutan job akan meleset/);
  ask.actions[1].onclick && ask.actions[1].onclick(); // Batal: nothing
  vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.ctx.showRecoveryPanel(NOTE());
  assert.match(e.last().actions[0].cls, /recovery-go-later/, 'still not ready after Batal');
  ask.actions[0].onclick(); // Ya
  vm.runInContext('recoveryPanelOpen = false', e.ctx);
  e.flush();
  const p = e.last();
  assert.match(p.content, /recovery-step done[\s\S]*Set ulang nol X, Y dan Z — pilih cara sesuai letak nol awal job: <small>\(nol di-set sendiri\)<\/small>/);
  assert.doesNotMatch(p.content, /recovery-self-zero/);
  assert.match(p.actions[0].cls, /warning/, 'Lanjut ready');
  assert.match(fn('showRecoveryPanel'), /\$\(dlg\)\.on\('click', '\.recovery-self-zero', function\(\) \{[\s\S]*?recoveryAskSelfZero\(n\);/);
  for (const l of ['id', 'en']) for (const k of ['selfZeroTitle', 'selfZeroAsk', 'selfZeroDone']) assert.ok(UI[l].recovery[k], l + ' ' + k);
  // homing machines do not get it (their way is Homing)
  const h = env({ homing: true });
  h.ctx.showRecoveryPanel(NOTE());
  assert.doesNotMatch(h.last().content, /recovery-self-zero/);
});

// bench penutup Des 2026 (5): without homing the step must not read as "Probe XYZ
// is required": the way back depends on where the job's zero was
test('5: homing off - three ways (XYZ Pojok / Probe Tengah + Probe Z / Set nol manual + Probe Z) + "Saya sudah set nol sendiri"; each way ticks the step only when complete', () => {
  const e = env({ homing: false });
  e.ctx.recoveryNoteSet(NOTE());
  e.ctx.showRecoveryPanel(NOTE());
  const c = e.last().content;
  assert.doesNotMatch(c, /Probe ulang XYZ di pojok yang sama/, 'not one required probe');
  assert.match(c, /data-way="corner"><span class="recovery-way-l">Nol di pojok benda kerja<\/span><button [^>]*data-step="probeXYZ">Probe XYZ Pojok<\/button>/);
  assert.match(c, /data-way="center"><span class="recovery-way-l">Nol di tengah \(lubang \/ boss\)<\/span><button [^>]*data-step="probeCenter">Probe Tengah<\/button><button [^>]*data-step="probeZ">Probe Z<\/button>/);
  assert.match(c, /data-way="manual"><span class="recovery-way-l">Nol di titik lain<\/span><button [^>]*data-step="manualXY">Set nol manual \(jog ke titik lama\)<\/button><button [^>]*data-step="probeZ">Probe Z<\/button>/);
  assert.match(c, /<button type="button" class="button small recovery-self-zero">Saya sudah set nol sendiri<\/button>/);
  const ready = () => {
    vm.runInContext('recoveryPanelOpen = false', e.ctx);
    e.ctx.showRecoveryPanel(NOTE());
    return /warning/.test(e.last().actions[0].cls);
  };
  // Probe Tengah alone is not enough (Z is lost too) - then Probe Z
  e.ctx.$ = ((orig) => (x) => (x && x.getAttribute ? { attr: () => x.getAttribute() } : orig(x)))(e.ctx.$);
  e.last().__el.opts.__on.f.call({ getAttribute: () => 'probeCenter' });
  assert.deepEqual(e.started.pop(), ['probePanelOpen', 'center']);
  e.ctx.recoveryProbeDone('center');
  assert.equal(ready(), false, 'centre without Z');
  assert.match(e.last().content, /data-step="probeCenter">✓ Probe Tengah/);
  e.ctx.recoveryProbeDone('z');
  assert.equal(ready(), true, 'centre + Z');
  assert.match(e.last().content, /recovery-way done" data-way="center"/);
  // the manual way: Set Zero X and Y (the server's wcsChanged) + Probe Z
  const m = env({ homing: false });
  m.ctx.recoveryNoteSet(NOTE());
  m.ctx.showRecoveryPanel(NOTE());
  m.ctx.$ = ((orig) => (x) => (x && x.getAttribute ? { attr: () => x.getAttribute() } : orig(x)))(m.ctx.$);
  m.last().__el.opts.__on.f.call({ getAttribute: () => 'manualXY' });
  assert.deepEqual(m.started, [], 'no probe opened: the user jogs');
  m.ctx.recoveryZeroChanged({ source: 'probe', axes: ['X', 'Y'] }); // a probe is not the manual way
  m.ctx.recoveryZeroChanged({ source: 'setzero', axes: ['X'] });
  const n0 = m.dialogs.length;
  m.flush();
  assert.equal(m.dialogs.length, n0, 'X alone: the panel waits');
  m.ctx.recoveryZeroChanged({ source: 'setzero', axes: ['Y'] });
  vm.runInContext('recoveryPanelOpen = false', m.ctx);
  m.flush();
  assert.ok(m.dialogs.length > n0, 'X and Y set: the panel comes back');
  assert.match(m.last().content, /data-step="manualXY">✓ Set nol manual/);
  assert.doesNotMatch(m.last().actions[0].cls, /warning/, 'Z still to do');
  m.ctx.recoveryZeroChanged({ source: 'setzero', axes: ['Z'] }); // Z set by hand also counts
  vm.runInContext('recoveryPanelOpen = false', m.ctx);
  m.ctx.showRecoveryPanel(NOTE());
  assert.match(m.last().actions[0].cls, /warning/, 'manual X/Y + Z: Lanjut ready');
  // wiring
  assert.match(read('app/js/websocket.js'), /if \(typeof recoveryZeroChanged === 'function'\) recoveryZeroChanged\(e\);/);
  for (const l of ['id', 'en']) for (const k of ['stepZeroAll', 'wayCorner', 'doWayCorner', 'wayCenter', 'doProbeCenter', 'doProbeZShort', 'wayManual', 'doManualXY', 'manualXYHint']) assert.ok(UI[l].recovery[k], l + ' ' + k);
  assert.equal(UI.id.recovery.noHomingWhy, 'Tanpa homing, X, Y dan Z kehilangan acuan setelah mati listrik — set ulang ketiganya di titik nol yang sama seperti awal job.');
});
