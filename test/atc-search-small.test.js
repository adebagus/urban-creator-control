// Bench 29 Nov, small items:
//  - the ribbon's ATC button was solid green all the time ($341=3 = automatic
//    tool change ON) - unclear next to TLS / TCZ. Now it looks like Hard
//    Limit / Homing: its icon green ON / grey OFF and a small ON/OFF label.
//  - Grbl Settings search "$32" showed $329 but not $32. An exact key match
//    comes first now, then the keys starting with it, then the rest; the
//    list scrolls back to the top on every search.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('ATC: an ON/OFF toggle like Hard Limit / Homing, not a solid green button', () => {
  const html = read('app/index.html');
  assert.match(html, /<button class="ribbon-button machine-toggle" id="atcToggleBtn" onclick="toggleATC\(\)"/);
  assert.match(html, /<span class="fas fa-exchange-alt machine-icon" id="atcToggleIcon"><\/span>[\s\S]{0,120}<span class="machine-state" id="atcState">OFF<\/span>/);
  const gs = read('app/js/grbl-settings.js');
  assert.match(gs, /\$\('#atcToggleBtn'\)\.toggleClass\('machine-on', isOn\)\.removeClass\('atc-active'\);/);
  assert.match(gs, /\$\('#atcState'\)\.text\(isOn \? 'ON' : 'OFF'\)\.toggleClass\('status-on', isOn\);/);
});

function sortCtx() {
  const ctx = {};
  vm.createContext(ctx);
  const src = read('app/js/grbl-settings.js');
  const a = src.indexOf('function grblSettingsSearchOrder(');
  assert.notEqual(a, -1);
  vm.runInContext(src.slice(a, src.indexOf('\n}\n', a) + 2), ctx);
  return ctx;
}

test('search "$32": $32 first, then the keys starting with $32 (table order), then the rest; "laser" keeps the table order', () => {
  const ctx = sortCtx();
  const items = [['$329', 'Auto-square Y2 offset'], ['$3', 'Direction'], ['$32', 'Laser-mode enable'], ['$320', 'Hostname'], ['$100', 'X steps ($32 in text)']];
  ctx.grblSettingsSearchOrder('$32', items);
  assert.deepEqual(items.map((r) => r[0]), ['$32', '$329', '$320', '$3', '$100']);
  const items2 = [['$32', 'Laser-mode enable'], ['$30', 'Max spindle / laser']];
  ctx.grblSettingsSearchOrder('laser', items2);
  assert.deepEqual(items2.map((r) => r[0]), ['$32', '$30']);
  const items3 = [['$329', 'x'], ['$32', 'y']];
  ctx.grblSettingsSearchOrder(' $32 ', items3);
  assert.equal(items3[0][0], '$32', 'spaces around');
});

test('wired to the table (onSearch) and the list back to the top', () => {
  const gs = read('app/js/grbl-settings.js');
  assert.match(gs, /data-on-search="grblSettingsSearchOrder"/);
  assert.match(gs, /function grblSettingsSearchOrder\(q, items\) \{[\s\S]*?\$\('#grbl-settings-advanced'\)\.scrollTop\(0\);/);
});
