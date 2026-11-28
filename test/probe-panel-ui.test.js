// Bench 2.1.0 C2/C3/D: the Probe panel (app/js/probe-panel.js) - inline in
// the right column under the jog pad (never a dialog: the jog stays usable),
// the one way to probe: the ribbon Probe button, the DRO "..." items and the
// Wizard menu all open it; the OpenBuilds probing wizard is gone. The G-code
// and the runner are tested in probe-panel-plan.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');
const PANEL = read('app/js/probe-panel.js');
const UI = { id: JSON.parse(read('app/i18n/ui.id.json')), en: JSON.parse(read('app/i18n/ui.en.json')) };
const look = (o, k) => k.split('.').reduce((a, p) => (a && typeof a === 'object' ? a[p] : undefined), o);

test('C2: the panel is the right column\'s Probe tab (the default), next to the jog column - inline, not a dialog', () => {
  const colB = HTML.slice(HTML.indexOf('id="c5colB"'), HTML.indexOf('<div class="dialog'));
  assert.match(HTML, /<button type="button" class="c5rtab active" data-rtab="probe">/);
  const order = ['id="c5overrides"', 'id="c5rtabs"', 'data-rpane="probe"', 'id="probePanel"', 'id="probeTabs"', 'id="probePanelBody"', 'id="probePanelFoot"'];
  let last = -1;
  for (const s of order) {
    const i = colB.indexOf(s);
    assert.ok(i > last, s);
    last = i;
  }
  assert.ok(!/data-role="dialog"[^>]*id="probePanel"|id="probePanel"[^>]*data-role="dialog"/.test(HTML));
  assert.ok(!/Metro\.dialog\.(create|open)\([^)]*probePanel/.test(PANEL), 'the panel itself never opens as a dialog');
  // the tabs, Z first
  const tabs = [...HTML.matchAll(/<button type="button" class="probe-tab" data-tab="([a-z]+)" data-i18n="ui:probeP\.(\w+)">/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['z', 'xyz', 'x', 'y', 'center']);
  assert.ok(!HTML.includes('id="probeZCard"'), 'the one-click card became the Z tab');
});

test('C2: sized to the room left - the zoom from the middle column, then the right column down to the bottom; the body scrolls', () => {
  const layout = read('app/js/layout.js');
  const fit = layout.slice(layout.indexOf('function fitControlColumns()'), layout.indexOf('\n}\n', layout.indexOf('function fitControlColumns()')));
  assert.ok(fit.indexOf("probePanelFit()") < fit.indexOf('c5ControlZoom('), 'minimum before the zoom is worked out');
  assert.ok(fit.indexOf('probePanelFill(z)') > fit.indexOf("content.style.zoom = z === 1 ? '' : String(z);"), 'filled after');
  const css = read('app/css/layout.css');
  assert.match(css, /\.probe-body \{[^}]*overflow-y: auto;/);
  assert.match(css, /#c5colB \{\s*width: 300px;/, 'a fixed-width right column - the form never widens it');
  assert.match(PANEL, /colB\.style\.height = Math\.floor\(Math\.max\(200, room \/ z\)\) \+ 'px';/);
  // the open tab scrolls inside
  assert.match(css, /\.c5rpane \{\s*flex: 1 1 auto;\s*min-height: 0;\s*overflow-y: auto;/);
  // probePanelOpen picks the Probe tab
  assert.match(PANEL, /if \(typeof c5RightTab === 'function'\) c5RightTab\('probe'\);/);
});

test('C3: one way to probe - ribbon button, Wizard menu and DRO items open the panel; the OpenBuilds wizard is gone', () => {
  assert.match(HTML, /<button id="grblProbeMenu" class="ribbon-button" onclick="probePanelOpen\(\);"/);
  assert.match(HTML, /<li onclick="probePanelOpen\(\);"><a href="#"><i class="fas fa-podcast fa-rotate-180 fa-fw"><\/i> <span data-i18n="ui:wizards\.probe">/);
  for (const tab of ['x', 'y', 'z', 'xyz']) assert.ok(HTML.includes(`onclick="probePanelOpen('${tab}')"`), tab);
  for (const gone of ['openProbeDialog', 'openProbeXDialog', 'openProbeYDialog', 'openProbeZDialog', 'xyzProbeWindow', 'editCustomProbeDialog', 'probev2', 'holefinder', 'probe-z-zero.js', 'needsXYZProbe']) {
    assert.ok(!HTML.replace(/<!--[\s\S]*?-->/g, '').includes(gone), gone);
  }
  for (const f of ['app/wizards/probe', 'app/js/probe-z-zero.js', 'app/css/probev2.css', 'app/img/xyzprobe', 'app/img/illustrations/probe']) {
    assert.ok(!fs.existsSync(path.join(ROOT, f)), f);
  }
  assert.ok(!/runNewProbeBtn|confirmNewProbeBtn/.test(read('app/js/jog.js')));
  assert.ok(!('probe' in JSON.parse(read('app/i18n/wizards.id.json'))), 'the wizard strings went with it');
  // probePanelOpen: switches to the tab, shows Machine Control, highlights the panel
  const open = PANEL.slice(PANEL.indexOf('function probePanelOpen(tab)'), PANEL.indexOf('\n}\n', PANEL.indexOf('function probePanelOpen(tab)')));
  assert.match(open, /probePanelSelectTab\(tab\)/);
  assert.match(open, /addClass\('probe-flash'\)/);
});

test('every probeP text exists in Indonesian and English (literal keys, field labels, errors, failures, tabs)', () => {
  const keys = new Set();
  for (const m of PANEL.matchAll(/probeT\('([\w.]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]); // 'err.' + code: listed below
  const { PROBE_PANEL_FIELDS, PROBE_PANEL_COMMON } = require('../app/js/probe-panel.js');
  for (const tab of Object.keys(PROBE_PANEL_FIELDS)) {
    keys.add('what.' + tab);
    for (const f of PROBE_PANEL_FIELDS[tab]) {
      keys.add(f[1]);
      if (f[4]) keys.add(f[4]);
    }
  }
  for (const f of PROBE_PANEL_COMMON) {
    keys.add(f[1]);
    if (f[4]) keys.add(f[4]);
  }
  for (const c of ['LF', 'RF', 'LB', 'RB']) keys.add('corner' + c);
  for (const e of ['positive', 'slowFast', 'pulloffMax', 'dropPulloff', 'toolHole', 'bossReach']) keys.add('err.' + e);
  for (const f of ['active', 'nocable', 'noContact', 'guard', 'alarm', 'disconnected', 'stopped', 'incomplete']) keys.add('fail.' + f);
  for (const t of ['tabZ', 'tabXyz', 'tabX', 'tabY', 'tabCenter']) keys.add(t);
  assert.ok(keys.size > 70, keys.size);
  for (const k of keys) {
    for (const l of ['id', 'en']) assert.ok(typeof look(UI[l].probeP, k) === 'string', l + ' probeP.' + k);
  }
  assert.equal(UI.id.probeP.tabXyz, 'XYZ Pojok');
  assert.equal(UI.id.probeP.tabCenter, 'Tengah');
  assert.match(UI.id.probeP.plateNote, /jangka sorong/);
  assert.match(UI.id.probeP.moveProbe, /sejauh maks \{mm\} mm/);
});

test('settings per tab in localStorage "probePanel" - plate / wall / tool thickness start EMPTY (no default); the old Z plate is carried over once', () => {
  const store = {};
  const ctx = { localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } } };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js') + '\n' + read('app/js/probe-plan.js') + '\n' + PANEL, ctx);
  const s = ctx.probePanelLoad();
  assert.equal(s.tab, 'z');
  assert.equal(s.z.plate, null);
  for (const k of ['plateZ', 'wallX', 'wallY', 'toolDia']) assert.equal(s.xyz[k], null, k);
  assert.equal(s.x.plate, null);
  assert.equal(s.center.estDia, null);
  assert.equal(s.common.maxDist, 25);
  // the bench build's one-click Probe Z Zero plate
  store.probeZZero = JSON.stringify({ plate: 19.85, maxDist: 30, feed: 100, retract: 5 });
  assert.equal(ctx.probePanelLoad().z.plate, 19.85);
  assert.equal(ctx.probePanelLoad().common.maxDist, 30);
  store.probePanel = JSON.stringify({ tab: 'xyz', xyz: { corner: 'RB' } });
  assert.equal(ctx.probePanelLoad().tab, 'xyz');
  assert.equal(ctx.probePanelLoad().xyz.corner, 'RB');
  assert.equal(ctx.probePanelLoad().z.plate, null, 'once saved, the panel\'s own values only');
});

test('Mulai: only valid, touch-checked (Pn:P seen, then released), connected and Idle; Z starts at once, every other tab asks first with the path in the 3D View', () => {
  const upd = PANEL.slice(PANEL.indexOf('function probePanelUpdate(st)'), PANEL.indexOf('\n}\n', PANEL.indexOf('function probePanelUpdate(st)')));
  assert.match(upd, /if \(on && !running\) probePanel\.touched = true;/);
  assert.match(upd, /var can = v\.ok && probePanel\.touched && !on && !running && probePanelReady\(st\);/);
  const start = PANEL.slice(PANEL.indexOf('function probePanelStart()'), PANEL.indexOf('\n}\n', PANEL.indexOf('function probePanelStart()')));
  assert.match(start, /if \(s\.tab === 'z'\) \{\s*probePanelRun\(plan\);/);
  assert.ok(start.indexOf('probePreviewShow(plan, st)') < start.indexOf('Metro.dialog.create'));
  assert.match(start, /plan\.dirs\.map/);
  // the path goes when the question closes without a start (Batal, Esc)
  assert.match(start, /onClose: function\(\) \{\s*if \(!probePanel\.runner \|\| probePanel\.runner\.state !== 'running'\) probePreviewClear\(\);/);
  assert.match(PANEL, /function probePanelReady\(st\) \{\s*return !!\(st && st\.comms && st\.comms\.connectionStatus === 2 && \/\^Idle\/\.test/);
});

test('the runner\'s wiring: one short job per step (runJob isJob:false), prbResult in, jobComplete of a job WITHOUT a start time, every status', () => {
  assert.match(PANEL, /socket\.emit\('runJob', \{ data: lines\.join\('\\n'\), isJob: false, completedMsg: '' \}\);/);
  assert.match(PANEL, /socket\.on\('prbResult', function\(p\) \{\s*if \(probePanel\.runner\) probePanel\.runner\.onPrb\(p\);/);
  assert.match(PANEL, /if \(probePanel\.runner && d && d\.completed && !d\.failed && !d\.jobStartTime\) probePanel\.runner\.onJobComplete\(\);/);
  assert.match(read('app/js/websocket.js'), /if \(typeof probePanelUpdate === 'function'\) \{[^\n]*\n\s*probePanelUpdate\(status\);/);
  assert.match(PANEL, /if \(probePanel\.runner\) probePanel\.runner\.onStatus\(st\);/);
  // a failure: dialog with what to do, "Nol kerja tidak diubah", Buka Kunci after an alarm
  const fail = PANEL.slice(PANEL.indexOf('function probePanelFailDialog('), PANEL.indexOf('\n}\n', PANEL.indexOf('function probePanelFailDialog(')));
  assert.match(fail, /probeT\('zeroUnchanged'\)/);
  assert.match(fail, /socket\.emit\('clearAlarm', 2\)/);
});

test('the drawings (illustrations.js): one per tab, own SVG, arrows follow the corner / side / shape', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('app/js/illustrations.js').replace(/if \(typeof \$ === 'function'[\s\S]*?\n\}\n/, ''), ctx);
  const svg = (tab, o) => ctx.probeIllustrationSvg(tab, o);
  const corners = ['LF', 'RF', 'LB', 'RB'].map((c) => svg('xyz', { corner: c }));
  assert.equal(new Set(corners).size, 4, 'every corner its own drawing');
  assert.notEqual(svg('x', { side: '-' }), svg('x', { side: '+' }));
  assert.notEqual(svg('y', { side: '-' }), svg('y', { side: '+' }));
  assert.notEqual(svg('center', { mode: 'hole' }), svg('center', { mode: 'boss' }));
  assert.match(svg('x', { side: '-', plate: 3 }), /ps-plate/);
  assert.doesNotMatch(svg('x', { side: '-', plate: 0 }), /ps-plate/, 'no side plate drawn for conductive stock');
  for (const tab of ['z', 'xyz', 'x', 'y', 'center']) {
    const s = svg(tab, {});
    assert.match(s, /class="ps-probe"/, tab + ' has a probe arrow');
    assert.ok(!/<image|href="http|openbuilds/i.test(s));
  }
  const html = read('app/index.html');
  assert.ok(html.indexOf('src="js/illustrations.js"') < html.indexOf('src="js/probe-panel.js"'));
});
