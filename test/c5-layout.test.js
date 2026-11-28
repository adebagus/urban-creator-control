// C5 (2.1.0): the Machine Control layout (mockup r2, approved 28 Nov) and its
// new controls: the 3D View as the main area with a collapsible bottom panel,
// the right columns, the machine toggles, Probe Z Zero, the DRO's direct
// "-> X0" buttons, the window opening maximized, Grbl Settings straight to the
// table, the visual refresh (CSS only) and the dark theme's active/disabled
// contrast.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SRC } = require('./helpers/index-src');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');
const at = (s) => {
  const i = HTML.indexOf(s);
  assert.notEqual(i, -1, s);
  return i;
};

// ---------- structure ----------

test('layout: 3D View (left, main) with the bottom panel under it; middle: DRO, sliders with GANTI TOOL under them | MESIN, MODE; right: jog, inputs, Probe Z Zero', () => {
  // bench 2.1.0 C1: "Ganti Tool" under the Jog / Feed / Tool sliders (their
  // own column), MESIN and MODE stay where they are
  const order = ['id="c5main"', 'id="c5left"', 'id="c5view"', 'id="tab-three"', 'id="renderArea"', 'id="c5bottom" class="collapsed"', 'id="controlLogs"',
    'id="c5right"', 'id="jogcontrols"', 'id="c5colA"', 'class="drotable', 'id="c5ctl"', 'id="c5sliderCol"', 'id="c5sliders"', 'id="jrocell"', 'id="trocell"',
    'id="toolChangeCard"', 'id="atcTlsTczRow"', 'id="machineToggles"', 'id="hardLimitToggle"', 'id="laserToggleBtn"',
    'id="c5colB"', 'class="jogtable"', 'id="pinIndicators"', 'id="probeZCard"'];
  let last = -1;
  for (const s of order) {
    const i = at(s);
    assert.ok(i > last, s + ' in order');
    last = i;
  }
  // the 3D tab is gone (the view is always there); Log / Macro / Editor stay as tabs
  assert.ok(!HTML.includes('id="gcodeviewertab"'));
  for (const id of ['consoletab', 'macrostab', 'gcodeeditortab']) assert.ok(HTML.includes('id="' + id + '"'), id);
  assert.ok(HTML.includes('id="3dviewlabel"') && HTML.includes('id="3dviewicon"'), '3dview.js still has its "rendering..." label');
  // boxes the panels fill (viewer.js resizeControlPanels)
  assert.match(HTML, /<div id="c5view" data-c5-fill="true">/);
  assert.match(HTML, /<div class="content-holder" data-c5-fill="true">/);
  assert.match(read('app/js/viewer.js'), /var box = el\.closest \? el\.closest\('\[data-c5-fill\]'\) : null;/);
  // the div balance of the panel
  const panel = HTML.slice(at('<div id="manualControlPanel">'), at('<div id="grblPanel"')).replace(/<!--[\s\S]*?-->/g, '');
  assert.equal((panel.match(/<div\b/g) || []).length, (panel.match(/<\/div>/g) || []).length);
});

test('"Ganti Tool" (ATC / TLS / TCZ) away from the jog pad: middle column under the sliders, captioned like MESIN / MODE, hidden until Mythos', () => {
  const group = HTML.slice(at('<div id="toolChangeCard"'), at('<div id="machineToggles">'));
  // the sliders' column: sliders, then the group - nothing of MESIN / MODE in it
  const sliderCol = HTML.slice(at('<div id="c5sliderCol">'), at('<div id="machineToggles">'));
  assert.ok(sliderCol.includes('id="c5sliders"') && sliderCol.includes('id="toolChangeCard"'));
  assert.ok(!/hardLimitToggle|routerToggleBtn/.test(sliderCol));
  assert.match(group, /^<div id="toolChangeCard" class="tool-group" style="display: none;">\s*<div class="c5cap" data-i18n="ui:toolCard.caption">Ganti Tool<\/div>/);
  assert.match(group, /id="atcToggleBtn"/);
  assert.match(group, /onclick="tlsMeasure\(\)"/);
  assert.match(group, /sendGcode\('\$TCZ'\)/);
  const colB = HTML.slice(at('id="c5colB"'), at('id="probeZCard"') + 200);
  assert.ok(!/atcToggleBtn|tlsMeasure|\$TCZ/.test(colB), 'nothing of it near the jog buttons');
  assert.match(read('app/js/mythos.js'), /\$\('#toolChangeCard'\)\.toggle\(mythos\);/);
});

