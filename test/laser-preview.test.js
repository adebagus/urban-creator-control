// C13 (2.1.0): laser preview in the 3D View - display only.
// The gcode worker now also gives the laser power of every point and sends
// typed arrays instead of a JSON string; everything it gave before (points,
// G0/G1/G2 kind, fake points, times, total time, inch) must stay identical.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { runWorker, WORKER_SRC } = require('./helpers/gcode-worker');
const lp = require('../app/js/laser-preview');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

// the worker as it was before C13 (2.0.1), for the equivalence check
const OLD_WORKER = execSync('git show v2.0.1:app/lib/3dview/workers/verylitegcodeviewer.js', { cwd: ROOT }).toString();

// LightBurn-style GRBL raster: G91, S on every G1, no spaces, M4
function lightburnRaster(rows, cols) {
  const out = ['; LightBurn 1.4.03', 'G00 G17 G40 G21 G54', 'G90', 'M4', '; Image @ 6000 mm/min, 60% power', 'G0 X10Y10', 'G91'];
  for (let r = 0; r < rows; r++) {
    const dir = r % 2 ? -1 : 1;
    for (let c = 0; c < cols; c++) out.push('G1 X' + (dir * 0.2) + 'S' + ((r * 37 + c * 91) % 1001) + (r + c === 0 ? 'F6000' : ''));
    out.push('G1 Y0.1S0');
  }
  out.push('G90', 'M5', 'G0 X0 Y0', 'M2');
  return out.join('\n');
}

const ROUTER = [
  '(router job)', 'N10 G21 G90', 'M3 S12000', 'G0 Z5', 'G0 X10 Y10', 'G1 Z-1 F300', 'G1 X50 F1000', 'G2 X60 Y20 I0 J10',
  'G3 X50 Y30 R10', 'G1 X10 ; back', 'G91', 'G1 X5 Y5', 'G1 X-5', 'G90', 'G0 Z5', 'M5', 'T2 M6', 'M3 S18000', 'G0 X0 Y0', 'G1 Z-2', 'G1 X20', 'G0 Z5', 'M30',
].join('\n');
const INCH = ['G20', 'G90', 'M3 S10000', 'G0 X1 Y1', 'G1 Z-0.05 F20', 'G2 X2 Y2 I1 J0', 'G0 Z0.2', 'M5'].join('\n');
const VECTOR_LASER = ['G21', 'G90', 'M4 S800', 'G0 X0 Y0', 'G1 X20 F1200', 'G1 Y20', 'G1 X0', 'G1 Y0', 'M5', 'G0 X0 Y0'].join('\n');

test('worker: the same points, kinds, fake points and times as the 2.0.1 worker (router, arcs, G91, inch, laser raster)', () => {
  for (const [name, g] of [['router', ROUTER], ['inch', INCH], ['raster', lightburnRaster(12, 30)], ['vector', VECTOR_LASER]]) {
    const old = JSON.parse(runWorker(g, OLD_WORKER).result);
    const neu = runWorker(g).result;
    assert.equal(neu.v, 2, name);
    assert.equal(neu.n, old.linePoints.length, name + ' point count');
    assert.equal(neu.totalTime, old.totalTime, name + ' total time');
    assert.equal(neu.inch, old.inch, name + ' inch');
    old.linePoints.forEach((p, i) => {
      assert.equal(neu.pos[i * 3], Math.fround(p.x), name + ' x ' + i);
      assert.equal(neu.pos[i * 3 + 1], Math.fround(p.y), name + ' y ' + i);
      assert.equal(neu.pos[i * 3 + 2], Math.fround(p.z), name + ' z ' + i);
      assert.equal(neu.g[i], p.g, name + ' g ' + i);
      assert.equal(!!neu.fake[i], !!p.fake, name + ' fake ' + i);
      assert.equal(neu.time[i], p.timeMins || 0, name + ' time ' + i);
    });
  }
});

