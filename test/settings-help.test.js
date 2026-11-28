// C12 (2.1.0): Indonesian help for the Grbl settings (Grbl Settings >
// Advanced), from the user's text app/settings-help.id.json:
//  - (i) per row: hover "ringkas", click a panel (penjelasan, satuan, saran,
//    gejala) - names and values stay English;
//  - a value outside "rentang_wajar" -> yellow + note, saving not blocked;
//  - "khusus_mythos" entries only when the firmware is Mythos;
//  - 4 calculators ("kalkulator"); "Terapkan" fills the field, never saves;
//  - settings-help.<lang>.json, so an "en" file can follow.
// Review 27 Nov: belt presets GT2 / HTD3M / HTD5M (no GT3), distance per turn
// = belt pitch x pulley teeth; screws by "lead (mm per putaran)" - T8 lead 8
// (4 start) 8 mm, T8 lead 2 (1 start) 2 mm, SFU1605 / SFU1610 / SFU1204,
// Custom; the "T8 lead 8 ... 4 start" note.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const HELP = JSON.parse(read('app/settings-help.id.json'));

function load(extra) {
  const ctx = Object.assign({ console: { log() {} } }, extra || {});
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js'), ctx); // bench 2.1.0: the calculators parse with ucParseNum
  vm.runInContext(read('app/js/settings-help.js'), ctx);
  return ctx;
}

const r3 = (v) => Math.round(v * 1000) / 1000;

// ---------- the text ----------

test('JSON: every entry has the fields the panel uses; ranges are [min, max]; calculators are known', () => {
  const KINDS = [null, 'steps_per_mm', 'steps_per_degree', 'max_rate_mythos', 'mask_axis'];
  assert.deepEqual(Object.keys(HELP.kalkulator).sort(), KINDS.filter(Boolean).sort());
  for (const [k, h] of Object.entries(HELP.settings)) {
    assert.match(k, /^\$\d+$/);
    assert.equal(typeof h.ringkas, 'string', k);
    assert.ok(h.ringkas.length > 0, k);
    assert.ok(Array.isArray(h.saran), k);
    assert.equal(typeof h.khusus_mythos, 'boolean', k);
    assert.ok(KINDS.includes(h.kalkulator), k + ' ' + h.kalkulator);
    if (h.rentang_wajar !== null) {
      assert.equal(h.rentang_wajar.length, 2, k);
      assert.ok(h.rentang_wajar[0] <= h.rentang_wajar[1], k);
    }
  }
});

test('JSON review: $100 / $110 say "lead", not "pitch", for screws; HTD3M / HTD5M examples added', () => {
  const s100 = HELP.settings.$100.saran;
  assert.ok(s100.includes('Lead screw T8 lead 8 (4 start), microstep 1/16: 400'));
  assert.ok(s100.includes('Lead screw T8 lead 2 (1 start), 1/16: 1600'));
  assert.ok(s100.includes('Belt HTD3M pulley 20 gigi, 1/16: 53,333'));
  assert.ok(s100.includes('Belt HTD5M pulley 15 gigi, 1/16: 42,667'));
  for (const k of ['$100', '$110']) {
    for (const s of HELP.settings[k].saran) {
      assert.ok(!/(T8|screw|SFU)[^,]*pitch/i.test(s), k + ': ' + s);
    }
  }
  assert.ok(HELP.settings.$110.saran.some((s) => s.startsWith('Lead screw T8 lead 8 (4 start)')));
  assert.ok(!/GT3/.test(JSON.stringify(HELP)));
});

// ---------- calculators ----------

test('steps/mm presets: belts GT2 / HTD3M / HTD5M (no GT3), T8 leads, ballscrews, custom', () => {
  const c = load();
  const ids = [...c.STEPS_PER_MM_DRIVES.map((d) => d.id)];
  assert.deepEqual(ids, ['gt2', 'htd3m', 'htd5m', 't8l8', 't8l2', 'sfu1605', 'sfu1610', 'sfu1204', 'custom']);
  const spm = (drive, teeth, lead) => r3(c.calcStepsPerMm(200, 16, c.distancePerRev(drive, teeth, lead)));
  assert.equal(spm('gt2', 20), 80);
  assert.equal(spm('htd3m', 20), 53.333);
  assert.equal(spm('htd5m', 15), 42.667);
  assert.equal(spm('htd5m', 30), 21.333);
  assert.equal(spm('t8l8'), 400);
  assert.equal(spm('t8l2'), 1600);
  assert.equal(spm('sfu1605'), 640);
  assert.equal(spm('sfu1610'), 320);
  assert.equal(spm('sfu1204'), 800);
  assert.equal(spm('custom', null, '2.5'), 1280);
  assert.ok(Number.isNaN(c.calcStepsPerMm(200, 16, c.distancePerRev('custom', null, ''))), 'custom without a lead: no result');
  assert.equal(c.calcStepsPerMm(400, 8, 8), 400);
});

