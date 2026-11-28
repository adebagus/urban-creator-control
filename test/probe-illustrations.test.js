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

test('two views in one drawing as wide as the panel: captions, a divider, the side view with the typed thicknesses', () => {
  const s = svg('xyz', { corner: 'RF', plateZ: '9,8', wallX: '5,1', dropXY: '6', labels: { top: 'tampak atas', side: 'tampak samping' } });
  assert.match(s, /viewBox="0 0 340 140"/);
  assert.match(s, />tampak atas</);
  assert.match(s, />tampak samping</);
  assert.match(s, /class="ps-divider"/);
  assert.match(s, />9,8 mm</, 'the plate thickness as typed');
  assert.match(s, />5,1 mm</, 'the wall');
  assert.match(s, />6 mm</, 'how deep it goes down');
  // empty values: a symbol, never "undefined"
  assert.doesNotMatch(svg('xyz', { corner: 'LF' }), /undefined|NaN/);
  assert.match(svg('x', { side: '-', plate: '3', depth: '5' }), />5 mm</);
  assert.match(svg('center', { mode: 'hole', estDia: '25' }), /Ø 25 mm/);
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