test('TLS asks first (stores the toolsetter position - the machine does not move), with "Jangan tanya lagi"; the Wizard menu turns it back on', () => {
  const store = {};
  const dialogs = [];
  const sent = [];
  const checked = { v: false };
  const ctx = {
    t: (k) => k, sendGcode: (g) => sent.push(g),
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    Metro: { dialog: { create: (o) => dialogs.push(o) } },
    $: (sel) => ({ is: () => checked.v, css() {}, find: () => ({ css() {} }) }),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/machine-toggles.js'), ctx);
  ctx.tlsMeasure();
  assert.equal(dialogs.length, 1);
  assert.deepEqual(sent, [], 'nothing before the answer');
  assert.match(dialogs[0].content, /ui:tls\.ask/);
  assert.match(dialogs[0].content, /id="tlsDontAsk"/);
  dialogs[0].actions[0].onclick();
  assert.deepEqual(sent, ['$TLS']);
  // "Jangan tanya lagi"
  ctx.tlsMeasure();
  checked.v = true;
  dialogs[1].actions[0].onclick();
  assert.equal(store.tlsConfirm, 'off');
  ctx.tlsMeasure();
  assert.equal(dialogs.length, 2, 'no question any more');
  assert.deepEqual(sent, ['$TLS', '$TLS', '$TLS']);
  // the menu entry turns it back on
  ctx.tlsConfirmToggle();
  assert.equal(store.tlsConfirm, 'on');
  ctx.tlsMeasure();
  assert.equal(dialogs.length, 3);
  assert.match(HTML, /<li id="tlsConfirmItem" onclick="tlsConfirmToggle\(\)"><a href="#"><span class="fas fa-check chk-mark icon"><\/span>/);
  // what the firmware does (GRBL_Mythos CHANGELOG_FIXED19: $TLS = store the current machine position)
  assert.match(JSON.parse(read('app/i18n/ui.id.json')).tls.ask, /mesin tidak bergerak/);
});

test('point 6: no Router/Laser row and no Hard Limit / Homing badges under the DRO - they are the right column\'s toggles', () => {
  const dro = HTML.slice(at('class="drotable'), at('id="c5ctl"'));
  assert.ok(!/routerToggleBtn|laserToggleBtn|hardLimitStatusBadge|homingStatusBadge/.test(dro));
  const toggles = HTML.slice(at('id="machineToggles"'), at('id="c5colB"'));
  for (const id of ['hardLimitToggle', 'hardLimitStatusBadge', 'homingToggle', 'homingStatusBadge', 'routerToggleBtn', 'laserToggleBtn']) {
    assert.ok(toggles.includes('id="' + id + '"'), id);
  }
  assert.match(toggles, /onclick="machineToggle\('hardlimit'\)"/);
  assert.match(toggles, /onclick="machineToggle\('homing'\)"/);
  assert.match(toggles, /onclick="machineModeSelect\('laser'\)"/);
});

test('DRO: "-> X0/Y0/Z0/A0" buttons; the old menu stays behind "..." (also on right-click); A follows the $309 lock', () => {
  for (const [ax, AX] of [['x', 'X'], ['y', 'Y'], ['z', 'Z'], ['a', 'A']]) {
    const btn = HTML.match(new RegExp('<button class="button light jogbtn dro-goto( a-axis-ctl)?" id="' + ax + 'GotoZeroBtn" onclick="droGotoZero\\(\'' + ax + '\'\\)"[^>]*><span class="[^"]+">&rarr; ' + AX + '0</span></button><button class="button light jogbtn dro-more( a-axis-ctl)?" id="' + ax + 'GotoMenuBtn"[^>]*><i class="fas fa-ellipsis-h"></i></button>\\s*<ul class="d-menu context drop-shadow drop-right" data-role="dropdown">'));
    assert.ok(btn, AX);
    assert.equal(!!btn[1], ax === 'a', AX + ' goto locked with A');
    assert.equal(!!btn[2], ax === 'a', AX + ' menu locked with A');
  }
  // the old menu's entries are still there
  assert.match(HTML, /id="gotoXzeroMpos"/);
  assert.match(HTML, /openProbeXDialog\(\)/);
  assert.match(read('app/js/layout.js'), /\$\('#' \+ ax \+ 'PosDro'\)\.on\('contextmenu'/);
  assert.match(read('app/js/goto-zero.js'), /if \(axis === 'a' && typeof mythosALocked === 'function' && mythosALocked\(\)\) return;/);
});

// ---------- "-> X0": the command sequences ----------

function gotoCtx() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('app/js/check-size.js') + '\n' + read('app/js/goto-zero.js'), ctx);
  return ctx;
}
const BASE = { offsetZ: -40, mode: 'work', homing: false, pullOff: 1, feedX: 4000, feedY: 3000, feedZ: 1000, feedA: 2000 };