test('the calculator agrees with every steps/mm example in the text ($100)', () => {
  const c = load();
  const drives = { 'T8 lead 8': ['t8l8'], 'T8 lead 2': ['t8l2'], SFU1605: ['sfu1605'], SFU1610: ['sfu1610'], GT2: ['gt2'], HTD3M: ['htd3m'], HTD5M: ['htd5m'] };
  let checked = 0;
  for (const s of HELP.settings.$100.saran) {
    const name = Object.keys(drives).find((n) => s.includes(n));
    const m = s.match(/1\/(\d+): ([\d.,]+)$/);
    if (!name || !m) continue;
    const teeth = (s.match(/pulley (\d+) gigi/) || [])[1];
    const expect = parseFloat(m[2].replace(/\./g, '').replace(',', '.'));
    assert.equal(r3(c.calcStepsPerMm(200, +m[1], c.distancePerRev(drives[name][0], teeth))), expect, s);
    checked++;
  }
  assert.equal(checked, 7);
});

test('steps/degree, Mythos max rate, axis mask', () => {
  const c = load();
  assert.equal(r3(c.calcStepsPerDegree(200, 16, 1)), 8.889);
  assert.equal(r3(c.calcStepsPerDegree(200, 16, 3)), 26.667);
  assert.equal(c.mythosMaxRate(400), 6750);
  assert.equal(c.mythosMaxRate(640), 4218.75);
  assert.ok(Number.isNaN(c.mythosMaxRate('')));
  assert.equal(c.maskFromAxes({ x: true, z: true }), 5);
  assert.equal(c.maskFromAxes({ x: true, y: true, z: true, a: true }), 15);
  assert.deepEqual({ ...c.axesFromMask('6') }, { x: false, y: true, z: true, a: false });
  assert.equal(c.settingsHelpValue(53.33333), '53.333');
  assert.equal(c.settingsHelpValue(400), '400');
});

// ---------- which help, which warnings ----------

test('khusus_mythos entries only for Mythos', () => {
  const c = load();
  assert.equal(c.settingsHelpFor('$309', HELP, false), null);
  assert.ok(c.settingsHelpFor('$309', HELP, true));
  assert.ok(c.settingsHelpFor('100', HELP, false), 'a general entry, key with or without $');
  assert.equal(c.settingsHelpFor('$999', HELP, true), null);
});

