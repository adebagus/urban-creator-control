// After-bench 5: a ribbon without dropdowns - every button one click, one
// action, no ˅. Lists become a dialog (the old <ul> kept hidden as its
// source, its own onclick runs - nothing lost); Tool Nyala / Mati and Cek
// Ukuran act directly; the "Wizard & Alat" menu became direct buttons
// (Surfacing in the Machine Control ribbon, the rest in Troubleshooting).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const HTML = read('app/index.html');
const RA = read('app/js/ribbon-actions.js');
const sectionOf = (id) => {
  const a = HTML.indexOf('<div class="section" id="' + id + '"');
  const b = HTML.indexOf('<div class="section" id="', a + 10);
  return HTML.slice(a, b === -1 ? HTML.indexOf('<div class="content-holder"', a + 10) : b);
};

test('no dropdown left in any ribbon (Grbl Settings, Machine Control, Troubleshooting)', () => {
  for (const id of ['section-grbl', 'section-jog', 'section-troubleshooting']) {
    const sec = sectionOf(id).replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(sec.length > 1000, id);
    // the one exception (asked for): Tool Nyala's small ˅ with the power test - test/tool-power-test.test.js
    const without = sec.replace(/<button class="tool-power-toggle dropdown-toggle"[\s\S]*?<\/ul>/, '');
    assert.doesNotMatch(without, /dropdown-toggle|data-role="dropdown"|ribbon-split/, id);
  }
});

test('nothing lost: every action of the old menus still has a button (or a dialog list item)', () => {
  const jog = sectionOf('section-jog');
  const tr = sectionOf('section-troubleshooting');
  // Machine Control
  assert.match(jog, /id="openGcodeBtnElectron19" onclick="openGcodeDialog\(\)"/);
  assert.match(jog, /id="runToolsBtn" class="ribbon-button" onclick="runToolsDialog\(\)"/);
  assert.match(jog, /<ul class="ribbon-menu-src" id="toolChangesMenu" style="display: none;">/);
  assert.match(jog, /id="toolBtn" class="ribbon-button" onclick="toolOn\(\)"/);
  assert.match(jog, /id="toolBtn2" class="ribbon-button" onclick="toolOff\(\)"/);
  assert.match(jog, /<button id="chkSize" class="ribbon-button"/);
  assert.match(jog, /id="surfacingBtn" onclick="populateSurfaceToolForm\(\);"/);
  assert.match(jog, /id="grblProbeMenu"[^>]*onclick="probePanelOpen\(\);"/);
  assert.match(jog, /id="recoverJobBtn" class="ribbon-button" onclick="recoverCrashedJob\(\);"/);
  // Coolant / Kabut / the S for Tool Nyala: the overrides box
  assert.match(HTML, /id="toolOnS"/);
  assert.match(HTML, /id="coolantOnBtn" onclick="sendGcode\('M8'\)"/);
  assert.match(HTML, /id="menuMisting" style="display: none;" onclick="sendGcode\('M7'\)"/);
  // Troubleshooting: the rest of "Wizard & Alat" and the app settings
  for (const re of [/onclick="jogWidget\(\);"/, /onclick="keyboardShortcutsEditor\(\);"/, /onclick="showJobLog\(\);"/, /onclick="xstepscalibrate\(\);"/, /onclick="ystepscalibrate\(\);"/,
    /onclick="zstepscalibrate\(\);"/, /onclick="servocalibrate\(\);"/, /id="tlsConfirmItem" onclick="tlsConfirmToggle\(\)"/, /onclick="socket\.emit\('openFlasher', true\);"/,
    /id="chkSizeSafeBtn" onclick="toggleCheckSizeSafeZMode\(\)"/, /onclick="diagnosticsDialog\(\)"/, /data-lang="id" onclick="i18nSetLang\('id'\)"/, /data-lang="en" onclick="i18nSetLang\('en'\)"/]) {
    assert.match(tr, re);
  }
  for (const id of ['disable3DviewerTick', 'disable3DcontrolsTick', 'disable3DskyboxTick', 'disable3DrealtimeposTick', 'disable3DgcodepreviewTick', 'disableSerialLogTick', 'disableDROupdatesTick']) {
    assert.match(tr, new RegExp('<li onclick="[^"]+" id="' + id + '">'), id);
  }
  // Grbl Settings: restore from a file or an auto backup
  const gs = sectionOf('section-grbl');
  assert.match(gs, /id="restoreBackupBtn" onclick="restoreBackupDialog\(\)"/);
  assert.match(gs, /id="grblBackupFile" type="file"/);
  assert.match(gs, /<div id="restoreBackupMenu"><\/div>/);
});

