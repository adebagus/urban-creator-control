// Bench 2.1.0 (UC-100) B4: the DRO "..." menu.
//  - "Ke X-4.000 (koordinat mesin)" read like a typo: it is the machine home
//    position (G53 X-$27 with homing on). Now "Ke posisi home X (G53 X-4.000)".
//  - "Ke X0 (G0 X0)" went straight across at G0 without lifting Z - unlike the
//    -> X0 button next to it. Now the same droGotoZero (Z up to the safe height
//    first when lower, $J= at the jog speed). The home moves lift Z the same
//    way before X / Y, and are $J= too (Stop Jog cancels them).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');

function gotoCtx() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('app/js/check-size.js') + '\n' + read('app/js/goto-zero.js'), ctx);
  return ctx;
}
const BASE = { offsetZ: -40, mode: 'work', homing: true, pullOff: 4, feedX: 4000, feedY: 3000, feedZ: 1000, feedA: 2000 };

test('home moves: X / Y lift Z first (never down), then G53 to -$27; Z straight up to G53 Z-$27; all $J=', () => {
  const ctx = gotoCtx();
  const m = (o) => [...ctx.gotoHomeMoves(Object.assign({}, BASE, o))];
  assert.deepEqual(m({ axis: 'x', z: -2 }), ['$J=G90 G21 Z5.000 F1000', '$J=G53 G21 X-4.000 F4000']);
  assert.deepEqual(m({ axis: 'y', z: 12 }), ['$J=G53 G21 Y-4.000 F3000']);
  assert.deepEqual(m({ axis: 'z', z: -2 }), ['$J=G53 G21 Z-4.000 F1000']);
  assert.deepEqual(m({ axis: 'x', z: -2, mode: 'g53' }), ['$J=G53 G21 Z-4.000 F1000', '$J=G53 G21 X-4.000 F4000']);
  assert.deepEqual(m({ axis: 'x', z: 10, homing: false }), [], 'no homing: no known home - nothing');
});

test('menu: "Ke X0 / Y0 / Z0 / A0" items run droGotoZero (same as the -> buttons), no bare G0 any more', () => {
  for (const ax of ['x', 'y', 'z', 'a']) {
    const AX = ax.toUpperCase();
    assert.ok(!HTML.includes("sendGcode( 'G90\\nG21\\nG0 " + AX + "0')"), AX + ': the old G0 item is gone');
    assert.match(HTML, new RegExp('<li><a href="#" onclick="droGotoZero\\(\'' + ax + '\'\\)">'));
  }
});

test('menu: the machine item is "Ke posisi home X (G53 X-4.000)", runs droGotoHome', () => {
  for (const ax of ['x', 'y', 'z']) {
    const AX = ax.toUpperCase();
    const li = HTML.slice(HTML.indexOf('<li id="goto' + AX + 'zeroMpos"'), HTML.indexOf('</li>', HTML.indexOf('<li id="goto' + AX + 'zeroMpos"')));
    assert.match(li, new RegExp('data-i18n="ui:dro.gotoHome" data-i18n-vars="' + AX + '">Ke posisi home ' + AX + '</span>'));
    assert.match(li, new RegExp('\\(G53 ' + AX + '<span class="PullOffMPos">0</span>\\)'));
    assert.ok(!/machineCoord/.test(li));
  }
  const jog = read('app/js/jog.js');
  for (const AX of ['X', 'Y', 'Z']) {
    assert.match(jog, new RegExp("\\$\\('#goto" + AX + "zeroMpos'\\)\\.on\\('click', function\\(ev\\) \\{\\s*droGotoHome\\('" + AX.toLowerCase() + "'\\);"));
  }
  for (const l of ['id', 'en']) {
    const d = JSON.parse(read('app/i18n/ui.' + l + '.json')).dro;
    assert.ok(d.gotoHome && d.gotoHome.includes('{p}'), l);
  }
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).dro.gotoHome, 'Ke posisi home {p}');
  assert.match(read('app/js/grbl-settings.js'), /\$\('\.PullOffMPos'\)\.html\("-" \+ /);
});
