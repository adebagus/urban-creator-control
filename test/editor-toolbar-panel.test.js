// Found while taking the after-bench screenshots: with the bottom panel open
// on "Editor GCODE", the editor's button bar (Perbarui 3D, Simpan, Cari/Ganti,
// ...) was position: fixed - it hung below the panel, over the status bar.
// Now it is a row under the editor inside the panel, and the editor leaves
// room for it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

test('the editor bar flows under the editor inside the bottom panel', () => {
  const css = read('app/css/layout.css');
  assert.match(css, /#c5bottom #tab-two \.fixed-bottom \{\s*position: static !important;/);
});

test('the editor is sized to its box minus that bar', () => {
  const v = read('app/js/viewer.js');
  assert.match(v, /if \(box && id === 'editor'\) \{\s*var bar = el\.parentNode && el\.parentNode\.querySelector\('\.fixed-bottom'\);\s*if \(bar\) newHeight -= bar\.offsetHeight \+ 8;/);
});
