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

function checkAsar(asarPath, tracked) {
  const bad = findUnexpected(listAsar(asarPath), tracked);
  if (bad.length) {
    throw new Error('checkPackagedFiles: ' + bad.length + ' unexpected file(s) in ' + asarPath +
      ' (not tracked by git, or a log) - commit them or keep them out of build.files:\n  ' + bad.join('\n  '));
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
  checkAsar(asarPath, trackedFiles(context.packager.projectDir));
  console.log('  • checkPackagedFiles: ' + asarPath + ' holds only git-tracked files');
};
exports.findUnexpected = findUnexpected;
exports.checkAsar = checkAsar;
