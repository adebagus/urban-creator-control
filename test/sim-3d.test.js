// Bench Des 2026 (7): "Simulasi - alat diam saja" (build 2b174cdc, a router
// file). The worker times a G0 without an F at 100 mm/min, so the first rapid
// took ~40 s at 1x and the bit looked frozen; and a theme change drew a
// second marker that the simulation then moved out of sight. Now: rapids at
// the machine's rapid rate ($110-$112, else 3000 mm/min), 1x/2x/5x/10x, Jeda /
// Lanjut, Stop stops at once, one marker. Display only - nothing is sent.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('app/lib/3dview/3dview.js');

function env(points, opts = {}) {
  const e = { tweens: [], paused: 0, resumed: 0, killed: 0, shown: {}, text: {}, emitted: [] };
  const pos = { x: 0, y: 0, z: 0 };
  const ctx = {
    console, Math, parseInt, parseFloat,
    THREE: { ObjectLoader: class {}, MeshPhongMaterial: class { constructor(o) { Object.assign(this, o); } } },
    TweenMax: {
      to: (target, sec, vars) => { e.tweens.push({ target, sec, vars }); },
      pauseAll: () => { e.paused++; }, resumeAll: () => { e.resumed++; }, killTweensOf: () => { e.killed++; },
    },
    Linear: { easeNone: 'linear' },
    cone: { position: pos, material: null },
    scene: { getObjectByName: () => true },
    disable3Drealtimepos: false,
    grblParams: opts.grblParams || {},
    editor: { gotoLine() {} },
    t: (k) => ({ 'ui:view.pauseSim': 'Jeda Sim', 'ui:view.resumeSim': 'Lanjut Sim' }[k] || k),
    Metro: { toast: { create() {} } },
    socket: { emit: (ev) => e.emitted.push(ev) },
    sendGcode: () => e.emitted.push('sendGcode'),
    $: (sel) => ({
      show() { e.shown[sel] = true; return this; }, hide() { e.shown[sel] = false; return this; },
      text(v) { e.text[sel] = v; return this; }, html(v) { e.text[sel] = v; return this; }, attr() { return this; },
      toggleClass() { return this; }, removeClass() { return this; }, click() {},
    }),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC.replace('var loader = new THREE.ObjectLoader();', ''), ctx);
  vm.runInContext('object = ' + JSON.stringify({ userData: { pointCount: points.length, inch: !!opts.inch } }) + '; object.userData.linePoints = ' + JSON.stringify(points) + ';', ctx);
  e.ctx = ctx;
  e.done = () => { const tw = e.tweens[e.tweens.length - 1]; tw.vars.onComplete(); };
  return e;
}

// a file: start, a 50 mm rapid, a plunge, a cut (timeMins from F), a fake arc helper point, one more cut
const PTS = [
  { x: 0, y: 0, z: 0, g: -1, timeMins: 0, fake: true },
  { x: 0, y: 0, z: 5, g: 0, timeMins: 0.066 },
  { x: 30, y: 40, z: 5, g: 0, timeMins: 0.66 },
  { x: 30, y: 40, z: -1, g: 1, timeMins: 0.0396 },
  { x: 31, y: 40, z: -1, g: 2, timeMins: 0.001, fake: true },
  { x: 40, y: 40, z: -1, g: 1, timeMins: 0.0132 },
];

test('rapids at the machine rapid rate (not the 100 mm/min estimate); cuts from their F; the speed factor divides; inch files in mm', () => {
  const e = env(PTS);
  const sec = (i, inch, rapid, f) => e.ctx.simSegmentSeconds(PTS, i, inch, rapid, f);
  assert.equal(sec(2, false, 3000, 1), 1, '50 mm at 3000 mm/min = 1 s (was 0.66 min = 40 s)');
  assert.equal(sec(2, false, 6000, 1), 0.5);
  assert.equal(sec(2, false, 3000, 5), 0.2);
  assert.equal(Math.round(sec(3, false, 3000, 1) * 1000) / 1000, 2.376, 'a cut: its own time');
  assert.equal(sec(2, true, 3000, 1), 25.4, 'an inch file: 50 in');
  assert.equal(e.ctx.simRapidRate(), 3000, 'no settings read: 3000 mm/min');
  assert.equal(env(PTS, { grblParams: { $110: '5000', $111: '4000', $112: '1500' } }).ctx.simRapidRate(), 1500, 'the slowest axis');
});

