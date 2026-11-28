// C6 + C7 (2.1.0): GRBL Mythos is recognised from $I and gets its own mode.
//
// C6: the board answers $I with "[VER:1.1f.20261126.53AS.4A-AS:Grbl Mythos ]"
//     ("Grbl Mythos " is a literal in the firmware's report_build_info, the
//     user's build info follows it). Troubleshooting showed "gnea 1.1f
//     (20261126)"; it now names the firmware and its variant 3A / 4A / 4A-AS.
// C7: on Mythos the Inputs panel shows the E-stop (Pn:R, PB5) and - with
//     $309=1 - the Y2 limit (Pn:A, autosquare branch 3cc7224), and hides the
//     Door Sensor (Mythos compiles no door input). With $309=1 the A output
//     drives the second Y motor: A+/A-/set-zero A are disabled and the A DRO
//     reads "A = Y2 (auto-square)" (the firmware rejects any A word but A0
//     with error:33 in that mode - AUTOSQUARE.md section 3).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createSim, SRC } = require('./helpers/serial-sim');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// ---------- server: $I ----------

function parseBuild(line) {
  const s = SRC.indexOf('function parseMythosBuild(');
  assert.notEqual(s, -1, 'parseMythosBuild() missing');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(SRC.slice(s, SRC.indexOf('\n}\n', s) + 2), ctx);
  return { ...ctx.parseMythosBuild(line) };
}

test('C6: the build and the axis variant are read from the [VER:] line', () => {
  assert.deepEqual(parseBuild('[VER:1.1f.20261126.53AS.4A-AS:Grbl Mythos ]'), { build: '53AS', axes: '4A-AS' });
  assert.deepEqual(parseBuild('[VER:1.1f.20261126.53AS.4A:Grbl Mythos ]'), { build: '53AS', axes: '4A' });
  assert.deepEqual(parseBuild('[VER:1.1f.20261123.53.3A:Grbl Mythos ]'), { build: '53', axes: '3A' });
  assert.deepEqual(parseBuild('[VER:1.1f.20261126.53AS.4A.ISRDIAG:Grbl Mythos ]'), { build: '53AS.ISRDIAG', axes: '4A' });
  // before FIXED35 there was no axis tag
  assert.deepEqual(parseBuild('[VER:1.1f.20260807.31f:Grbl Mythos ]'), { build: '31f', axes: '' });
  assert.deepEqual(parseBuild('[VER:1.1h.20190825:]'), { build: '', axes: '' });
  assert.deepEqual(parseBuild('[VER:1.1f.20170801]'), { build: '', axes: '' });
});

test('C6: through the real serial handler - $I marks Mythos and stores build + variant', () => {
  const sim = createSim();
  sim.rx('[VER:1.1f.20261126.53AS.4A-AS:Grbl Mythos ]');
  const fw = sim.ctx.status.machine.firmware;
  assert.equal(fw.variant, 'mythos');
  assert.equal(fw.build, '53AS');
  assert.equal(fw.axes, '4A-AS');
  assert.equal(fw.date, '20261126');
});

test('C6: a plain Grbl $I leaves variant / build / axes empty', () => {
  const sim = createSim();
  sim.ctx.status.machine.firmware.variant = '';
  sim.rx('[VER:1.1h.20190825:]');
  const fw = sim.ctx.status.machine.firmware;
  assert.equal(fw.variant, '');
  assert.equal(fw.build || '', '');
  assert.equal(fw.axes || '', '');
});

test('C6: the firmware status has build/axes fields and closing the port clears them', () => {
  const struct = SRC.slice(SRC.indexOf('    firmware: {\n      type: "",'), SRC.indexOf('blockBufferSize: 0,'));
  assert.match(struct, /build: "",/);
  assert.match(struct, /axes: "",/);
  const stopPort = SRC.slice(SRC.indexOf('function stopPort('), SRC.indexOf('function stopPort(') + 3000);
  assert.match(stopPort, /status\.machine\.firmware\.build = "";/);
  assert.match(stopPort, /status\.machine\.firmware\.axes = "";/);
});

// ---------- client: mythos.js ----------

function makeDom() {
  const els = {};
  const el = (sel) => {
    if (!els[sel]) els[sel] = { attrs: {}, classes: new Set(), shown: undefined, text: undefined, html: undefined };
    return els[sel];
  };
  function wrap(sel) {
    const e = el(sel);
    const api = new Proxy({}, {
      get(_, name) {
        switch (name) {
          case 'length': return 1;
          case 'attr': return (k, v) => { if (v === undefined) return e.attrs[k]; e.attrs[k] = v; return api; };
          case 'removeAttr': return (k) => { delete e.attrs[k]; return api; };
          case 'show': return () => { e.shown = true; return api; };
          case 'hide': return () => { e.shown = false; return api; };
          case 'toggle': return (on) => { e.shown = !!on; return api; };
          case 'addClass': return (c) => { e.classes.add(c); return api; };
          case 'removeClass': return (c) => { e.classes.delete(c); return api; };
          case 'toggleClass': return (c, on) => { if (on) e.classes.add(c); else e.classes.delete(c); return api; };
          case 'text': return (t) => { if (t === undefined) return e.text; e.text = t; return api; };
          case 'html': return (t) => { if (t === undefined) return e.html; e.html = t; return api; };
          default: return () => api;
        }
      },
    });
    return api;
  }
  return { $: wrap, el };
}