test('-> X0 / -> Y0: Z up first when lower than the safe height (work Z 5, never down), then the axis; Z not lowered again', () => {
  const ctx = gotoCtx();
  const m = (o) => [...ctx.gotoZeroMoves(Object.assign({}, BASE, o))];
  assert.deepEqual(m({ axis: 'x', z: -2 }), ['$J=G90 G21 Z5.000 F1000', '$J=G90 G21 X0 F4000']);
  assert.deepEqual(m({ axis: 'y', z: 1.5 }), ['$J=G90 G21 Z5.000 F1000', '$J=G90 G21 Y0 F3000']);
  // already at or above the safe height: no Z move at all (never down)
  assert.deepEqual(m({ axis: 'x', z: 5 }), ['$J=G90 G21 X0 F4000']);
  assert.deepEqual(m({ axis: 'x', z: 30 }), ['$J=G90 G21 X0 F4000']);
  // the G53 option with homing on: the top of Z in machine coordinates (-$27)
  assert.deepEqual(m({ axis: 'x', z: -2, mode: 'g53', homing: true }), ['$J=G53 G21 Z-1.000 F1000', '$J=G90 G21 X0 F4000']);
  // G53 asked without homing: the work rule
  assert.deepEqual(m({ axis: 'y', z: -2, mode: 'g53', homing: false }), ['$J=G90 G21 Z5.000 F1000', '$J=G90 G21 Y0 F3000']);
});

test('-> Z0 straight to Z0; -> A0 straight to A0; all $J= at the jog slider speed (Stop Jog cancels them)', () => {
  const ctx = gotoCtx();
  assert.deepEqual([...ctx.gotoZeroMoves(Object.assign({}, BASE, { axis: 'z', z: 30 }))], ['$J=G90 G21 Z0 F1000']);
  assert.deepEqual([...ctx.gotoZeroMoves(Object.assign({}, BASE, { axis: 'z', z: -3 }))], ['$J=G90 G21 Z0 F1000']);
  assert.deepEqual([...ctx.gotoZeroMoves(Object.assign({}, BASE, { axis: 'a', z: -3 }))], ['$J=G90 A0 F2000']);
  for (const axis of ['x', 'y', 'z', 'a']) {
    for (const l of ctx.gotoZeroMoves(Object.assign({}, BASE, { axis, z: -1 }))) assert.match(l, /^\$J=/);
  }
  const src = read('app/js/goto-zero.js');
  assert.match(src, /feedX: jogRateX,\s*feedY: jogRateY,\s*feedZ: jogRateZ,\s*feedA: jogRateA/);
  assert.match(src, /socket\.emit\('runCommand', lines\.join\('\\n'\)\)/, 'the operator queue (jog), not runJob');
});

