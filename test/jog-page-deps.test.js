// The phone jog page (app/jog/index.html) loads only part of the window's
// scripts. Found 28 Nov (C9 live check): setWindowTitle() in main.js called
// recoveryEscapeHtml() from wizards/resume/resume.js, which the jog page does
// not load - so its 'status' handler threw on the first line, nostatusyet
// stayed true and nothing below ran: no DRO, no port list, no connection
// state on the phone. In v2.0.0 and v2.0.1 too (since 56536f6, job recovery).
// The same would have hit firmwareStatusLabel() (C6, mythos.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

function scriptsOf(html, base) {
  return [...read(path.join(APP, html)).matchAll(/<script[^>]*\ssrc="([^"]+)"/g)]
    .map((m) => path.normalize(path.join(APP, base, m[1])))
    .filter((f) => !/[\\/]lib[\\/]|socket\.io/.test(f) && fs.existsSync(f));
}
function allWizardScripts() {
  const out = [];
  (function walk(d) {
    for (const n of fs.readdirSync(d)) {
      const p = path.join(d, n);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (n.endsWith('.js')) out.push(path.normalize(p));
    }
  })(path.join(APP, 'wizards'));
  return out;
}
const defsIn = (files) => {
  const s = new Set();
  for (const f of files) for (const m of read(f).matchAll(/function\s+([A-Za-z_$][\w$]*)\s*\(/g)) s.add(m[1]);
  return s;
};

// Calls the jog page never reaches: main-window elements or guarded paths.
const MAIN_WINDOW_ONLY = {
  init3D: 'main.js: if (!isJogWidget) init3D()',
  drawMachineCoordinates: 'websocket.js: if (!isJogWidget)',
  storeJob: 'websocket.js: jobComplete/jobStopped return when typeof storeJob !== "function"',
  setMachineButton: 'grbl-settings.js: restoring a settings backup file (Grbl Settings tab)',
  fixGrblHALSettings: 'grbl-settings.js: same',
  selectMachine: 'grbl-settings.js: radio buttons of the Grbl Settings tab',
  xstepspermm: 'grbl-settings-templates.js: onclick in the Grbl Settings tab',
  ystepspermm: 'same', zstepspermm: 'same',
  init: 'grbl-settings-templates.js: the word "init(" inside a description',
  runCheckSize: 'jog.js: #chkSize, main window ribbon',
};

test('every function the jog page\'s scripts call is defined in a script it loads (or listed as main-window only)', () => {
  const jog = scriptsOf('jog/index.html', 'jog');
  const main = scriptsOf('index.html', '.');
  assert.ok(jog.some((f) => f.endsWith('main.js')) && jog.some((f) => f.endsWith('websocket.js')));
  const jogDefs = defsIn(jog);
  const elsewhere = [...defsIn([...new Set([...main, ...allWizardScripts()])].filter((f) => !jog.includes(f)))].filter((n) => !jogDefs.has(n));
  const missing = [];
  for (const f of jog) {
    const lines = read(f).split('\n');
    lines.forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      for (const n of elsewhere) {
        if (MAIN_WINDOW_ONLY[n]) continue;
        if (!new RegExp('(^|[^\\w$.])' + n.replace(/\$/g, '\\$') + '\\s*\\(').test(l)) continue;
        // a call guarded with typeof just above is fine
        if (new RegExp('typeof\\s+' + n).test(lines.slice(Math.max(0, i - 3), i + 1).join('\n'))) continue;
        missing.push(path.basename(f) + ':' + (i + 1) + ' ' + n);
      }
    });
  }
  assert.deepEqual(missing, []);
});

test('setWindowTitle() runs without wizards/resume/resume.js and still escapes', () => {
  const MAIN = read(path.join(APP, 'js', 'main.js'));
  const start = MAIN.indexOf('function setWindowTitle(');
  assert.notEqual(start, -1);
  const fnSrc = MAIN.slice(start, MAIN.indexOf('\n}\n', start) + 2);
  const helpers = [...MAIN.matchAll(/^function (windowTitleEscape)\([\s\S]*?\n}\n/gm)].map((m) => m[0]).join('\n');
  const html = {};
  const ctx = {
    $: (sel) => ({ html: (v) => { html[sel] = v; } }),
    document: {},
    nostatusyet: false,
    loadedFileName: '<img src=x onerror=alert(1)>.nc',
    laststatus: { driver: { version: '2.1.0' }, comms: { connectionStatus: 2, interfaces: { activePort: 'COM8' } } },
  };
  vm.createContext(ctx);
  vm.runInContext(helpers + '\n' + fnSrc, ctx);
  assert.equal(typeof ctx.recoveryEscapeHtml, 'undefined', 'as on the jog page');
  ctx.setWindowTitle({ driver: { version: '2.1.0' } });
  const shown = Object.values(html).join(' ');
  assert.ok(shown.includes('&lt;img src=x onerror=alert(1)&gt;.nc'), shown);
  assert.ok(!shown.includes('<img'), shown);
});
