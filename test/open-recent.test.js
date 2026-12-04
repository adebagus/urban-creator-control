// Usulan UI 5 (Dec 2026): the recent files in the Buka G-CODE dialog - at most
// 5 (was 8), newest first, files no longer on the disk are not shown, one line
// each (the folder cut in the middle, the whole path in the tooltip), the
// dialog never taller than a 1366 x 768 screen, and "Bersihkan daftar".
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('index.js');
const RA = read('app/js/ribbon-actions.js');
const grab = (src, n) => {
  const a = src.indexOf('function ' + n + '(');
  assert.notEqual(a, -1, n);
  return src.slice(a, src.indexOf('\n}\n', a) + 2);
};

test('server: at most 5 stored; shown = still on the disk, newest first, each with its index in the stored list', () => {
  assert.match(SRC, /var RECENT_FILES_MAX = 5;/);
  const ctx = { path: require('node:path').win32, RECENT_FILES_MAX: 5 };
  vm.createContext(ctx);
  vm.runInContext(grab(SRC, 'recentFilesShown'), ctx);
  const list = ['C:\\a\\1.nc', 'C:\\gone\\2.nc', 'C:\\b\\3.nc', 'C:\\c\\4.nc', 'C:\\d\\5.nc', 'C:\\e\\6.nc', 'C:\\f\\7.nc'];
  const shown = JSON.parse(JSON.stringify(ctx.recentFilesShown(list, (p) => !p.includes('gone'))));
  assert.deepEqual(shown.map((f) => f.i), [0, 2, 3, 4, 5], 'the missing one skipped, the real indexes kept, 5 at most');
  assert.deepEqual(shown[1], { i: 2, name: '3.nc', dir: 'C:\\b', path: 'C:\\b\\3.nc' });
  assert.match(SRC, /socket\.on\("getRecentFiles", function\(ack\) \{\s*if \(typeof ack !== 'function'\) return;\s*ack\(recentFilesShown\(loadRecentFiles\(\), fs\.existsSync\)\);/);
  // the index still opens the right file
  assert.match(SRC, /socket\.on\("openRecentFile", function\(i\) \{\s*var list = loadRecentFiles\(\);\s*var p = list\[parseInt\(i, 10\)\];/);
  assert.match(SRC, /socket\.on\("clearRecentFiles", function\(ack\) \{\s*try \{\s*fs\.writeFileSync\(recentFilesPath\(\), '\[\]'\);/);
});

function client() {
  const ctx = { t: (k) => ({ 'ui:ribbonX.noRecent': 'Belum ada file terakhir.' }[k] || k) };
  vm.createContext(ctx);
  vm.runInContext(grab(RA, 'ribbonEsc') + grab(RA, 'openGcodeShortDir') + grab(RA, 'openGcodeRecentHtml') + 'var OPEN_RECENT_DIR_MAX = 34;', ctx);
  return ctx;
}

test('one line: the name, the folder cut in the MIDDLE, the whole path as the tooltip; the index is the server\'s', () => {
  const c = client();
  const dir = 'D:\\Proyek Pelanggan\\2026\\Desember\\Kotak Perhiasan\\Tutup';
  const short = c.openGcodeShortDir(dir);
  assert.ok(short.length <= 34, short);
  assert.ok(short.startsWith('D:\\Proyek') && short.endsWith('\\Tutup') && short.includes('…'), short);
  assert.equal(c.openGcodeShortDir('D:\\cnc'), 'D:\\cnc');
  const html = c.openGcodeRecentHtml([{ i: 3, name: 'tutup <a>.nc', dir, path: dir + '\\tutup <a>.nc' }]);
  assert.ok(html.startsWith('<button type="button" class="ribbon-list-item open-recent-item" data-i="3" title="D:\\Proyek Pelanggan'), html);
  assert.ok(html.includes('tutup &lt;a&gt;.nc"'), 'the tooltip, escaped');
  assert.ok(html.includes('<b>tutup &lt;a&gt;.nc</b> <small>' + short + '</small>'), html);
  assert.doesNotMatch(html, /disabled/, 'missing files are not listed at all (the server leaves them out)');
  assert.match(c.openGcodeRecentHtml([]), /Belum ada file terakhir/);
});

test('the dialog: "Bersihkan daftar" (only with a list), one line items, never taller than the screen', () => {
  assert.ok(RA.includes(`'<div class="open-gcode-h">' + t('ui:ribbonX.recent') + '<button type="button" class="open-gcode-clear" style="display: none;">' + t('ui:ribbonX.clearRecent') + '</button></div>'`));
  assert.match(RA, /\$\(dlg\)\.on\('click', '\.open-gcode-clear', function\(\) \{\s*socket\.emit\('clearRecentFiles', function\(files\) \{/);
  assert.ok(RA.includes(`$(dlg).find('.open-gcode-clear').toggle(!!(files && files.length));`));
  const css = read('app/css/layout.css');
  assert.match(css, /\.open-recent-item \{\s*white-space: nowrap;\s*overflow: hidden;/);
  assert.match(css, /#openGcodeRecent \{\s*max-height: min\(50vh, 260px\);/);
  for (const l of ['id', 'en']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).ribbonX.clearRecent, l);
});