// Random programs mixing lines the fast path takes ("G1X0.1S255F6000",
// "g01 x-.5 y2.", "X10  Y-2.5") with lines it must leave to the old path
// (N numbers, comments, "X 10", "+5", arcs, M/T words, modal-only lines).
function fuzzProgram(seed, lines) {
  let st = seed;
  const rnd = () => ((st = (st * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const num = () => pick(['', '-']) + pick([String(Math.floor(rnd() * 200)), (rnd() * 100).toFixed(3), '.' + Math.floor(rnd() * 99), Math.floor(rnd() * 9) + '.']);
  const word = () => pick(['X', 'Y', 'Z', 'F', 'S', 'x', 'y', 's', 'f']) + num();
  const gw = () => pick(['', 'G0', 'G1', 'G00', 'G01', 'g1', 'G2', 'G3', 'G02', 'G03']);
  const out = [];
  for (let i = 0; i < lines; i++) {
    const r = rnd();
    if (r < 0.55) {
      const ws = pick(['', ' ', '  ', '\t']);
      let l = gw();
      const n = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) l += (l ? ws : '') + word();
      if (/^G0?[23]/i.test(l)) l += ' I' + num() + ' J' + num();
      out.push(pick(['', ' ']) + l + pick(['', ' ']));
    } else {
      out.push(pick([
        'G90', 'G91', 'G21', 'G20', 'M3 S' + num(), 'M4', 'M5', 'M03 S500', 'N' + i + ' G1 X' + num(), '(comment X1 Y2)', '; note',
        'G1 X 10 Y5', 'G1 X+5', 'G1 X1 ; tail', 'G1 X2 (c) Y3', 'S' + num(), 'F1200', 'T1 M6', 'G0 Z5', 'G92 X0 Y0', '', 'G1 A5 X1',
        'G2 X5 Y5 R3', 'G3 X0 Y0 R-3', 'G17', 'G10 L20 P0 X0', 'G1.5 X1', 'G010 X1',
      ]));
    }
  }
  return out.join('\n');
}

test('worker fast path: 300 random programs give exactly what the 2.0.1 worker gives', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const g = fuzzProgram(seed, 60);
    const old = JSON.parse(runWorker(g, OLD_WORKER).result);
    const neu = runWorker(g).result;
    const where = 'seed ' + seed;
    assert.equal(neu.n, old.linePoints.length, where + ' count');
    assert.equal(neu.totalTime, old.totalTime, where + ' time');
    old.linePoints.forEach((p, i) => {
      if (neu.pos[i * 3] !== Math.fround(p.x) || neu.pos[i * 3 + 1] !== Math.fround(p.y) || neu.pos[i * 3 + 2] !== Math.fround(p.z) ||
        neu.g[i] !== p.g || !!neu.fake[i] !== !!p.fake || neu.time[i] !== (p.timeMins || 0)) {
        assert.fail(where + ' point ' + i + ': ' + JSON.stringify(p) + ' vs ' + [neu.pos[i * 3], neu.pos[i * 3 + 1], neu.pos[i * 3 + 2], neu.g[i], neu.fake[i], neu.time[i]] + '\n' + g);
      }
    });
  }
});

test('worker: laser power per point - S modal, never relative under G91; G0, S0 and M5 burn nothing', () => {
  const r = runWorker(['G21', 'G90', 'M4', 'G0 X10Y10', 'G91', 'G1 X1S300F6000', 'G1 X1', 'G1 X1S500', 'G1 Y0.1S0', 'G1 X-1S200', 'G90', 'M5', 'G1 X0', 'G0 X5'].join('\n')).result;
  const pw = Array.from(r.power);
  const moves = pw.slice(-8); // G0 X10Y10 ... G0 X5 (the "G90"/"G91"/"M4"/"G21" lines add no point)
  assert.deepEqual(moves, [0, 300, 300, 500, 0, 200, 0, 0]); // 2nd G1: S300 modal, not 300+300
  assert.equal(r.laser.maxPower, 500);
  assert.equal(r.laser.m4, true);
  // "M3 S1000" then moves with no S: the S of the M3 line burns
  const m3 = runWorker(['G21', 'M3 S1000', 'G1 X10 F500', 'G1 Y10', 'G0 X0'].join('\n')).result;
  assert.deepEqual(Array.from(m3.power).slice(-3), [1000, 1000, 0]);
  // M03 / M05 spelled with the zero
  const m03 = runWorker(['M03 S700', 'G1 X1 F100', 'M05', 'G1 X2'].join('\n')).result;
  assert.deepEqual(Array.from(m03.power).filter((p, i) => !m03.fake[i]), [700, 0]);
});

test('detection: S varying along the moves = laser; S only on M3 = router; $32=1 makes a burning file laser', () => {
  const info = (g) => runWorker(g).result.laser;
  assert.deepEqual(lp.laserDetect(info(lightburnRaster(4, 10)), {}), { laser: true, reason: 'S' });
  assert.deepEqual(lp.laserDetect(info(ROUTER), { $32: 0 }), { laser: false, reason: '' }, 'router: S12000/S18000 on M3 lines only');
  assert.deepEqual(lp.laserDetect(info(ROUTER), { $32: '1' }), { laser: true, reason: '$32' });
  assert.deepEqual(lp.laserDetect(info(VECTOR_LASER), { $32: 0 }), { laser: false, reason: '' }, 'constant S on M4, $32=0');
  assert.deepEqual(lp.laserDetect(info(VECTOR_LASER), { $32: 1 }), { laser: true, reason: '$32' });
  // nothing burns (no M3/M4): never laser, even with $32=1
  assert.equal(lp.laserDetect(info('G0 X1\nG1 X2 F100 S500\nG1 X3 S400'), { $32: 1 }).laser, false);
  // a few S words are not "varying along the moves" yet
  const few = info(['M4', 'G1 X1 S100 F100', 'G1 X2 S200', 'G1 X3 S300'].join('\n'));
  assert.equal(few.motionS, 3);
  assert.equal(lp.laserDetect(few, {}).laser, false);
  assert.ok(lp.LASER_MIN_MOTION_S >= 10);
});

