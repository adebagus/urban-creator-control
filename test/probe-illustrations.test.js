// After-bench 1: the Probe panel's drawings - as wide as the panel, two
// views (from above: stock, plate on the chosen corner / side, where the bit
// starts, every move numbered like the confirmation dialog; from the side:
// plate, wall, thickness, how deep the bit goes down), following every
// choice. data-steps on the <svg> = the numbered moves; it must be exactly
// the plan's moves (probe-plan.js probePlan().dirs) for every tab, corner,
// side, hole / boss and 1-2 passes.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const PP = require('../app/js/probe-plan.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(read('app/js/illustrations.js').replace(/if \(typeof \$ === 'function'[\s\S]*?\n\}\n/, ''), ctx);
const svg = (tab, o) => ctx.probeIllustrationSvg(tab, o);
const stepsOf = (s) => /data-steps="([^"]*)"/.exec(s)[1];
const C = { maxDist: 25, seek: 150, slow: 25, pulloff: 2, safeZ: 5 };
const planSteps = (tab, o) => {
  const v = PP.probeValidate(tab, C, o);
  assert.ok(v.ok, JSON.stringify(v.errors));
  return PP.probePlan(tab, v.common, v.tab).dirs.map((d, i) => (i + 1) + ':' + d.axis + (d.sign > 0 ? '+' : '-')).join(',');
};

const VARIANTS = [
  ['z', { plate: '10' }],
  ...PP.PROBE_CORNERS.map((corner) => ['xyz', { plateZ: '9,8', wallX: '5', wallY: '5', toolDia: '6', corner, moveOut: '10', dropXY: '6' }]),
  ...['-', '+'].flatMap((side) => [0, 3].flatMap((plate) => [['x', { side, toolDia: '6', plate: String(plate), depth: '5' }], ['y', { side, toolDia: '6', plate: String(plate), depth: '5' }]])),
  ...['hole', 'boss'].flatMap((mode) => [1, 2].map((passes) => ['center', { mode, estDia: '25', toolDia: '6', depth: '5', passes }])),
];

for (const [tab, o] of VARIANTS) {
  test('numbers = the confirmation: ' + tab + ' ' + JSON.stringify(o), () => {
    assert.equal(stepsOf(svg(tab, o)), planSteps(tab, o));
  });
}

