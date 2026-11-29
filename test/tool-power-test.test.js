// The one ribbon exception: Tool Nyala keeps a small ˅ with a power test -
// one list for router and laser: 100 % · 25 % · 10 % · 5 % of $30 (M3 S...).
// The main click stays M3 at the last "Tool S"; Tool Mati stays M5 + M9.
// Laser mode ($32=1): grbl only fires the laser while moving - say so, send
// nothing. 100 % in router mode asks first ("spindle akan berputar penuh").
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

function load(params) {
  const sent = [];
  const dialogs = [];
  const ctx = {
    grblParams: Object.assign({ $30: '1000', $32: '0' }, params),
    sendGcode: (g) => sent.push(g),
    t: (k, v) => k + (v ? JSON.stringify(v) : ''),
    localStorage: { getItem: () => null, setItem() {} },
    Metro: { dialog: { create: (o) => dialogs.push(o) } },
    $: () => ({ val: () => '', attr() {}, on() {} }),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js') + '\n' + read('app/js/ribbon-actions.js'), ctx);
  return { ctx, sent, dialogs };
}

test('S from $30: 100 / 25 / 10 / 5 %', () => {
  const { ctx } = load();
  assert.deepEqual([100, 25, 10, 5].map((p) => ctx.toolPowerS(p, '1000')), [1000, 250, 100, 50]);
  assert.deepEqual([100, 25, 10, 5].map((p) => ctx.toolPowerS(p, '24000')), [24000, 6000, 2400, 1200]);
  assert.equal(ctx.toolPowerS(5, '255'), 13, 'rounded');
  assert.equal(ctx.toolPowerS(5, '10'), 1, 'never S0');
  assert.ok(Number.isNaN(ctx.toolPowerS(25, '')), 'no $30: nothing');
});

test('router: 25 / 10 / 5 % send M3 S... at once; 100 % asks first, sends only on yes', () => {
  const r = load();
  r.ctx.toolPowerTest(25);
  r.ctx.toolPowerTest(5);
  assert.deepEqual(r.sent, ['M3 S250', 'M3 S50']);
  r.ctx.toolPowerTest(100);
  assert.equal(r.sent.length, 2, 'not before the answer');
  assert.equal(r.dialogs.length, 1);
  assert.match(r.dialogs[0].content, /ui:ribbonX\.powerFullAsk/);
  r.dialogs[0].actions[0].onclick();
  assert.deepEqual(r.sent, ['M3 S250', 'M3 S50', 'M3 S1000']);
});

test('laser mode ($32=1): a message, nothing sent - for every step', () => {
  const r = load({ $32: '1' });
  for (const p of [100, 25, 10, 5]) r.ctx.toolPowerTest(p);
  assert.deepEqual(r.sent, []);
  assert.equal(r.dialogs.length, 4);
  assert.match(r.dialogs[0].content, /ui:ribbonX\.powerLaserMsg/);
});

test('the ribbon: Tool Nyala main click unchanged, the small ˅ with the four steps; the only ˅ left; id/en texts', () => {
  const html = read('app/index.html');
  assert.match(html, /<button id="toolBtn" class="ribbon-button" onclick="toolOn\(\)"/);
  assert.match(html, /<button id="toolBtn2" class="ribbon-button" onclick="toolOff\(\)"/);
  for (const p of [100, 25, 10, 5]) assert.match(html, new RegExp('<li onclick="toolPowerTest\\(' + p + '\\)">'));
  const jog = html.slice(html.indexOf('<div class="section" id="section-jog"'), html.indexOf('<div class="section" id="section-troubleshooting"'));
  assert.equal((jog.match(/dropdown-toggle/g) || []).length, 1, 'only the power test');
  for (const l of ['id', 'en']) {
    const x = JSON.parse(read('app/i18n/ui.' + l + '.json')).ribbonX;
    for (const k of ['powerTitle', 'powerFull', 'powerPct', 'powerFullAsk', 'powerLaserMsg', 'powerYes']) assert.ok(x[k], l + ' ' + k);
  }
  assert.equal(JSON.parse(read('app/i18n/ui.id.json')).ribbonX.powerLaserMsg,
    'Di mode Laser, GRBL hanya menyalakan laser saat bergerak. Untuk cek PWM, pindah ke Router dulu.');
});