test('preview geometry: only burning moves, coloured from low to high S', () => {
  const r = runWorker(['G21', 'M4', 'G0 X0 Y0', 'G1 X10 S1000 F100', 'G1 X20 S0', 'G1 X30 S500', 'G0 X0', 'M5', 'G1 X5'].join('\n')).result;
  const LOW = 0xe3cfa8, HIGH = 0x2a1404;
  const seg = lp.laserSegments(r, LOW, HIGH);
  assert.equal(seg.count, 2, 'S1000 and S500 moves; not S0, G0 or after M5');
  assert.equal(seg.maxPower, 1000);
  assert.deepEqual(Array.from(seg.pos.slice(0, 6)), [0, 0, 0, 10, 0, 0]);
  assert.deepEqual(Array.from(seg.pos.slice(6, 12)), [20, 0, 0, 30, 0, 0]);
  const rgb = (hex) => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255].map(Math.fround);
  assert.deepEqual(Array.from(seg.col.slice(0, 3)), rgb(HIGH), 'S1000 = darkest');
  const mid = Array.from(seg.col.slice(6, 9));
  rgb(LOW).forEach((lo, k) => { const hi = rgb(HIGH)[k]; assert.ok(Math.abs(mid[k] - (lo + hi) / 2) < 0.02, 'S500 halfway'); });
  assert.deepEqual(lp.laserRamp(0, LOW, HIGH).map(Math.fround), rgb(LOW));
  assert.deepEqual(lp.laserRamp(2, LOW, HIGH).map(Math.fround), rgb(HIGH), 'clamped');
});

test('worker: about 50 progress messages per file, not one per 100 lines', () => {
  const big = lightburnRaster(60, 200); // ~12k lines
  assert.ok(runWorker(big).progress <= 52);
  assert.ok(runWorker(big, OLD_WORKER).progress > 100, 'the old worker sent ' + runWorker(big, OLD_WORKER).progress);
});

test('display only: no sending anywhere; the loaded text still goes to the editor and the parser untouched', () => {
  for (const f of ['app/js/laser-preview.js', 'app/lib/3dview/3dview.js']) {
    const src = read(f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /socket\.emit|sendGcode\(|runJob|runCommand|\$\.post|XMLHttpRequest|fetch\(/, f);
  }
  assert.doesNotMatch(WORKER_SRC, /socket|XMLHttpRequest|fetch\(/);
  // main.js loadFile(): the same text to the editor and to the 3D parser, as in 2.0.1
  const load = read('app/js/main.js');
  assert.match(load, /editor\.session\.setValue\(this\.result\);/);
  assert.match(load, /parseGcodeInWebWorker\(this\.result\)/);
});

test('wiring: button and legend in the 3D View, the script loaded, theme colours for both themes, texts in both languages', () => {
  const html = read('app/index.html');
  assert.match(html, /<button id="laserPreviewBtn" style="display: none;"[^>]*onclick="toggleLaserPreview\(\)"/);
  assert.match(html, /<div id="laserLegend" style="display: none;">/);
  assert.ok(html.indexOf('js/laser-preview.js') > 0 && html.indexOf('js/laser-preview.js') < html.indexOf('lib/3dview/3dview.js'));
  const theme = read('app/js/theme.js');
  assert.equal((theme.match(/LASER_LOW: 0x/g) || []).length, 2);
  assert.equal((theme.match(/LASER_HIGH: 0x/g) || []).length, 2);
  assert.match(theme, /laserPreviewRecolor\(\)/);
  assert.match(read('app/lib/3dview/3dview.js'), /laserPreviewSetup\(object, e\.data\)/);
  for (const l of ['id', 'en']) {
    const v = JSON.parse(read('app/i18n/ui.' + l + '.json')).view;
    assert.ok(v.laser && v.laserTip && v.laserLegend, l);
  }
});

test('legend: top right of the 3D View in both themes - never bottom left, where the status bar covers it', () => {
  const css = read('app/css/main.css');
  const rule = css.match(/#laserLegend \{([^}]*)\}/)[1];
  assert.match(rule, /position: absolute;/);
  assert.match(rule, /right: 10px;/);
  assert.match(rule, /top: 10px;/);
  assert.doesNotMatch(rule, /bottom:|left:/);
  // the dark theme changes colours only
  for (const m of css.matchAll(/\.theme_\w+ #laserLegend \{([^}]*)\}/g)) assert.doesNotMatch(m[1], /top|bottom|left|right|position/);
});
