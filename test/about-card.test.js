// D1 (2.1.0): an About card (Troubleshooting) - "Berbasis OpenBuilds CONTROL
// (GPL-3.0)", the version, and links to the source code and the license.
// The links open fixed URLs from the server (socket "openAboutLink" with a
// key); nothing the client sends becomes a URL.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { SRC } = require('./helpers/index-src');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('the About card: GPL attribution, version, source and license links', () => {
  const html = read('app/index.html');
  const s = html.indexOf('id="aboutCard"');
  assert.notEqual(s, -1, 'About card present');
  const card = html.slice(s, html.indexOf('id="changelog"'));
  assert.match(card, /Berbasis OpenBuilds CONTROL \(GPL-3\.0\)/);
  assert.match(card, /id="aboutVersion"/);
  assert.match(card, /onclick="socket\.emit\('openAboutLink', 'source'\); return false;"[^>]*>github\.com\/adebagus\/urban-creator-control</);
  assert.match(card, /onclick="socket\.emit\('openAboutLink', 'license'\); return false;"/);
  assert.ok(html.indexOf('id="aboutCard"') < html.indexOf('id="changelog"'), 'above the Changelog card');
  // the version shown is the one the status carries, like "Installed Version"
  assert.match(read('app/js/websocket.js'), /\$\('#driverver, #aboutVersion'\)\.html\("v" \+ status\.driver\.version\)/);
});

test('openAboutLink opens only its fixed URLs', () => {
  const marker = 'socket.on("openAboutLink", function(which) {';
  const s = SRC.indexOf(marker);
  assert.notEqual(s, -1);
  const src = SRC.slice(s + 'socket.on("openAboutLink", '.length, SRC.indexOf('\n  });\n', s) + 4);
  const opened = [];
  const ctx = { require: (m) => (m === 'electron' ? { shell: { openExternal: (u) => opened.push(u) } } : null) };
  vm.createContext(ctx);
  const handler = vm.runInContext('(' + src + ')', ctx);
  handler('source');
  handler('license');
  handler('https://evil.example');
  handler({ toString: () => 'source' });
  handler('__proto__');
  handler('constructor');
  assert.deepEqual(opened, [
    'https://github.com/adebagus/urban-creator-control',
    'https://github.com/adebagus/urban-creator-control/blob/master/LICENSE',
  ]);
});

test('the source link is the repository package.json names', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.repository, 'https://github.com/adebagus/urban-creator-control');
  assert.match(SRC, new RegExp("source: '" + pkg.repository.replace(/[./]/g, '\\$&') + "'"));
});
