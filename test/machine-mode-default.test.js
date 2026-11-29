// Bench 30 Nov, "Mode default Router":
//  - not connected / $32 not read yet -> the ribbon MODE shows Router
//  - the app never sends $32 / $44 without a click AND a confirmation (the
//    ribbon buttons -> machineConfirm -> toggleMachineProfile; Grbl Settings
//    "Simpan" with $32 / $44 changed in the table -> a confirmation first)
//  - a file that looks like laser (M4 / S varying along the moves) while
//    $32=0 -> a suggestion "File ini tampak untuk laser – pindah ke mode
//    Laser?" with a button (which only opens the normal mode confirmation);
//    a router file while $32=1 the other way round. Never automatic, once
//    per file.
//  - the GRBL Mythos firmware default is $32=0 (DEFAULT_LASER_MODE 0 in
//    defaults.h, checked read-only) - the Router default matches it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// a jQuery stand-in that records class changes per selector
function jq(rec) {
  const $ = (sel) => {
    const o = new Proxy({}, {
      get: (t, k) => {
        if (k === 'toggleClass') return (c, on) => { rec.push([sel, c, on === undefined ? 'toggle' : !!on]); return o; };
        if (k === 'addClass') return (c) => { rec.push([sel, c, true]); return o; };
        if (k === 'removeClass') return (c) => { rec.push([sel, c, false]); return o; };
        if (k === 'length') return 1;
        return () => o;
      },
    });
    return o;
  };
  return $;
}
const lastOn = (rec, sel) => { const r = rec.filter((x) => x[0] === sel && x[1] === 'toggle-btn-on').pop(); return r ? r[2] : undefined; };

test('the ribbon MODE shows Router before anything is known (the page as loaded)', () => {
  const html = read('app/index.html');
  assert.match(html, /<button class="ribbon-button toggle-btn-on" id="routerToggleBtn" onclick="machineModeSelect\('router'\)"/);
  assert.match(html, /<button class="ribbon-button" id="laserToggleBtn" onclick="machineModeSelect\('laser'\)"/);
});

