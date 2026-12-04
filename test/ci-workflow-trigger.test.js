// The Build/release workflow builds on 3 OSes, signs (DigiCert) and creates a
// GitHub release (release: true). It ran on EVERY push - a backup push of a
// branch would have built, signed and drafted a release. Only a version tag
// (v*) or a manual run may start it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('build.yml: triggered by a v* tag push or workflow_dispatch only - no branch push, no pull_request', () => {
  const y = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'build.yml'), 'utf8').replace(/\r\n/g, '\n');
  const on = /\non:\n((?:[ #].*\n|\n)*)/.exec(y);
  assert.ok(on, 'an "on:" block, not "on: push"');
  const block = on[1].replace(/#.*$/gm, '');
  assert.match(block, /^ {2}push:\n {4}tags:\n {6}- 'v\*'\n/m);
  assert.match(block, /^ {2}workflow_dispatch:/m);
  assert.doesNotMatch(block, /branches|pull_request/);
  assert.doesNotMatch(y, /^on: *push *$/m);
});

// 2.1.0 release: the repo has no signing secrets. The DigiCert steps (download
// smtools with the API key, certsync) would fail the Windows job; they run only
// when the secrets exist, otherwise the build goes on UNSIGNED. A manual run
// only builds (artifacts); a v* tag makes a DRAFT release - never published here.
test('build.yml: signing only with its secrets; manual run = build only; a tag = a DRAFT release with notes + SHA-256', () => {
  const yaml = require('js-yaml');
  const src = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'build.yml'), 'utf8');
  const wf = yaml.load(src);
  const rel = wf.jobs.release;
  assert.match(rel.env.HAS_WIN_SIGNING, /secrets\.SM_API_KEY != ''/);
  const step = (name) => rel.steps.find((s) => s.name === name);
  for (const n of ['Setup Certificate (Windows)', 'Set variables (Windows)', 'Setup SSM KSP on windows latest (Windows)', 'Certificates Sync']) {
    assert.match(step(n).if, /env\.HAS_WIN_SIGNING == 'true'/, n);
  }
  assert.match(step('Prepare for app notarization (macos)').if, /env\.HAS_MAC_NOTARIZE == 'true'/);
  assert.equal(step('Electron Builder Action').with.release, "${{ startsWith(github.ref, 'refs/tags/v') }}");
  assert.equal(step('Keep the installers').uses, 'actions/upload-artifact@v4');
  const draft = wf.jobs.draft;
  assert.equal(draft.needs, 'release');
  assert.match(draft.if, /startsWith\(github\.ref, 'refs\/tags\/v'\)/);
  const run = draft.steps.find((s) => s.name === 'Create the draft release').run;
  assert.match(run, /gh release create "\$tag" --draft /);
  assert.doesNotMatch(run, /--draft=false|gh release edit[^\n]*--draft=false/, 'never published by CI');
  assert.match(run, /RELEASE_NOTES-\$\{version\}\.md/);
  assert.match(run, /sha256sum/);
  assert.match(run, /if \[ "\$HAS_WIN_SIGNING" = "true" \]; then\n\s+for f in artifacts\/\*\.exe/, 'an unsigned Windows build is not attached');
  // package.json publishes nothing itself
  assert.equal(require('../package.json').build.publish, null);
});

// found in the manual run before the 2.1.0 tag: the Linux .deb failed ("Please
// specify author 'email'") and fail-fast cancelled Windows and macOS with it
test('build.yml: one OS cannot cancel the others; Windows must build, macOS / Linux may fail; the deb maintainer is set in CI only', () => {
  const yaml = require('js-yaml');
  const wf = yaml.load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'build.yml'), 'utf8'));
  const rel = wf.jobs.release;
  assert.equal(rel.strategy['fail-fast'], false);
  assert.equal(rel['continue-on-error'], "${{ !startsWith(matrix.os, 'windows') }}");
  const deb = rel.steps.find((s) => s.name === 'Deb maintainer (Linux)');
  assert.match(deb.if, /startsWith\(matrix\.os, 'ubuntu'\)/);
  assert.match(deb.run, /^npm pkg set build\.linux\.maintainer=/);
  assert.ok(rel.steps.indexOf(deb) < rel.steps.findIndex((s) => s.name === 'Electron Builder Action'));
  assert.equal(require('../package.json').build.linux.maintainer, undefined, 'package.json itself unchanged');
});
