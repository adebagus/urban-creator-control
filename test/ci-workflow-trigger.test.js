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
