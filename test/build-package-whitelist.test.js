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

// ------------------------------------------------- node_modules completeness

test('productionPackageNames: every non-dev lock entry by name (nested too); dev, links and uninstalled optionals left out', () => {
  const lock = { packages: {
    '': { name: 'urban-creator-control' },
    'node_modules/express': { version: '4.22.1' },
    'node_modules/body-parser': { version: '1.20.4' },
    'node_modules/send/node_modules/mime': { version: '1.6.0' },
    'node_modules/@serialport/bindings-cpp': { version: '13.0.0' },
    'node_modules/electron': { version: '45.5.0', dev: true },
    'node_modules/fsevents': { version: '2.3.3', optional: true },
    'node_modules/local': { link: true },
  } };
  const names = check.productionPackageNames(lock, () => false);
  assert.deepEqual([...names].sort(), ['@serialport/bindings-cpp', 'body-parser', 'express', 'mime']);
  assert.ok(check.productionPackageNames(lock, () => true).has('fsevents'), 'an installed optional counts');
});

test('findMissingPackages: by name anywhere in the archive (electron-builder hoists); a package that is absent is reported', () => {
  const names = new Set(['express', 'body-parser', 'mime', '@serialport/bindings-cpp']);
  const packed = ['node_modules/express/package.json', 'node_modules/express/lib/router/package.json',
    'node_modules/mime/package.json', 'node_modules/@serialport/bindings-cpp/package.json', 'index.js'];
  assert.deepEqual(check.findMissingPackages(names, packed), ['body-parser']);
  assert.deepEqual(check.findMissingPackages(names, packed.concat('node_modules/raw-body/node_modules/body-parser/package.json')), []);
});

test('checkAsar fails when a production package is missing (the 27 Nov junction build: only direct deps packed)', async () => {
  const asar = require('@electron/asar');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-asar-'));
  const src = path.join(dir, 'app');
  fs.mkdirSync(path.join(src, 'node_modules', 'express'), { recursive: true });
  fs.writeFileSync(path.join(src, 'node_modules', 'express', 'package.json'), '{}');
  fs.writeFileSync(path.join(src, 'index.js'), '//');
  const archive = path.join(dir, 'app.asar');
  await asar.createPackage(src, archive);
  assert.throws(() => check.checkAsar(archive, new Set(['index.js']), new Set(['express', 'body-parser'])), /1 production package\(s\) missing[\s\S]*body-parser/);
  assert.doesNotThrow(() => check.checkAsar(archive, new Set(['index.js']), new Set(['express'])));
});

test('the real lock file: the main runtime packages are among the production names', () => {
  const lock = JSON.parse(read('package-lock.json'));
  const names = check.productionPackageNames(lock, () => true);
  for (const n of ['express', 'body-parser', 'socket.io', 'serialport', '@serialport/bindings-cpp', 'electron-updater']) assert.ok(names.has(n), n);
  assert.ok(!names.has('electron') && !names.has('electron-builder'), 'build tools are dev');
});
