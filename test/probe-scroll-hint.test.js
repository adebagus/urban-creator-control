// After-bench 3: the Probe panel's fields scroll inside the panel; while
// fields are hidden below, a shadow and "↓ isian lain" at the bottom of that
// area say so (a click scrolls on). Gone at the end of the list.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const PANEL = read('app/js/probe-panel.js');

function hintCtx(box) {
  const classes = new Set();
  const ctx = {
    document: { getElementById: (id) => (id === 'probePanelBody' ? box : null) },
    $: (el) => ({ toggleClass: (c, on) => (on ? classes.add(c) : classes.delete(c)) }),
  };
  vm.createContext(ctx);
  const a = PANEL.indexOf('function probeScrollHint(');
  vm.runInContext(PANEL.slice(a, PANEL.indexOf('\n}\n', a) + 2), ctx);
  return { ctx, classes };
}

test('more below -> the hint on; scrolled to the end (or nothing to scroll) -> off', () => {
  const box = { scrollHeight: 600, clientHeight: 300, scrollTop: 0 };
  const h = hintCtx(box);
  h.ctx.probeScrollHint();
  assert.ok(h.classes.has('probe-more-on'));
  box.scrollTop = 298; // within 4 px of the end
  h.ctx.probeScrollHint();
  assert.ok(!h.classes.has('probe-more-on'));
  box.scrollHeight = 300;
  box.scrollTop = 0;
  h.ctx.probeScrollHint();
  assert.ok(!h.classes.has('probe-more-on'));
});

test('wiring: the hint is in the body (sticky at its bottom), refreshed on scroll, render and resize; a click scrolls on; id/en', () => {
  assert.match(PANEL, /html \+= '<div class="probe-more" id="probePanelMore">' \+ probeT\('moreFields'\) \+ '<\/div>';/);
  assert.match(PANEL, /\$\('#probePanelBody'\)\.on\('scroll', probeScrollHint\);/);
  assert.match(PANEL, /function probePanelFill\(z\) \{[\s\S]*?probeScrollHint\(\);/);
  assert.match(PANEL, /el\.innerHTML = html;\s*probeScrollHint\(\);/);
  assert.match(PANEL, /panel\.on\('click', '#probePanelMore'/);
  const css = read('app/css/layout.css');
  assert.match(css, /\.probe-more \{[^}]*position: sticky;[^}]*bottom: 0;/);
  assert.match(css, /\.probe-body\.probe-more-on \.probe-more \{\s*display: block;/);
  assert.match(css, /\.theme_dark \.probe-more/);
  for (const l of ['id', 'en']) assert.match(JSON.parse(read('app/i18n/ui.' + l + '.json')).probeP.moreFields, /↓/);
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).probeP.moreFields, '↓ isian lain');
});