test('Check Size still produces exactly the same moves (its safe-Z part is now shared)', () => {
  const ctx = gotoCtx();
  const plan = ctx.checkSizeMoves({ minX: 0, maxX: 10, minY: 0, maxY: 5, x: 2, y: 3, z: -1, offsetZ: 0, mode: 'work', homing: false, feedXY: 1000, feedZ: 500 });
  assert.deepEqual([...plan.lines], ['$J=G90 G21 Z5.000 F500', '$J=G90 G21 X0.000 Y0.000 F1000', '$J=G90 G21 X10.000 Y0.000 F1000', '$J=G90 G21 X10.000 Y5.000 F1000',
    '$J=G90 G21 X0.000 Y5.000 F1000', '$J=G90 G21 X0.000 Y0.000 F1000', '$J=G90 G21 X2.000 Y3.000 F1000', '$J=G90 G21 Z-1.000 F500']);
});

// ---------- Probe Z Zero ----------

test('Probe Z Zero: no default plate thickness (required, > 0); defaults 25 mm / F100 / 5 mm; the sequence', () => {
  const pz = require('../app/js/probe-z-zero');
  assert.deepEqual(pz.PROBE_Z_DEFAULTS, { maxDist: 25, feed: 100, retract: 5 });
  assert.equal(pz.probeZParse({ plate: '', maxDist: 25, feed: 100, retract: 5 }), null, 'empty plate');
  assert.equal(pz.probeZParse({ plate: '0', maxDist: 25, feed: 100, retract: 5 }), null, 'zero');
  assert.equal(pz.probeZParse({ plate: '-1', maxDist: 25, feed: 100, retract: 5 }), null);
  assert.deepEqual(pz.probeZParse({ plate: '19,85', maxDist: '25', feed: '100', retract: '5' }), { plate: 19.85, maxDist: 25, feed: 100, retract: 5 }, 'Indonesian comma');
  assert.deepEqual(pz.probeZLines({ plate: 19.85, maxDist: 25, feed: 100, retract: 5 }),
    ['G21', 'G91', 'G38.2 Z-25 F100', 'G90', 'G10 L20 P0 Z19.85', 'G91', 'G0 Z5', 'G90']);
  // nothing stored -> plate null (the first click opens the settings)
  const ctx = { localStorage: { getItem: () => null, setItem() {} }, $: () => ({ html() {}, text() {} }), t: (k) => k };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/probe-z-zero.js'), ctx);
  assert.equal(ctx.probeZSettings().plate, null);
  assert.equal(ctx.probeZSettings().maxDist, 25);
  // "Mulai" only after the probe input was seen on (Pn:P)
  const src = read('app/js/probe-z-zero.js');
  assert.match(src, /cls: 'js-dialog-close success probe-z-go disabled'/);
  assert.match(src, /if \(on\) probeZ\.touched = true;/);
  assert.match(src, /\.prop\('disabled', !probeZ\.touched\)/);
  assert.match(read('app/i18n/ui.id.json'), /"plateHint1": "Ukur plat dengan jangka sorong\."/);
  assert.match(read('app/i18n/ui.id.json'), /"plateHint2": "Salah isi = kedalaman potong salah\."/);
});

