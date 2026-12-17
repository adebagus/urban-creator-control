// Audit 2.1.2 (9): development-only socket events were still served to every
// page on the network: serialInject (raw bytes to the port, even mid-job),
// setqueuePointer, forceQueue, dump, jogTo (sent a broken "$J=G91G21..."),
// setZero and gotoZero (a diagonal G0 X0 Y0 Z0). No page used them.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.js'), 'utf8');
const GONE = ['setqueuePointer', 'forceQueue', 'serialInject', 'dump', 'jogTo', 'setZero', 'gotoZero'];

test('the development socket events are no longer handled', () => {
  for (const ev of GONE) {
    assert.doesNotMatch(INDEX, new RegExp("socket\\.on\\(['\"]" + ev + "['\"]"), ev);
  }
});

test('no page emits them', () => {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'lib') walk(p); } else if (/\.(js|html)$/.test(e.name)) files.push(p);
    }
  })(path.join(ROOT, 'app'));
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const ev of GONE) assert.doesNotMatch(src, new RegExp("emit\\(['\"]" + ev + "['\"]"), f + ' ' + ev);
  }
});