// Usulan UI 3 (Dec 2026): ONE view per tab - the one that shows the job best
test('one view per tab: Z and X / Y edge from the side, XYZ corner and Centre from above; no second view', () => {
  const lab = { top: 'tampak atas', side: 'tampak samping', plate: 'tebal plat', drop: 'turun' };
  const views = (x) => [(x.match(/>tampak atas</g) || []).length, (x.match(/>tampak samping</g) || []).length];
  for (const [tab, o, want] of [['z', { plate: '9,8' }, [0, 1]], ['x', { side: '-', plate: '3', depth: '5' }, [0, 1]], ['y', { side: '+', plate: '0', depth: '5' }, [0, 1]],
    ['xyz', { corner: 'RF', plateZ: '9,8', dropXY: '6' }, [1, 0]], ['center', { mode: 'hole', estDia: '25' }, [1, 0]]]) {
    const x = svg(tab, Object.assign({ labels: lab }, o));
    assert.match(x, /viewBox="0 0 300 140"/, tab);
    assert.deepEqual(views(x), want, tab);
  }
  // Z: the plate thickness as typed, the bit coming down (step 1)
  assert.match(svg('z', { plate: '9,8' }), />9,8 mm</);
  // X / Y edge: how deep, the plate on the face, the touch direction - never mirrored text
  const xm = svg('x', { side: '-', plate: '3', depth: '5' });
  assert.match(xm, />5 mm</);
  assert.match(xm, />3 mm</);
  assert.match(xm, />X\+</);
  assert.match(svg('x', { side: '+', plate: '3', depth: '5' }), />X−</);
  assert.match(svg('y', { side: '+', depth: '5' }), />Y−</);
  for (const t of ['x', 'y']) {
    const p = svg(t, { side: '+', plate: '3', depth: '5' });
    const mirrored = p.slice(p.indexOf('scale(-1,1)'), p.indexOf('</g>', p.indexOf('scale(-1,1)')));
    assert.doesNotMatch(mirrored, /<text|ps-badge/, t + ': no text or number inside the mirrored group');
  }
  // XYZ corner from above: small labels - plate thickness and how deep it goes down
  const c = svg('xyz', { corner: 'RF', plateZ: '9,8', wallX: '5,1', dropXY: '6', labels: lab });
  assert.match(c, />tebal plat<\/text><text[^>]*>9,8 mm</);
  assert.match(c, />turun<\/text><text[^>]*>6 mm</);
  // Centre: the diameter (and how deep for a boss)
  assert.match(svg('center', { mode: 'hole', estDia: '25' }), />Ø<\/text><text[^>]*>25 mm</);
  assert.match(svg('center', { mode: 'boss', estDia: '25', depth: '4', labels: lab }), />turun<\/text><text[^>]*>4 mm</);
  // empty values: a symbol, never "undefined"
  for (const t of ['z', 'xyz', 'x', 'y', 'center']) assert.doesNotMatch(svg(t, {}), /undefined|NaN/, t);
  const css = read('app/css/layout.css');
  assert.match(css, /\.probe-figure \.probe-svg \{\s*display: block;\s*width: 100%;\s*height: auto;/);
});

test('every choice changes the drawing; each corner its own; hole and boss differ; 2 passes noted', () => {
  assert.equal(new Set(PP.PROBE_CORNERS.map((c) => svg('xyz', { corner: c }))).size, 4);
  for (const t of ['x', 'y']) assert.notEqual(svg(t, { side: '-' }), svg(t, { side: '+' }));
  assert.notEqual(svg('center', { mode: 'hole' }), svg('center', { mode: 'boss' }));
  assert.match(svg('center', { mode: 'hole', passes: 2 }), /×2: 5–8 = 1–4/);
});

test('colours: stock, plate, bit and the moves distinct, in light and dark (A5 contrast)', () => {
  const css = read('app/css/layout.css');
  for (const cls of ['ps-stock', 'ps-plate', 'ps-bit', 'ps-probe', 'ps-move', 'ps-dimtext']) {
    assert.match(css, new RegExp('\\.probe-svg \\.' + cls + '\\b'), cls);
    assert.match(css, new RegExp('\\.theme_dark \\.probe-svg \\.' + cls + '\\b'), 'dark ' + cls);
  }
  assert.match(css, /\.probe-svg \.ps-plate \{\s*fill: #e0a800;/);
  assert.match(css, /\.probe-svg \.ps-bit \{\s*fill: #1565c0;/);
  assert.match(css, /\.theme_dark \.probe-svg \.ps-tool,\s*\.theme_dark \.probe-svg \.ps-bit \{\s*fill: #64b5f6;/);
  for (const l of ['id', 'en']) {
    const p = JSON.parse(read('app/i18n/ui.' + l + '.json')).probeP;
    for (const k of ['viewTop', 'viewSide', 'viewStart']) assert.ok(p[k], l + ' ' + k);
  }
});

// Usulan UI 3: the room the second drawing used went to the jog pad
test('jog pad: buttons 76 px (>= 25 % over 60), the step sizes + JOG KONTINU in a column beside it, the right column narrower', () => {
  const css = read('app/css/layout.css');
  const px = (re) => parseInt(re.exec(css)[1], 10);
  assert.ok(px(/#c5colA \.jogtable \.button\.square\.xlarge\.jogbtn \{\s*width: (\d+)px;/) >= 75);
  assert.ok(px(/#c5colA \.jogtable \.button\.square\.xlarge\.jogbtn \{\s*width: \d+px;\s*height: (\d+)px;/) >= 75);
  assert.match(css, /#c5colA \.jogpad-row \{\s*display: flex;/);
  assert.match(css, /#c5colA \.jog-steps \{\s*display: flex;\s*flex-direction: column;/);
  assert.ok(px(/#c5colB \{\s*width: (\d+)px;/) < 440);
  const html = read('app/index.html');
  const row = html.slice(html.indexOf('<div class="jogpad-row">'), html.indexOf('<div id="pinIndicators"'));
  assert.ok(row.indexOf('<table class="jogtable">') < row.indexOf('<div class="jog-steps" id="jogSteps">'));
  const steps = row.slice(row.indexOf('id="jogSteps"'));
  let at = -1;
  for (const id of ['distAAxis', 'dist01', 'dist1"', 'dist10', 'dist100', 'distCONT']) {
    const i = steps.indexOf('id="' + id.replace('"', '') + (id.endsWith('"') ? '"' : ''));
    assert.ok(i > at, id + ' in order');
    at = i;
  }
  const table = row.slice(0, row.indexOf('</table>'));
  assert.doesNotMatch(table, /distbtn/, 'no step row left under the pad');
  assert.doesNotMatch(html, /id="stopJog"[^>]*width: 55px/);
});
