// Bench 2.1.0 (UC-100) B9: when the port dropped the ribbon re-laid itself
// out (Connect bar, Run / Pause / Stop) and a click meant for "Hentikan Job"
// landed on "Pindai Jaringan" that had just moved under the cursor. Now a
// click in the ribbon is ignored for 1 s after its layout changed (the
// connection state - setConnectBar's val - changed), and the ribbon is shown
// dimmed meanwhile. Stop / E-stop are never swallowed: stopping is never the
// wrong thing to land on.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

function load() {
  let now = 1000000;
  const classes = new Set();
  const listeners = [];
  const timers = [];
  const ctx = {
    Date: { now: () => now },
    setTimeout: (fn, ms) => { timers.push({ fn, at: now + ms }); return timers.length; },
    clearTimeout: () => {},
    document: { addEventListener: (ev, fn, capture) => listeners.push({ ev, fn, capture }) },
    $: (sel) => ({
      addClass: (c) => classes.add(sel + '.' + c),
      removeClass: (c) => classes.delete(sel + '.' + c),
    }),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/ribbon-guard.js'), ctx);
  const el = (inRibbon, stop) => ({
    closest: (s) => {
      if (/#stopBtn/.test(s) && stop) return {};
      if (s === '#section-jog' && inRibbon) return {};
      return null;
    },
  });
  const click = (target) => {
    const ev = { target, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
    for (const l of listeners) if (l.ev === 'click') l.fn(ev);
    return ev;
  };
  const advance = (ms) => {
    now += ms;
    for (const t of timers.splice(0)) { if (t.at <= now) t.fn(); else timers.push(t); }
  };
  return { ctx, classes, listeners, click, el, advance };
}

test('a capture-phase click listener on the document', () => {
  const { listeners } = load();
  assert.equal(listeners.filter((l) => l.ev === 'click' && l.capture === true).length, 1);
});

test('state change -> ribbon clicks swallowed for 1 s, then normal again; dimmed meanwhile', () => {
  const h = load();
  h.ctx.ribbonLayoutChanged(3); // the first state seen: nothing moved yet
  assert.equal(h.click(h.el(true)).stopped, false);
  h.ctx.ribbonLayoutChanged(3); // same state, every status report
  assert.equal(h.click(h.el(true)).stopped, false);
  h.ctx.ribbonLayoutChanged(0); // port lost: the ribbon re-lays itself out
  assert.ok(h.classes.has('#section-jog.ribbon-settling'));
  const ev = h.click(h.el(true));
  assert.equal(ev.stopped, true);
  assert.equal(ev.prevented, true);
  h.advance(600);
  assert.equal(h.click(h.el(true)).stopped, true, 'still settling at 600 ms');
  h.advance(500);
  assert.equal(h.click(h.el(true)).stopped, false, 'after 1 s');
  assert.ok(!h.classes.has('#section-jog.ribbon-settling'));
});

test('outside the ribbon (jog pad, DRO, dialogs) clicks are never touched', () => {
  const h = load();
  h.ctx.ribbonLayoutChanged(3);
  h.ctx.ribbonLayoutChanged(2);
  assert.equal(h.click(h.el(false)).stopped, false);
});

test('Stop / E-stop are never swallowed', () => {
  const h = load();
  h.ctx.ribbonLayoutChanged(3);
  h.ctx.ribbonLayoutChanged(5);
  assert.equal(h.click(h.el(true, true)).stopped, false);
});

test('wiring: setConnectBar reports its state; the script is loaded before ui.js; the dimmed style exists', () => {
  assert.match(read('app/js/ui.js'), /function setConnectBar\(val, status\) \{\s*(\/\/[^\n]*\n\s*)*if \(typeof ribbonLayoutChanged === 'function'\) ribbonLayoutChanged\(val\);/);
  const html = read('app/index.html');
  assert.ok(html.indexOf('js/ribbon-guard.js') !== -1 && html.indexOf('js/ribbon-guard.js') < html.indexOf('js/ui.js'));
  assert.match(read('app/css/layout.css'), /#section-jog\.ribbon-settling/);
});
