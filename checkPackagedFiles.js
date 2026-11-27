// electron-builder "afterPack" hook (E3, 2.1.0): fails the build when the
// packed app.asar holds a file - outside node_modules - that git does not
// track, or any *.log. The whitelist in package.json "build.files" decides
// what goes in; this check catches what slips through it anyway, e.g. an
// untracked draft inside app/ (27 Nov: the first 2.0.1 build packed
// app/settings-help.id.json and a dev serial.log).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// asar entries, as forward-slash paths relative to the archive root
function listAsar(asarPath) {
  const asar = require('@electron/asar');
  const entries = asar.listPackage(asarPath).map((p) => p.replace(/\\/g, '/').replace(/^\//, ''));
  // folders are listed too: an entry that is the parent of another one
  const folders = new Set();
  for (const p of entries) {
    for (let i = p.indexOf('/'); i !== -1; i = p.indexOf('/', i + 1)) folders.add(p.slice(0, i));
  }
  return entries.filter((p) => !folders.has(p));
}

function trackedFiles(projectDir) {
  const out = execFileSync('git', ['ls-files', '-z'], { cwd: projectDir, encoding: 'utf8' });
  return new Set(out.split('\0').filter(Boolean));
}

function findUnexpected(packedFiles, tracked) {
  return packedFiles.filter((f) => {
    if (/\.log$/i.test(f)) return true;
    if (f === 'node_modules' || f.startsWith('node_modules/')) return false;
    return !tracked.has(f);
  });
}

// Names of the packages the app needs at runtime: every non-dev entry of
// package-lock.json (an optional one only if it is installed).
function productionPackageNames(lock, isInstalled) {
  const names = new Set();
  for (const [key, entry] of Object.entries(lock.packages || {})) {
    if (!key.startsWith('node_modules/') || entry.dev || entry.devOptional || entry.link) continue;
    if (entry.optional && !isInstalled(key)) continue;
    names.add(key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length));
  }
  return names;
}

// Production packages with no copy at all in the archive. electron-builder
// lays node_modules out its own way (it hoists nested versions), so the check
// is by name, not by path. 27 Nov: a build from a worktree whose node_modules
// was a junction packed only the 23 direct dependencies - the app died at
// start on "Cannot find module 'body-parser'".
function findMissingPackages(prodNames, packedFiles) {
  const packed = new Set();
  for (const f of packedFiles) {
    const m = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\/package\.json$/.exec(f);
    if (m) packed.add(m[1]);
  }
  return [...prodNames].filter((n) => !packed.has(n)).sort();
}

function checkAsar(asarPath, tracked, prodNames) {
  const files = listAsar(asarPath);
  const bad = findUnexpected(files, tracked);
  if (bad.length) {
    throw new Error('checkPackagedFiles: ' + bad.length + ' unexpected file(s) in ' + asarPath +
      ' (not tracked by git, or a log) - commit them or keep them out of build.files:\n  ' + bad.join('\n  '));
  }
  const missing = prodNames ? findMissingPackages(prodNames, files) : [];
  if (missing.length) {
    throw new Error('checkPackagedFiles: ' + missing.length + ' production package(s) missing from ' + asarPath +
      ' (node_modules incomplete - build from a normal npm ci install, not a junction):\n  ' + missing.join('\n  '));
  }
}

function findAsar(dir, depth) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name === 'app.asar') return p;
    if (e.isDirectory() && depth > 0 && !e.name.endsWith('.asar.unpacked')) {
      const found = findAsar(p, depth - 1);
      if (found) return found;
    }
  }
  return null;
}

exports.default = async function afterPack(context) {
  const asarPath = findAsar(context.appOutDir, 4);
  if (!asarPath) throw new Error('checkPackagedFiles: no app.asar under ' + context.appOutDir);
  const projectDir = context.packager.projectDir;
  const lock = JSON.parse(fs.readFileSync(path.join(projectDir, 'package-lock.json'), 'utf8'));
  const prodNames = productionPackageNames(lock, (key) => fs.existsSync(path.join(projectDir, key, 'package.json')));
  checkAsar(asarPath, trackedFiles(projectDir), prodNames);
  console.log('  • checkPackagedFiles: ' + asarPath + ' holds only git-tracked files and all ' + prodNames.size + ' production packages');
};
exports.findUnexpected = findUnexpected;
exports.findMissingPackages = findMissingPackages;
exports.productionPackageNames = productionPackageNames;
exports.checkAsar = checkAsar;
