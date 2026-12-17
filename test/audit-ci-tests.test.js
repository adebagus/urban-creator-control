// audit 2.1.2 (15): "npm test" ran "node --test test/" - on Node 22 that
// runs nothing useful (a folder is not a test file) - and the Build/release
// workflow built installers without running the tests at all.
// Now "npm test" runs every test file (node expands the pattern itself, the
// same on Windows), and the workflow runs the tests first: no build without them.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const WF = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build.yml'), 'utf8').replace(/\r\n/g, '\n');

test('npm test runs every *.test.js file, with the pattern expanded by node (works in cmd.exe too)', () => {
  assert.equal(pkg.scripts.test, 'node --test "test/*.test.js"');
});

test('build.yml: a "test" job on Ubuntu with Node 22 installs without install scripts and runs npm test', () => {
  const at = WF.indexOf('\n  test:\n');
  assert.notEqual(at, -1, 'a test job');
  const job = WF.slice(at, WF.indexOf('\n  release:\n'));
  assert.match(job, /runs-on: ubuntu-latest/);
  assert.match(job, /uses: actions\/checkout@v4/);
  assert.match(job, /node-version: 22/);
  assert.match(job, /run: npm ci --ignore-scripts/);
  assert.match(job, /run: npm test/);
});

test('build.yml: the build waits for the tests (release needs test)', () => {
  const rel = WF.slice(WF.indexOf('\n  release:\n'), WF.indexOf('\n    steps:', WF.indexOf('\n  release:\n')));
  assert.match(rel, /\n    needs: test\n/);
});

test('build.yml: no draft release when the tests failed (the build was skipped)', () => {
  const draft = WF.slice(WF.indexOf('\n  draft:\n'));
  assert.match(draft, /\n    if: always\(\) && needs\.release\.result != 'skipped' && startsWith\(github\.ref, 'refs\/tags\/v'\)\n/);
});
