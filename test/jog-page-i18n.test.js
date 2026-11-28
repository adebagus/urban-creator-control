// C9 regression (28 Nov): the phone jog page (app/jog/index.html) loads
// ui.js / websocket.js / jog.js / main.js, which call t() since C9 phase 2 -
// but it did not load i18n.js, so initSocket() threw "t is not defined" and
// the page never connected. And i18n.js fetched "i18n/<ns>.<lang>.json"
// relative to the PAGE, which from /jog/ is /jog/i18n/ (404).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

// the window scripts that call t()
const USES_T = fs.readdirSync(path.join(ROOT, 'app', 'js'))
  .filter((n) => n.endsWith('.js') && n !== 'i18n.js' && /\bt\('(ui|wizards|server):/.test(read('app/js/' + n)));

test('every page that loads a script calling t() loads js/i18n.js first (after jQuery)', () => {
  assert.ok(USES_T.includes('websocket.js') && USES_T.includes('ui.js'), USES_T.join(','));
  const pages = ['app/index.html', 'app/jog/index.html'];
  for (const p of pages) {
    const html = read(p);
    const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
    const i18n = srcs.findIndex((s) => /(^|\/)js\/i18n\.js$/.test(s));
    assert.notEqual(i18n, -1, p + ': loads js/i18n.js');
    const firstJq = srcs.findIndex((s) => /jquery\.min\.js$/.test(s));
    assert.ok(firstJq !== -1 && firstJq < i18n, p + ': jQuery before i18n.js');
    srcs.forEach((s, i) => {
      const name = s.split('/').pop();
      if (USES_T.includes(name)) assert.ok(i18n < i, p + ': i18n.js before ' + name);
    });
  }
});

function loadI18n(scriptSrc, lang) {
  const urls = [];
  const ctx = {
    localStorage: { getItem: () => lang, setItem() {} },
    console: { log() {} },
    document: { currentScript: scriptSrc ? { src: scriptSrc } : null },
    XMLHttpRequest: function() {
      let url;
      this.open = (m, u) => { url = u; urls.push(u); };
      this.send = () => {
        const rel = url.replace(/^https?:\/\/[^/]+\//, '');
        const f = path.join(ROOT, 'app', rel);
        this.status = fs.existsSync(f) ? 200 : 404;
        this.responseText = this.status === 200 ? fs.readFileSync(f, 'utf8') : '';
      };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/i18n.js'), ctx);
  return { ctx, urls };
}

test('i18n.js fetches the dictionaries next to itself, whichever page loaded it', () => {
  // the jog page: /jog/index.html with <script src="../js/i18n.js"> -> http://host/js/i18n.js
  const jog = loadI18n('http://192.168.1.15:4000/js/i18n.js', 'en');
  assert.ok(jog.urls.length >= 6);
  for (const u of jog.urls) assert.match(u, /^http:\/\/192\.168\.1\.15:4000\/i18n\/(ui|wizards|server)\.(id|en)\.json$/);
  assert.equal(jog.ctx.t('ui:log.wsStarted'), JSON.parse(read('app/i18n/ui.en.json')).log.wsStarted);
  // no currentScript (a test harness): relative, as before
  const bare = loadI18n(null, 'id');
  assert.ok(bare.urls.every((u) => /^i18n\//.test(u)), bare.urls.join(','));
});

test('the texts are switched on native DOMContentLoaded, whichever jQuery copy is current then', () => {
  // the jog page loads jQuery twice; a $(fn) on the first copy never fired there
  const listeners = {};
  const applied = [];
  const ctx = {
    localStorage: { getItem: () => 'en', setItem() {} },
    console: { log() {} },
    document: { readyState: 'loading', currentScript: null, addEventListener: (ev, fn) => { listeners[ev] = fn; } },
    // jQuery copy 1, present while i18n.js loads: its ready queue never runs
    $: function(x) { if (typeof x === 'function') return; return { find: () => ({ each() {} }), each() {} }; },
    XMLHttpRequest: function() { this.open = () => {}; this.send = () => { this.status = 404; }; },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/i18n.js'), ctx);
  assert.equal(typeof listeners.DOMContentLoaded, 'function', 'listens to DOMContentLoaded');
  // jQuery copy 2 replaced the global by then
  ctx.$ = function(x) { applied.push(x); return { find: () => ({ each() {} }), each() {} }; };
  listeners.DOMContentLoaded();
  assert.ok(applied.length > 0, 'applyI18n ran with the current $');
  // already loaded (a script added late): applied at once
  const late = { localStorage: ctx.localStorage, console: ctx.console, XMLHttpRequest: ctx.XMLHttpRequest, n: 0,
    document: { readyState: 'complete', addEventListener() { throw new Error('should not wait'); } } };
  late.$ = function() { late.n++; return { find: () => ({ each() {} }), each() {} }; };
  vm.createContext(late);
  vm.runInContext(read('app/js/i18n.js'), late);
  assert.ok(late.n > 0);
});