test('speed: 1x -> 2x -> 5x -> 10x -> 1x', () => {
  const e = env(PTS);
  const seen = [];
  for (let i = 0; i < 5; i++) { e.ctx.simSpeed(); seen.push(e.text['#simspeedval']); }
  assert.deepEqual(seen, [2, 5, 10, 1, 2]);
});

test('start: the marker goes point by point from the start to the end (fake helper points skipped), then stops by itself', () => {
  const e = env(PTS);
  e.ctx.sim();
  assert.equal(e.shown['#pauseSimBtn'], true);
  assert.equal(e.shown['#runSimBtn'], false);
  const targets = [];
  while (e.ctx.simRunning && e.tweens.length < 20) {
    const tw = e.tweens[e.tweens.length - 1];
    targets.push([tw.vars.x, tw.vars.y, tw.vars.z, Math.round(tw.sec * 1000) / 1000]);
    assert.equal(tw.target, e.ctx.cone.position, 'the marker itself');
    e.done();
  }
  assert.deepEqual(targets, [[0, 0, 5, 0.1], [30, 40, 5, 1], [30, 40, -1, 2.376], [40, 40, -1, 0.792]], 'every real point, in order');
  assert.equal(e.ctx.simRunning, false, 'stopped at the end');
  assert.equal(e.shown['#runSimBtn'], true);
});

test('Jeda / Lanjut and Stop; nothing is ever sent to the controller', () => {
  const e = env(PTS);
  e.ctx.sim();
  e.ctx.simPause();
  assert.equal(e.paused, 1);
  assert.equal(e.text['#pauseSimLabel'], 'Lanjut Sim');
  e.ctx.simPause();
  assert.equal(e.resumed, 1);
  assert.equal(e.text['#pauseSimLabel'], 'Jeda Sim');
  e.ctx.simPause(); // paused, then Stop
  e.ctx.simstop();
  assert.equal(e.killed, 1, 'the marker stops now, not at the end of its move');
  assert.equal(e.resumed, 2, 'the paused timeline is released');
  assert.equal(e.ctx.simRunning, false);
  assert.equal(e.shown['#pauseSimBtn'], false);
  assert.deepEqual(e.emitted, []);
  const code = ['sim', 'runSim', 'simstop', 'simPause', 'simSpeed', 'simSegmentSeconds'].map((n) => SRC.slice(SRC.indexOf('function ' + n + '('), SRC.indexOf('\n}\n', SRC.indexOf('function ' + n + '(')))).join('\n');
  assert.doesNotMatch(code, /socket\.emit|sendGcode|runJob|addQ/, 'display only');
});

test('wiring: the Jeda button, its texts in both languages; one marker after a redraw (theme)', () => {
  const html = read('app/index.html');
  assert.match(html, /<button id="pauseSimBtn" style="display: none;"[^>]*onclick="simPause\(\)"><i class="fas fa-pause"><\/i> <span id="pauseSimLabel" data-i18n="ui:view\.pauseSim">Jeda Sim<\/span><\/button>/);
  for (const l of ['id', 'en']) for (const k of ['pauseSim', 'resumeSim', 'pauseSimTip']) assert.ok(JSON.parse(read('app/i18n/ui.' + l + '.json')).view[k], l + ' ' + k);
  assert.match(read('app/js/viewer.js'), /function drawWorkspace\(xmin, xmax, ymin, ymax\) \{\s*(\/\/[^\n]*\n\s*)*while \(workspace\.children\.length\) workspace\.remove\(workspace\.children\[0\]\);/);
});

// bench penutup Des 2026 (3): after Stop the status bar still read "Sim Line: 27"
test('Stop (and the end of the run) puts the status bar back to "Antrean job: <n>" from the live queue', () => {
  for (const how of ['stop', 'end']) {
    const e = env(PTS);
    e.ctx.t = (k, o) => (k === 'ui:status.queue' ? 'Antrean job: ' + o.n : k);
    e.ctx.laststatus = { comms: { queue: 3 } };
    e.ctx.sim();
    e.done();
    e.done();
    assert.match(e.text['#gcodesent'], /^Sim Line: \d+$/, 'during the simulation');
    if (how === 'stop') e.ctx.simstop();
    else while (e.ctx.simRunning) e.done();
    assert.equal(e.text['#gcodesent'], 'Antrean job: 3', how);
  }
  const e = env(PTS);
  e.ctx.t = (k, o) => (k === 'ui:status.queue' ? 'Antrean job: ' + o.n : k);
  e.ctx.sim();
  e.ctx.simstop();
  assert.equal(e.text['#gcodesent'], 'Antrean job: 0', 'no status yet: 0');
});
