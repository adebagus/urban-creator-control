// E3 (2.1.0): the installer packs only what the app needs, and the build fails
// if anything else gets in. 27 Nov: the first 2.0.1 build packed the
// operator's untracked draft app/settings-help.id.json and a dev serial.log
// from the repo root ("files": ["**/*"]); the release had to be rebuilt from a
// clean worktree. Now: a whitelist in build.files, and an afterPack check
// (checkPackagedFiles.js) that fails the build when app.asar holds a file -
// outside node_modules - that git does not track, or any *.log.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { read } = require('./helpers/index-src');

const pkg = JSON.parse(read('package.json'));
const check = require('../checkPackagedFiles');

test('build.files is a whitelist: no catch-all, the runtime files listed, logs excluded', () => {
  const files = pkg.build.files;
  assert.ok(!files.includes('**/*'), 'no catch-all');
  for (const f of ['package.json', 'index.js', 'jobRecovery.js', 'userDataLocation.js', 'grblStrings.js', 'app/**/*', 'LICENSE',
    'dev-selfsigned-key.pem', 'dev-selfsigned-cert.pem', '*.bin', '*.hex', 'esptool.exe', 'esptool-mac', 'esptool-linux']) {
    assert.ok(files.includes(f), f);
  }
  assert.ok(files.includes('!**/*.log'));
  assert.equal(pkg.build.extraFiles, undefined, 'no extra folders copied next to the exe (the old "ssl" one is not in git)');
});

test('every file the app requires or reads from its own folder is covered by the whitelist', () => {
  const src = read('index.js');
  const requires = [...src.matchAll(/require\(['"]\.\/([^'"]+)['"]\)/g)].map((m) => m[1].replace(/\.js$/, '') + '.js');
  for (const r of new Set(requires)) {
    const f = r === 'package.js' ? 'package.json' : r;
    assert.ok(pkg.build.files.includes(f), 'required by index.js: ' + f);
  }
});

test('the afterPack hook is wired', () => {
  assert.equal(pkg.build.afterPack, './checkPackagedFiles.js');
  assert.equal(typeof check.default, 'function');
});

test('findUnexpected: untracked files and logs are reported; tracked files and node_modules are not', () => {
  const tracked = new Set(['index.js', 'app/index.html', 'app/js/ui.js', 'package.json']);
  const packed = ['index.js', 'app/index.html', 'app/js/ui.js', 'package.json', 'node_modules/serialport/package.json',
    'app/settings-help.id.json', 'serial.log', 'app/js/old.log'];
  assert.deepEqual(check.findUnexpected(packed, tracked), ['app/settings-help.id.json', 'serial.log', 'app/js/old.log']);
  assert.deepEqual(check.findUnexpected(['index.js', 'node_modules/x/y.js'], tracked), []);
});

test('a tracked *.log is still refused', () => {
  assert.deepEqual(check.findUnexpected(['debug.log'], new Set(['debug.log'])), ['debug.log']);
});

test('checkAsar on a real archive: a stray file fails with its name, a clean one passes', async () => {
  const asar = require('@electron/asar');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-asar-'));
  const src = path.join(dir, 'app');
  fs.mkdirSync(path.join(src, 'app'), { recursive: true });
  fs.writeFileSync(path.join(src, 'index.js'), '//');
  fs.writeFileSync(path.join(src, 'app', 'draft.json'), '{}');
  const archive = path.join(dir, 'app.asar');
  await asar.createPackage(src, archive);
  assert.throws(() => check.checkAsar(archive, new Set(['index.js'])), /app\/draft\.json/);
  assert.doesNotThrow(() => check.checkAsar(archive, new Set(['index.js', 'app/draft.json'])));
});

test('checkAsar: folders are not reported as files (an empty-looking folder entry is fine)', async () => {
  const asar = require('@electron/asar');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-asar-'));
  const src = path.join(dir, 'app');
  fs.mkdirSync(path.join(src, 'app', 'affiliates', 'carveco'), { recursive: true });
  fs.writeFileSync(path.join(src, 'app', 'affiliates', 'carveco', 'logo.png'), 'x');
  const archive = path.join(dir, 'app.asar');
  await asar.createPackage(src, archive);
  assert.doesNotThrow(() => check.checkAsar(archive, new Set(['app/affiliates/carveco/logo.png'])));
});