function loadMythos(firmware, params) {
  const dom = makeDom();
  const ctx = {
    $: dom.$, console: { log() {} },
    grblParams: params || {},
    laststatus: { machine: { firmware: firmware } },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/mythos.js'), ctx);
  return { ctx, dom };
}

const MYTHOS_4AAS = { type: 'grbl', platform: 'gnea', variant: 'mythos', version: '1.1f', date: '20261126', build: '53AS', axes: '4A-AS' };
const PLAIN = { type: 'grbl', platform: 'gnea', variant: '', version: '1.1h', date: '20190825', build: '', axes: '' };

test('C6: Troubleshooting names Mythos and its variant; other firmware keeps the old text', () => {
  const { ctx } = loadMythos(MYTHOS_4AAS);
  assert.equal(ctx.firmwareStatusLabel(MYTHOS_4AAS), 'GRBL Mythos 1.1f · 4A-AS (build 20261126.53AS)');
  assert.equal(ctx.firmwareStatusLabel({ ...MYTHOS_4AAS, axes: '3A', build: '53' }), 'GRBL Mythos 1.1f · 3A (build 20261126.53)');
  // banner seen, $I not answered yet
  assert.equal(ctx.firmwareStatusLabel({ ...MYTHOS_4AAS, date: '', build: '', axes: '' }), 'GRBL Mythos 1.1f');
  assert.equal(ctx.firmwareStatusLabel(PLAIN), 'gnea 1.1h (20190825)');
  // not connected / not identified: a dash, not "  ()"
  assert.equal(ctx.firmwareStatusLabel({ type: '', platform: '', version: '', date: '' }), '-');
  assert.equal(ctx.firmwareStatusLabel(null), '-');
});

test('C7: auto-square (A = Y2) is on only for Mythos with $309=1', () => {
  assert.equal(loadMythos(MYTHOS_4AAS, { $309: '1' }).ctx.mythosALocked(), true);
  assert.equal(loadMythos(MYTHOS_4AAS, { $309: '0' }).ctx.mythosALocked(), false);
  assert.equal(loadMythos(MYTHOS_4AAS, {}).ctx.mythosALocked(), false, '$$ not read yet');
  // the same number may mean something else on another firmware
  assert.equal(loadMythos(PLAIN, { $309: '1' }).ctx.mythosALocked(), false);
});

function applied(firmware, params) {
  const { ctx, dom } = loadMythos(firmware, params);
  ctx.applyMythosMode({ machine: { firmware } });
  return dom.el;
}

test('C7: Mythos with $309=1 - E-stop and Y2 rows shown, Door and the RST tally hidden, A locked with its label', () => {
  const el = applied(MYTHOS_4AAS, { $309: '1' });
  assert.equal(el('#inputRowEstop').shown, true);
  assert.equal(el('#inputRowY2').shown, true);
  assert.equal(el('#inputRowDoor').shown, false);
  assert.equal(el('.resetpin').shown, false, 'Pn:R is the E-stop on Mythos - not shown twice');
  assert.equal(el('#inputYLabel').text, 'Y1-Limit');
  assert.equal(el('.a-axis-ctl').attrs.disabled, true);
  assert.match(el('.a-axis-ctl').attrs.title, /A = Y2 \(auto-square\)/);
  assert.equal(el('#aY2Label').shown, true);
  assert.equal(el('#aPos').shown, false);
});

test('C7: Mythos with $309=0 - E-stop shown, no Y2 row, Door hidden, A free', () => {
  const el = applied(MYTHOS_4AAS, { $309: '0' });
  assert.equal(el('#inputRowEstop').shown, true);
  assert.equal(el('#inputRowY2').shown, false);
  assert.equal(el('#inputRowDoor').shown, false);
  assert.equal(el('#inputYLabel').text, 'Y-Limit');
  assert.notEqual(el('.a-axis-ctl').attrs.disabled, true);
  assert.equal(el('.a-axis-ctl').attrs.title, undefined);
  assert.equal(el('#aY2Label').shown, false);
  assert.equal(el('#aPos').shown, true);
});

test('C7: other firmware - the panel is as before (Door and RST shown, no E-stop / Y2 rows)', () => {
  const el = applied(PLAIN, { $309: '1' });
  assert.equal(el('#inputRowEstop').shown, false);
  assert.equal(el('#inputRowY2').shown, false);
  assert.equal(el('#inputRowDoor').shown, true);
  assert.equal(el('.resetpin').shown, true);
  assert.notEqual(el('.a-axis-ctl').attrs.disabled, true);
});

test('C7: the A lock survives setJogPanel, which re-enables every .jogbtn on each status', () => {
  const ui = read('app/js/ui.js');
  const start = ui.indexOf('function setJogPanel(');
  let depth = 0, end = -1;
  for (let i = ui.indexOf('{', start); i < ui.length; i++) {
    if (ui[i] === '{') depth++;
    else if (ui[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  const { ctx, dom } = loadMythos(MYTHOS_4AAS, { $309: '1' });
  ctx.editor = null;
  ctx.controllerIsBusy = () => false;
  vm.runInContext(ui.slice(start, end), ctx);
  ctx.setJogPanel(2, { machine: { firmware: MYTHOS_4AAS } });
  assert.equal(dom.el('.jogbtn').attrs.disabled, false, 'the other jog buttons are enabled');
  assert.equal(dom.el('.a-axis-ctl').attrs.disabled, true, 'A stays disabled');
});

// ---------- wiring ----------

test('C7: index.html - the new rows, the A label, and the A controls carry .a-axis-ctl', () => {
  const html = read('app/index.html');
  assert.match(html, /<tr id="inputRowEstop"[^>]*>[\s\S]*?class="tally alert pinstatus estoppin"/);
  assert.match(html, /<tr id="inputRowY2"[^>]*>[\s\S]*?class="tally alert pinstatus y2pin"/);
  assert.match(html, /<tr id="inputRowDoor">[\s\S]*?doorpin/);
  assert.match(html, /id="inputYLabel">Y-Limit</);
  assert.match(html, /id="aY2Label"[^>]*>A = Y2 \(auto-square\)</);
  // distAAxis: the "A: 10°" step selector (C11 review: dimmed with the rest)
  for (const id of ['aP', 'aM', 'aSetZeroBtn', 'aGotoMenuBtn', 'distAAxis']) {
    assert.match(html, new RegExp('<button [^>]*class="[^"]*a-axis-ctl[^"]*"[^>]*id="' + id + '"|<button [^>]*id="' + id + '"[^>]*class="[^"]*a-axis-ctl'), id);
  }
  const scripts = [...html.matchAll(/src="js\/([a-z-]+)\.js"/g)].map((m) => m[1]);
  assert.ok(scripts.includes('mythos'), 'mythos.js is loaded');
});

test('C7: websocket.js - Pn:A lights the Y2 row, Pn:R the E-stop row; Troubleshooting uses the label, as text', () => {
  const ws = read('app/js/websocket.js');
  // C9: the badge text comes from app/i18n/ui.<lang>.json
  assert.match(ws, /case 'A':\s*\n\s*\$\('\.y2pin'\)\.removeClass\('success'\)\.addClass\('alert'\)\.html\(t\('ui:pin\.triggered'\)\)/);
  // C14: Pn:R is the E-stop only on Mythos (grblHAL's is Pn:E, its own case)
  assert.match(ws, /case 'R':[\s\S]{0,200}if \(isMythosFirmware\(status\.machine\.firmware\)\) \{\s*\$\('\.estoppin'\)\.removeClass\('success'\)\.addClass\('alert'\)\.html\(t\('ui:pin\.triggered'\)\)/);
  assert.match(ws, /case 'E':\s*\n\s*\$\('\.estoppin'\)\.removeClass\('success'\)\.addClass\('alert'\)\.html\(t\('ui:pin\.triggered'\)\) \/\/ grblHAL/);
  assert.match(ws, /\$\("#firmwareversionstatus"\)\.text\(firmwareStatusLabel\(status\.machine\.firmware\)\)/);
  assert.match(ws, /applyMythosMode\(status\)/);
});

test('C7: jog.js - A+/A-, the A DRO and its Enter handler do nothing while A = Y2 (keyboard shortcuts trigger the same handlers)', () => {
  const jog = read('app/js/jog.js');
  for (const sel of ["\\$\\('\\.aM'\\)\\.on\\('touchstart mousedown'", "\\$\\('\\.aP'\\)\\.on\\('touchstart mousedown'", '\\$\\("#aPosDro"\\)\\.click\\(', "\\$\\('#aPosInput'\\)\\.on\\('keypress'"]) {
    const m = jog.match(new RegExp(sel + '[^\\n]*\\n([\\s\\S]{0,400})'));
    assert.ok(m, sel);
    assert.match(m[1], /if \(mythosALocked\(\)\)/, sel + ' is guarded');
  }
});