test('rentang_wajar: outside -> a warning (text names the range), inside -> none; Mythos pulse limit on $110-$113', () => {
  const c = load();
  assert.deepEqual([...c.settingsHelpWarnings('100', '400', HELP, {})], []);
  const w = c.settingsHelpWarnings('100', '6000', HELP, {});
  assert.equal(w.length, 1);
  assert.match(w[0], /Di luar rentang wajar \(5 – 5000 langkah\/mm\)/);
  assert.match(c.settingsHelpWarnings('13', '1', HELP, {})[0], /\(0 /, 'a [0, 0] range reads as one value');
  assert.deepEqual([...c.settingsHelpWarnings('309', '5', HELP, { isMythos: false })], [], 'not Mythos: no Mythos-only check');
  assert.equal(c.settingsHelpWarnings('309', '5', HELP, { isMythos: true }).length, 1);
  // $110 = 8000 with $100 = 400: inside 100-20000, but over the 6750 Mythos limit
  const mr = c.settingsHelpWarnings('110', '8000', HELP, { isMythos: true, stepsPerUnit: '400' });
  assert.equal(mr.length, 1);
  assert.match(mr[0], /Melebihi batas pulsa Mythos \(6750\)/);
  assert.deepEqual([...c.settingsHelpWarnings('110', '8000', HELP, { isMythos: false, stepsPerUnit: '400' })], []);
  assert.deepEqual([...c.settingsHelpWarnings('100', 'abc', HELP, {})], [], 'not a number: nothing to say');
  assert.equal(c.settingsHelpStepsKey('$112'), 102);
  assert.equal(c.settingsHelpStepsKey('$120'), null);
});

// ---------- language / loading ----------

test('loads settings-help.<lang>.json and falls back to "id" when a language file is missing', () => {
  const asked = [];
  const getJSON = (url) => {
    asked.push(url);
    const ok = url === 'settings-help.id.json';
    const p = {
      done(fn) { if (ok) fn(HELP); return p; },
      fail(fn) { if (!ok) fn(); return p; },
    };
    return p;
  };
  const $ = () => ({ length: 0 });
  $.getJSON = getJSON;
  const c = load();
  c.$ = $;
  c.loadSettingsHelp('en');
  assert.deepEqual(asked, ['settings-help.en.json', 'settings-help.id.json']);
  assert.equal(c.settingsHelpLang, 'id');
  assert.ok(c.settingsHelp && c.settingsHelp.settings.$100);
});

// C12 review 2: numbers SHOWN in a calculator use a decimal comma, like the
// number inputs; the value put into a settings field keeps the point.
test('calculator display uses a decimal comma, the field value a point', () => {
  const c = load();
  assert.equal(c.settingsHelpShow(53.33333), '53,333');
  assert.equal(c.settingsHelpShow(2.5), '2,5');
  assert.equal(c.settingsHelpShow(1280), '1280', 'no thousands separator - "1.280" would read as 1,28');
  assert.equal(c.settingsHelpShow('400.000'), '400');
  assert.equal(c.settingsHelpValue(53.33333), '53.333');
  const src = read('app/js/settings-help.js');
  assert.match(src, /root\.find\('#shc-result'\)\.text\(isFinite\(v\) \? settingsHelpShow\(v\)/);
  assert.match(src, /root\.find\('#shc-dist'\)\.text\(isFinite\(dist\) \? settingsHelpShow\(dist\)/);
  assert.match(src, /input\.val\(settingsHelpValue\(value\)\)/);
});

// C12 review 1: the Basic / Advanced tab highlight follows the content. The
// app opens Advanced with $('#grblSettingsAdvTab').click() on the <li>, which
// runs showAdvSettings() but not Metro's own tab switch (that listens on the
// <a>): Advanced content under a lit "Basic Settings" tab.
test('showAdvSettings / showBasicSettings set the active tab themselves', () => {
  const classes = { '#grblSettingsBasicTab': new Set(['active']), '#grblSettingsAdvTab': new Set() };
  const $ = (sel) => {
    const api = {
      show() { return api; }, hide() { return api; },
      toggleClass(c, on) { if (classes[sel]) { if (on) classes[sel].add(c); else classes[sel].delete(c); } return api; },
      addClass(c) { if (classes[sel]) classes[sel].add(c); return api; },
      removeClass(c) { if (classes[sel]) classes[sel].delete(c); return api; },
    };
    return api;
  };
  const gs = read('app/js/grbl-settings.js');
  const ctx = { $ };
  vm.createContext(ctx);
  for (const name of ['showBasicSettings', 'showAdvSettings']) {
    const s = gs.indexOf('function ' + name + '(');
    vm.runInContext(gs.slice(s, gs.indexOf('\n}\n', s) + 2), ctx);
  }
  ctx.showAdvSettings();
  assert.ok(classes['#grblSettingsAdvTab'].has('active'));
  assert.ok(!classes['#grblSettingsBasicTab'].has('active'));
  ctx.showBasicSettings();
  assert.ok(classes['#grblSettingsBasicTab'].has('active'));
  assert.ok(!classes['#grblSettingsAdvTab'].has('active'));
});

// ---------- wiring ----------

test('wiring: decorated on every table draw; script loaded; Terapkan never sends anything to the controller', () => {
  const gs = read('app/js/grbl-settings.js');
  const setup = gs.slice(gs.indexOf('function setup_settings_table('), gs.indexOf('function toggleHardLimits('));
  assert.match(setup, /decorateSettingsHelp\(\)/);
  const html = read('app/index.html');
  assert.match(html, /src="js\/settings-help\.js"/);
  const src = read('app/js/settings-help.js');
  assert.ok(!/sendGcode|socket\.emit|grblSaveSettings|runCommand/.test(src), 'no path to the firmware');
  assert.match(src, /'settings-help\.' \+ lang \+ '\.json'/);
  // found live: Metro redraws the rows without their ids and puts hidden
  // service cells first - a row is reached through its field, the Key cell by text
  const decorate = src.slice(src.indexOf('function decorateSettingsHelp('), src.indexOf('function settingsHelpList('));
  assert.match(decorate, /\$\('#val-' \+ n \+ '-input'\)\.closest\('tr'\)/);
  assert.ok(!/grblSettingsRow/.test(decorate));
  // found live: a closing panel is still in the page when the next opens - the
  // calculator only looks inside its own panel; closed panels are removed
  assert.ok(!/\$\('#shc-|\$\('\.shc-/.test(src), 'no page-wide #shc-/.shc- lookups');
  assert.match(src, /removeOnClose: true/);
  assert.match(read('app/css/main.css'), /td\.settings-out-of-range\s*\{/);
});
