// Pemulihan 2g (Dec 2026): the recovery preview in the 3D View - before the
// start line K grey, K..N (cut again) yellow, the start point marked; after N
// the file's own colours. Display only. The worker gives every point its file
// line; the dialog shows / clears it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { recoveryPreviewSegments } = require('../app/js/recovery-preview.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

// what the worker gives: points with positions and their file lines
function data(points) {
  return {
    n: points.length,
    pos: Float32Array.from(points.flatMap((p) => [p.x, p.y, p.z])),
    fake: Uint8Array.from(points.map((p) => (p.fake ? 1 : 0))),
    line: Uint32Array.from(points.map((p) => p.line)),
  };
}
// a line per point: x = line number, y 0, z -1
const straight = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: 0, z: -1, line: from + i }));

test('segments: before K grey, K..N yellow, after N nothing (the file keeps its colours); the start = where line K begins', () => {
  const s = recoveryPreviewSegments(data(straight(1, 10)), 4, 7);
  const segs = (a) => Array.from({ length: a.length / 6 }, (_, i) => [a[i * 6], a[i * 6 + 3]]);
  assert.deepEqual(segs(s.grey), [[1, 2], [2, 3]], 'the moves of lines 2 and 3');
  assert.deepEqual(segs(s.yellow), [[3, 4], [4, 5], [5, 6], [6, 7]], 'lines 4..7 - cut again');
  assert.deepEqual(s.start, { x: 3, y: 0, z: -1 }, 'the end of line 3 = the start of line 4');
});

test('segments: fake points (arc helpers) draw nothing; K = N works; nothing usable -> empty', () => {
  const pts = straight(1, 6);
  pts[3].fake = true;
  const s = recoveryPreviewSegments(data(pts), 3, 3);
  assert.equal(s.yellow.length, 6, 'only line 3');
  assert.equal(s.grey.length, 6, 'line 2 only (point 4 is fake and line >= K)');
  assert.deepEqual(recoveryPreviewSegments(null, 3, 5).grey.length, 0);
  assert.deepEqual(recoveryPreviewSegments({ n: 3, pos: new Float32Array(9) }, 2, 2).start, null, 'an old worker without lines: nothing');
});

test('wiring: the worker sends the line of every point; the dialog shows the preview for a stopped job and clears it when closed without a start, at the end of the job and with a new file', () => {
  const w = read('app/lib/3dview/workers/verylitegcodeviewer.js');
  assert.match(w, /line: Uint32Array\.from\(ptLine\),/);
  assert.match(w, /result\.power\.buffer, result\.line\.buffer\]/);
  assert.match(w, /parseLineNo = i \+ 1; \/\/ Pemulihan 2g\s*if \(this\.parseLine\(lines\[i\], i\) === false\)/);
  const r = read('app/wizards/resume/resume.js');
  // v2.1.1: the dialog is general - the preview marks the chosen start line (no stopped line here)
  assert.match(r, /if \(typeof recoveryPreviewShow === 'function' && plan\.start >= 1\) recoveryPreviewShow\(plan\.start, plan\.start\);/);
  assert.match(r, /if \(!session\.started && typeof recoveryPreviewClear === 'function'\) recoveryPreviewClear\(\);/);
  const ws = read('app/js/websocket.js');
  assert.equal((ws.match(/recoveryPreviewClear\(\)/g) || []).length, 2, 'jobComplete (a timed job) and jobStopped');
  assert.match(read('app/js/laser-preview.js'), /laserPreview\.data = data;\s*if \(typeof recoveryPreviewClear === 'function'\) recoveryPreviewClear\(\);/);
  const html = read('app/index.html');
  assert.ok(html.indexOf('src="js/laser-preview.js"') < html.indexOf('src="js/recovery-preview.js"'));
  const src = read('app/js/recovery-preview.js');
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /sendGcode|socket\.emit|runJob/, 'display only');
});

test('three.js part: a group "recoverypreview" (grey, yellow, the mark) on the G-code object, drawn on top; shown once per K/N', () => {
  const added = [];
  const ctx = {
    laserPreview: { obj: { add: (g) => added.push(g), getObjectByName: () => null, remove() {} }, data: data(straight(1, 10)) },
    THREE: {
      Group: class { constructor() { this.children = []; } add(c) { this.children.push(c); } },
      BufferGeometry: class { addAttribute(n, a) { this.attr = a; } },
      Float32BufferAttribute: class { constructor(a) { this.array = a; } },
      LineBasicMaterial: class { constructor(o) { Object.assign(this, o); } },
      LineSegments: class { constructor(g, m) { this.geometry = g; this.material = m; } },
      Mesh: class { constructor(g, m) { this.material = m; this.position = { set: (x, y, z) => { this.at = [x, y, z]; } }; } },
      SphereGeometry: class {},
      MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); } },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/recovery-preview.js'), ctx);
  ctx.recoveryPreviewShow(4, 7);
  assert.equal(added.length, 1);
  const g = added[0];
  assert.equal(g.name, 'recoverypreview');
  assert.deepEqual(g.children.map((c) => c.material.color), [0x9aa0a6, 0xf5b800, 0xc2410c]);
  assert.ok(g.children.every((c) => c.material.depthTest === false), 'on top of the file\'s own lines');
  assert.deepEqual(g.children[2].at, [3, 0, -1]);
  ctx.recoveryPreviewShow(4, 7);
  assert.equal(added.length, 1, 'the same K/N: not rebuilt (the dialog refreshes every 500 ms)');
});