test('Tool Nyala: M3 at the last S (the field, remembered); empty -> $30, laser mode 1 % of $30; Tool Mati: M5 then M9', () => {
  const sent = [];
  const store = {};
  const field = { v: '' };
  const ctx = {
    grblParams: { $30: '24000', $32: '0' },
    sendGcode: (g) => sent.push(g),
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    $: () => ({ val: (v) => (v === undefined ? field.v : (field.v = v)), attr() {}, on() {} }),
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/num.js') + '\n' + RA, ctx);
  ctx.toolOn();
  assert.deepEqual(sent, ['M3 S24000']);
  assert.equal(store.toolOnS, '24000');
  field.v = '12000,0';
  ctx.toolOn();
  assert.equal(sent[1], 'M3 S12000');
  ctx.grblParams.$32 = '1';
  field.v = '';
  ctx.toolOn();
  assert.equal(sent[2], 'M3 S240\nG1F1000', 'laser: 1 % - never full power by surprise');
  sent.length = 0;
  ctx.toolOff();
  assert.deepEqual(sent, ['M5', 'M9']);
});

test('the list dialog runs the ORIGINAL item (its onclick, or its file input) - and the recent files come from the server\'s own list', () => {
  assert.match(RA, /var file = \$\(it\.li\)\.find\('input\[type=file\]'\)\[0\];\s*if \(file\) \{\s*file\.click\(\);/);
  assert.match(RA, /var target = \$\(it\.li\)\.find\('a\[onclick\]'\)\[0\] \|\| it\.li;\s*target\.click\(\);/);
  assert.match(RA, /socket\.emit\('openRecentFile', i\); \/\/ the server's own list - no path from the page/);
  const SRC = read('index.js');
  assert.match(SRC, /socket\.on\("getRecentFiles", function\(ack\) \{/);
  assert.match(SRC, /socket\.on\("openRecentFile", function\(i\) \{\s*var list = loadRecentFiles\(\);\s*var p = list\[parseInt\(i, 10\)\];\s*if \(typeof p === 'string' && fs\.existsSync\(p\)\) readFile\(p\);/);
  assert.match(SRC, /rememberRecentFile\(filePath\);/);
});

test('recent files: newest first, no duplicates, at most 5 (usulan UI 5), a broken store is an empty list', () => {
  const SRC = read('index.js');
  const grab = (n) => SRC.slice(SRC.indexOf('function ' + n + '('), SRC.indexOf('\n}\n', SRC.indexOf('function ' + n + '(')) + 2);
  let disk = {};
  const ctx = {
    RECENT_FILES_MAX: 5,
    path: require('node:path'),
    getUserDataDir: () => '/ud',
    fs: { readFileSync: (p) => { if (!(p in disk)) throw new Error('none'); return disk[p]; }, writeFileSync: (p, d) => { disk[p] = d; } },
  };
  vm.createContext(ctx);
  vm.runInContext(['recentFilesPath', 'loadRecentFiles', 'rememberRecentFile'].map(grab).join('\n'), ctx);
  assert.deepEqual([...ctx.loadRecentFiles()], []);
  for (let i = 1; i <= 10; i++) ctx.rememberRecentFile('C:/jobs/' + i + '.nc');
  ctx.rememberRecentFile('C:/jobs/5.nc');
  const l = [...ctx.loadRecentFiles()];
  assert.equal(l.length, 5);
  assert.equal(l[0], 'C:/jobs/5.nc');
  assert.equal(l.filter((p) => p === 'C:/jobs/5.nc').length, 1);
  disk = { [ctx.recentFilesPath()]: '{oops' };
  assert.deepEqual([...ctx.loadRecentFiles()], []);
});

test('id/en for every new text; old English menu texts translated (tool change sections, auto backups)', () => {
  for (const l of ['id', 'en']) {
    const x = JSON.parse(read('app/i18n/ui.' + l + '.json')).ribbonX;
    for (const k of ['openTitle', 'pickFile', 'recent', 'noRecent', 'runToolsTitle', 'restoreTitle', 'diagTitle', 'toolS', 'coolant', 'mist', 'tlsAsk', 'chkSafe', 'flash', 'jogPhone',
      'shortcut', 'jobLog', 'tools', 'calib', 'restoreAuto', 'runAll', 'runHeader', 'runTool', 'fromLine']) {
      assert.ok(x && x[k], l + ' ribbonX.' + k);
    }
  }
  assert.doesNotMatch(read('app/js/toolchange.js'), /Run Complete Job|Run Header|Run Tool|from line/);
  assert.doesNotMatch(read('app/js/grbl-settings.js'), /Restore AutoBackup/);
});