test('$32 not read ($$ not in yet) -> Router; disconnected -> Router even with an old $32=1 still in memory', () => {
  const src = read('app/js/grbl-settings.js');
  const ctx = { grblParams: {} };
  const rec = [];
  ctx.$ = jq(rec);
  vm.createContext(ctx);
  for (const fn of ['syncMachineProfileCheckbox', 'machineModeShowDefault']) {
    const a = src.indexOf('function ' + fn + '(');
    assert.notEqual(a, -1, fn);
    vm.runInContext(src.slice(a, src.indexOf('\n}\n', a) + 2), ctx);
  }
  ctx.syncMachineProfileCheckbox();
  assert.equal(lastOn(rec, '#routerToggleBtn'), true);
  assert.equal(lastOn(rec, '#laserToggleBtn'), false);
  ctx.grblParams = { $32: '1' };
  ctx.syncMachineProfileCheckbox();
  assert.equal(lastOn(rec, '#laserToggleBtn'), true);
  ctx.machineModeShowDefault();
  assert.equal(lastOn(rec, '#routerToggleBtn'), true);
  assert.equal(lastOn(rec, '#laserToggleBtn'), false);
  // the connect bar calls it when not connected
  assert.match(read('app/js/ui.js'), /if \(val == 0\) \{ \/\/ Not Connected Yet\n(?:\s*\/\/.*\n)*\s*if \(typeof machineModeShowDefault === 'function'\) machineModeShowDefault\(\);/);
});

test('$32= / $44= are sent in one place only (toggleMachineProfile), and that is called only from the confirmation of machineModeSelect', () => {
  const dir = path.join(__dirname, '..', 'app', 'js');
  const hits = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) {
    const s = read('app/js/' + f);
    for (const m of s.matchAll(/sendGcode\((['"`])\$(32|44)=/g)) hits.push(f + ':' + s.slice(0, m.index).split('\n').length);
    if (f !== 'grbl-settings.js') assert.ok(!/toggleMachineProfile\(/.test(s.replace(/\/\/.*$/gm, '')) || f === 'machine-toggles.js', f + ' calls toggleMachineProfile');
  }
  const gs = read('app/js/grbl-settings.js');
  const a = gs.indexOf('function toggleMachineProfile(');
  const b = gs.indexOf('\n}\n', a);
  const lineA = gs.slice(0, a).split('\n').length, lineB = gs.slice(0, b).split('\n').length;
  assert.equal(hits.length, 4, JSON.stringify(hits));
  for (const h of hits) {
    const [f, l] = h.split(':');
    assert.equal(f, 'grbl-settings.js');
    assert.ok(+l > lineA && +l < lineB, h + ' outside toggleMachineProfile');
  }
  const mt = read('app/js/machine-toggles.js').replace(/\/\/.*$/gm, '');
  const calls = [...mt.matchAll(/toggleMachineProfile\(/g)];
  assert.equal(calls.length, 1);
  assert.match(mt, /function machineModeSelect\(type\) \{[\s\S]*?machineConfirm\([\s\S]*?function\(\) \{\s*toggleMachineProfile\(type\);\s*\}\);\s*\}/);
  // the server never writes them either
  assert.ok(!/\$(32|44)=/.test(read('index.js')), 'index.js');
  // no load / connect path calls the old Grbl Settings profile picker
  for (const f of ['app/index.html', 'app/js/websocket.js', 'app/js/grbl-settings.js']) assert.ok(!/selectMachine\(/.test(read(f).replace(/\/\/.*$/gm, '')), f);
});

function saveCtx(params, inputs) {
  const src = read('app/js/grbl-settings.js');
  const sent = [];
  const confirms = [];
  const ctx = {
    grblParams: params,
    sent, confirms,
    sendGcode: (l) => sent.push(l),
    autoBackup() {},
    ucSettingText: (v) => ({ ok: true, text: String(v) }),
    ucNumWarn() {},
    grblSettingName: (k) => k,
    askToResetOnGrblSettingsChange() {},
    t: (k) => k,
    machineConfirm: (title, html, ok, fn) => confirms.push({ title, html, ok, fn }),
    Metro: { dialog: { open() {} } },
    setInterval: (fn) => { ctx.tick = fn; return 1; },
    clearInterval: () => { ctx.done = true; },
    run() { for (let i = 0; i < 50 && ctx.tick && !ctx.done; i++) ctx.tick(); },
  };
  ctx.$ = (sel) => {
    const m = /^#val-(\d+)-input$/.exec(sel);
    const o = { val: () => (m ? inputs[m[1]] : undefined), data: () => null, html: () => o };
    return o;
  };
  vm.createContext(ctx);
  const a = src.indexOf('function grblSaveSettings(');
  vm.runInContext(src.slice(a, src.indexOf('\n}\n', a) + 2), ctx);
  return ctx;
}

test('Grbl Settings "Simpan" with $32 / $44 changed in the table: a confirmation first - nothing sent until OK', () => {
  const c = saveCtx({ $32: '0', $44: '4', $100: '80' }, { 32: '1', 44: '4', 100: '81' });
  c.grblSaveSettings();
  assert.deepEqual(c.sent, [], 'nothing before the confirmation');
  assert.equal(c.confirms.length, 1);
  assert.match(c.confirms[0].html, /\$32 = 0 &rarr; 1/);
  c.confirms[0].fn();
  c.run();
  assert.deepEqual(c.sent, ['$32=1\n', '$100=81\n']);
  // other settings only: no extra question (unchanged behaviour)
  const d = saveCtx({ $32: '0', $100: '80' }, { 32: '0', 100: '81' });
  d.grblSaveSettings();
  d.run();
  assert.equal(d.confirms.length, 0);
  assert.deepEqual(d.sent, ['$100=81\n']);
});

// ---- the file suggestion ----

function modeCtx(params, cs) {
  const src = read('app/js/machine-toggles.js');
  const dialogs = [];
  const selected = [];
  const ctx = {
    grblParams: params,
    laststatus: cs === undefined ? null : { comms: { connectionStatus: cs } },
    t: (k) => k,
    Metro: { dialog: { create: (o) => { dialogs.push(o); return {}; } } },
    sendGcode: () => { throw new Error('the suggestion never sends'); },
    toggleMachineProfile: () => { throw new Error('never straight to toggleMachineProfile'); },
    dialogs, selected,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  ctx.machineModeSelect = (type) => selected.push(type); // the normal (confirming) path
  return ctx;
}

const LASER_M4 = { anyOn: true, m4: true, motionS: 0, distinctS: 0, maxPower: 1000 };
const LASER_S = { anyOn: true, m4: false, motionS: 400, distinctS: 30, maxPower: 1000 };
const ROUTER = { anyOn: true, m4: false, motionS: 0, distinctS: 0, maxPower: 12000 };
const NOSPINDLE = { anyOn: false, m4: false, motionS: 0, distinctS: 0, maxPower: 0 };

test('which files suggest which mode (only when connected and $32 known; never for an unclear file)', () => {
  const h = modeCtx({}).machineModeFileHint;
  assert.equal(h(LASER_M4, { $32: '0' }, 2), 'laser');
  assert.equal(h(LASER_S, { $32: '0' }, 2), 'laser');
  assert.equal(h(LASER_S, { $32: '1' }, 2), null, 'already laser');
  assert.equal(h(ROUTER, { $32: '1' }, 2), 'router');
  assert.equal(h(ROUTER, { $32: '0' }, 1), null, 'already router');
  assert.equal(h(LASER_M4, {}, 2), null, '$32 not read');
  assert.equal(h(LASER_M4, { $32: '0' }, 0), null, 'not connected');
  assert.equal(h(LASER_M4, { $32: '0' }, 3), null, 'not while a job runs');
  assert.equal(h(NOSPINDLE, { $32: '1' }, 2), null, 'no spindle / laser command: no guess');
  assert.equal(h({ anyOn: true, m4: false, motionS: 3, distinctS: 2, maxPower: 500 }, { $32: '1' }, 2), null, 'S on a few moves: unclear');
});

test('the suggestion: a dialog with a button that only opens the normal mode confirmation; once per file; never automatic', () => {
  const c = modeCtx({ $32: '0' }, 2);
  c.machineModeSuggest(LASER_M4, 'file-a');
  assert.equal(c.dialogs.length, 1);
  const d = c.dialogs[0];
  assert.equal(d.title, 'ui:machine.fileLaserTitle');
  assert.match(d.content, /ui:machine\.fileLaser/);
  assert.deepEqual(c.selected, [], 'nothing switched by itself');
  d.actions[0].onclick();
  assert.deepEqual(c.selected, ['laser'], 'the button -> machineModeSelect (its own confirmation)');
  assert.equal(d.actions[1].caption, 'ui:machine.fileKeep');
  c.machineModeSuggest(LASER_M4, 'file-a');
  assert.equal(c.dialogs.length, 1, 'once per file');
  c.machineModeSuggest(ROUTER, 'file-b');
  assert.equal(c.dialogs.length, 1, 'a router file in router mode: nothing');
  const r = modeCtx({ $32: '1' }, 2);
  r.machineModeSuggest(ROUTER, 'file-c');
  assert.equal(r.dialogs[0].title, 'ui:machine.fileRouterTitle');
  r.dialogs[0].actions[0].onclick();
  assert.deepEqual(r.selected, ['router']);
  // not connected at file open: nothing now, offered once $32 is read
  const n = modeCtx({}, 0);
  n.machineModeSuggest(LASER_M4, 'file-d');
  assert.equal(n.dialogs.length, 0);
  n.grblParams = { $32: '0' };
  n.laststatus = { comms: { connectionStatus: 2 } };
  n.machineModeSuggest(LASER_M4, 'file-d');
  assert.equal(n.dialogs.length, 1);
});

test('wired: a parsed file (laserPreviewSetup) and a fresh $32 (syncMachineProfileCheckbox) ask for the suggestion', () => {
  assert.match(read('app/js/laser-preview.js'), /function laserPreviewSetup\(obj, data\) \{[\s\S]*?if \(typeof machineModeSuggest === 'function'\) machineModeSuggest\(data && data\.laser, laserFileKey\(data\)\);/);
  assert.match(read('app/js/grbl-settings.js'), /function syncMachineProfileCheckbox\(\) \{[\s\S]*?if \(typeof machineModeSuggest === 'function' && typeof laserFileKey === 'function' && typeof laserPreview !== 'undefined' && laserPreview\.data\) machineModeSuggest\(laserPreview\.data\.laser, laserFileKey\(laserPreview\.data\)\);\n\}/);
});

test('texts in both languages', () => {
  const id = JSON.parse(read('app/i18n/ui.id.json')).machine;
  const en = JSON.parse(read('app/i18n/ui.en.json')).machine;
  for (const k of ['fileLaserTitle', 'fileLaser', 'fileToLaser', 'fileRouterTitle', 'fileRouter', 'fileToRouter', 'fileKeep', 'saveModeTitle', 'saveModeOk']) {
    assert.ok(id[k], 'id ' + k);
    assert.ok(en[k], 'en ' + k);
  }
  assert.equal(id.fileLaser, 'File ini tampak untuk laser – pindah ke mode Laser?');
});
