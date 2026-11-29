// Bench 30 Nov: "Umum (semua tab)" closed by itself every time a field inside
// it lost focus - the change re-rendered the panel body and the <details> came
// back closed. Now the panel remembers whether the user opened / closed
// "Umum" and "G-code" and keeps that across every re-render; only the user's
// click on the summary changes it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// a body element whose <details> elements come from its innerHTML (as the
// browser parses it), with an "open" the user can change by clicking
function fakeBody() {
  const el = { scrollHeight: 0, scrollTop: 0, clientHeight: 0, _details: {} };
  let html = '';
  Object.defineProperty(el, 'innerHTML', {
    get: () => html,
    set: (v) => {
      html = v;
      el._details = {};
      for (const m of v.matchAll(/<details class="([\w-]+)"( open)?>/g)) el._details[m[1]] = { open: !!m[2] };
    },
  });
  el.querySelector = (sel) => {
    const m = /^details\.([\w-]+)$/.exec(sel);
    return m ? el._details[m[1]] || null : null;
  };
  return el;
}

function panel() {
  const body = fakeBody();
  const chain = new Proxy(function() {}, { get: (t, k) => (k === 'length' ? 1 : k === 'is' ? () => false : () => chain), apply: () => chain });
  const store = {};
  const ctx = {
    $: () => chain,
    document: { getElementById: (id) => (id === 'probePanelBody' ? body : { innerHTML: '' }) },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    t: (k) => k,
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js') + '\n' + read('app/js/probe-plan.js') + '\n' + read('app/js/illustrations.js') + '\n' + read('app/js/probe-panel.js'), ctx);
  return { ctx, body };
}

test('"Umum (semua tab)" stays open across re-renders (a field losing focus, a tab switch) until the user closes it', () => {
  const { ctx, body } = panel();
  ctx.probePanelRender();
  assert.equal(body._details['probe-common'].open, false, 'closed at first');
  body._details['probe-common'].open = true; // the user opens it
  ctx.probePanelSet('common.pulloff', '3'); // a field inside loses focus -> change -> render
  ctx.probePanelRender();
  assert.equal(body._details['probe-common'].open, true, 'still open after the change');
  ctx.probePanelRender();
  assert.equal(body._details['probe-common'].open, true);
  ctx.probePanelSelectTab('xyz');
  assert.equal(body._details['probe-common'].open, true, 'still open in another tab');
  body._details['probe-common'].open = false; // the user closes it
  ctx.probePanelRender();
  assert.equal(body._details['probe-common'].open, false, 'closed stays closed');
});

test('the G-code details the same; an invalid field in "Umum" still opens it', () => {
  const { ctx, body } = panel();
  ctx.probePanelSet('plate', '10');
  ctx.probePanelRender();
  body._details['probe-gcode'].open = true;
  ctx.probePanelRender();
  assert.equal(body._details['probe-gcode'].open, true);
  ctx.probePanelSet('common.pulloff', 'x'); // invalid -> no G-code block, Umum open
  ctx.probePanelRender();
  assert.equal(body._details['probe-gcode'], undefined);
  assert.equal(body._details['probe-common'].open, true);
  ctx.probePanelSet('common.pulloff', '2');
  ctx.probePanelRender();
  assert.equal(body._details['probe-gcode'].open, true, 'the G-code block comes back open');
});