test('Probe Z Zero: a miss (prbResult state 0 / ALARM) shows the Indonesian message; success logs Z = plate', () => {
  const src = read('app/js/probe-z-zero.js');
  assert.match(src, /socket\.on\('prbResult', function\(p\) \{/);
  assert.match(src, /probeZFailed\('5'\)/);
  assert.match(src, /status\.comms\.connectionStatus === 5\) \{\s*probeZFailed/);
  const id = JSON.parse(read('app/i18n/ui.id.json')).probeZ;
  assert.match(id.failNoContact, /Mata pisau tidak menyentuh plat/);
  assert.match(id.failNoContact, /ALARM:5/);
  assert.match(id.failNoContact, /Buka Kunci/);
});

// ---------- machine toggles ----------

function machineCtx(params) {
  const sent = [];
  const dialogs = [];
  const ctx = {
    grblParams: params, t: (k) => k,
    sendGcode: (g) => sent.push(g),
    setTimeout: (fn) => fn(),
    Metro: { dialog: { create: (o) => dialogs.push(o) } },
    toggleMachineProfile: (type) => sent.push('profile:' + type),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/machine-toggles.js'), ctx);
  return { ctx, sent, dialogs };
}

test('Homing / Hard Limit ON asks first (switches fitted and tested), OFF goes at once; $$ read back', () => {
  let m = machineCtx({ $21: '0', $22: '0' });
  m.ctx.machineToggle('homing');
  assert.deepEqual(m.sent, [], 'nothing before the confirmation');
  assert.equal(m.dialogs.length, 1);
  assert.match(m.dialogs[0].content, /machine\.homingOnWarn/);
  assert.match(m.dialogs[0].content, /\$22 = 0 &rarr; 1/);
  m.dialogs[0].actions[0].onclick();
  assert.deepEqual(m.sent, ['$22=1', '$$']);
  m = machineCtx({ $21: '0', $22: '1' });
  m.ctx.machineToggle('hardlimit');
  assert.match(m.dialogs[0].content, /machine\.hardLimitOnWarn/);
  m = machineCtx({ $21: '1', $22: '1' });
  m.ctx.machineToggle('hardlimit');
  m.ctx.machineToggle('homing');
  assert.equal(m.dialogs.length, 0);
  assert.deepEqual(m.sent, ['$21=0', '$$', '$22=0', '$$']);
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).machine.homingOnWarn,
    '<b>Homing butuh limit switch terpasang dan teruji.</b> Tanpa switch, mesin akan terkunci (ALARM) setelah restart.');
});

test('Router / Laser asks first, naming the settings that change; already in that mode: nothing', () => {
  let m = machineCtx({ $32: '0', $44: '4' });
  assert.deepEqual(JSON.parse(JSON.stringify(m.ctx.machineModeChanges('laser', { $32: '0', $44: '4' }))), [{ key: '$32', from: '0', to: '1' }, { key: '$44', from: '4', to: '0' }]);
  m.ctx.machineModeSelect('laser');
  assert.match(m.dialogs[0].content, /\$32 = 0 &rarr; 1/);
  assert.match(m.dialogs[0].content, /\$44 = 4 &rarr; 0/);
  assert.deepEqual(m.sent, []);
  m.dialogs[0].actions[0].onclick();
  assert.deepEqual(m.sent, ['profile:laser']);
  m = machineCtx({ $32: '0', $44: '4' });
  m.ctx.machineModeSelect('router');
  assert.equal(m.dialogs.length, 0, 'already Router');
  // the buttons show the mode from every $32 line
  assert.match(read('app/js/grbl-settings.js'), /syncLimitStatusBadges\(\);\n  \/\/ C5:[^\n]*\n[^\n]*\n  syncMachineProfileCheckbox\(\);/);
});

// ---------- window, Grbl Settings, load order ----------

test('the window opens maximized (taskbar visible, not fullscreen) and fits a 1366x768 work area', () => {
  const ws = SRC.indexOf('jogWindow = new BrowserWindow({');
  const win = SRC.slice(ws, SRC.indexOf('jogWindow.loadURL(', ws));
  assert.match(win, /minHeight: 600,/);
  assert.match(win, /minWidth: 1024,/);
  assert.match(win, /jogWindow\.maximize\(\);/);
  assert.match(win, /fullscreen: false,/);
  assert.doesNotMatch(win, /setFullScreen\(true\)/);
});

test('Grbl Settings goes straight to the table: no Basic page, no Basic/Advanced tabs', () => {
  const gs = read('app/js/grbl-settings.js');
  const tpl = gs.slice(gs.indexOf('function grblPopulate('), gs.indexOf('</form>', gs.indexOf('function grblPopulate(')));
  assert.ok(!/grblSettingsBasicTab|grbl-settings-basic|simpleprofile_router|Basic Settings/.test(tpl));
  assert.match(tpl, /<div id="grbl-settings-advanced" style="overflow-y: scroll;/);
  assert.doesNotMatch(tpl, /id="grbl-settings-advanced" style="display: none/);
});

test('slider callbacks in the HTML survive Metro building them before layout.js loads (it froze the window)', () => {
  // Metro runs data-on-change-value while it builds the slider, before the
  // app scripts after it are loaded: an unguarded call threw ~200 times a second
  const hooks = HTML.match(/data-on-change-value="[^"]*"/g) || [];
  assert.equal(hooks.length, 3);
  for (const h of hooks) assert.match(h, /typeof sliderValueLabel === 'function' && sliderValueLabel\('(jro|fro|tro)', arguments\[0\]\)/);
  assert.ok(HTML.indexOf('src="js/layout.js"') > HTML.indexOf('src="lib/metro4/js/metro.min.js"'));
  for (const id of ['jro', 'fro', 'tro']) assert.match(HTML, new RegExp('<input id="' + id + '"[^>]*data-hint="false"'));
});

// ---------- the look: refresh.css, dark contrast, wide screens ----------

test('visual refresh is CSS only: soft buttons, radii without !important (Stop Jog stays round), panels as cards', () => {
  const css = read('app/css/refresh.css');
  assert.match(css, /\.button:not\(\.alert\):not\(\.success\) \{\s*border: 1px solid var\(--uc-border\) !important;/);
  assert.match(css, /\.button,\n\.ribbon-button,\n\.ribbon-icon-button \{\n  border-radius: var\(--uc-radius\);\n\}/);
  assert.match(HTML, /id="stopJog"[^>]*style="[^"]*border-radius: 50%/);
  assert.match(css, /#c5colA,\n#c5colB \{[^}]*box-shadow: var\(--uc-shadow\);/);
  assert.ok(HTML.indexOf('css/refresh.css') > HTML.indexOf('css/main.css'));
});

test('dark theme: disabled looks disabled (dark.css had opacity 1) and the jog distance labels are readable - as in the light theme', () => {
  const css = read('app/css/refresh.css');
  assert.match(css, /body\.theme_dark \.button:disabled,\nbody\.theme_dark \.button\.disabled \{\n  opacity: 0\.45 !important;/);
  assert.match(css, /\.button:disabled,\n\.button\.disabled,/, 'the same rule for the light theme');
  assert.match(css, /body\.theme_dark \.jogdistXYZ\.fg-gray,\nbody\.theme_dark #distCONTlabel\.fg-gray \{\n  color: #d5d8dc !important;/);
  assert.match(read('app/css/themes/dark.css'), /\.theme_dark \.button\.disabled, \.theme_dark \.button:disabled[^{]*\{\n  opacity: 1;/, 'the cause, still in dark.css');
});

test('wide screens: the control columns scale in proportion within 48% of the width; the bottom panel docks under them', () => {
  const { c5ControlZoom } = require('../app/js/layout');
  assert.equal(c5ControlZoom({ winW: 1366, availH: 900, naturalH: 460, naturalW: 760 }), 1, 'below 1600: as designed');
  assert.equal(c5ControlZoom({ winW: 1920, availH: 600, naturalH: 470, naturalW: 760 }), 1.21, 'width-limited (0.48 x 1920 / 760)');
  assert.equal(c5ControlZoom({ winW: 1920, availH: 500, naturalH: 460, naturalW: 600 }), 1.08, 'height-limited');
  assert.equal(c5ControlZoom({ winW: 2560, availH: 2000, naturalH: 460, naturalW: 600 }), 1.45, 'capped');
  assert.equal(c5ControlZoom({ winW: 1920, availH: 300, naturalH: 460, naturalW: 760 }), 1, 'never smaller');
  const lj = read('app/js/layout.js');
  assert.match(lj, /var dock = wide && room >= C5_DOCK_MIN_H;/);
  assert.match(lj, /content\.style\.zoom = z === 1 \? '' : String\(z\);/);
});
