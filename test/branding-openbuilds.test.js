// D1 (2.1.0): no OpenBuilds name or logo in what the user sees or what the
// installer registers; no OpenBuilds store / affiliate / CAM links. The GPL
// attribution stays (LICENSE, build/licence.txt, README, the About card) and
// so do internal identifiers nobody sees (the fg/bg/bd-openbuilds colour
// classes, the "openbuilds" socket event that opens urbancreator.id) and
// comments describing the fork's history.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SRC } = require('./helpers/index-src');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');

// the visible text of an HTML file: tags, comments, class/id names and
// onclick code stripped
function visibleText(html) {
  return html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]*>/g, ' ');
}

test('installer: no "OpenBuilds CAM Project" (.obc) file association, nothing OpenBuilds in package.json', () => {
  const pkg = read('package.json');
  assert.ok(!/openbuilds/i.test(pkg), 'package.json');
  const assoc = JSON.parse(pkg).build.fileAssociations.map((a) => a.ext);
  assert.deepEqual(assoc, ['gcode', 'gc', 'tap', 'nc', 'cnc']);
});

test('main window and mobile jog page: no visible "OpenBuilds" text (but the About card\'s GPL attribution)', () => {
  for (const f of ['app/index.html', 'app/jog/index.html']) {
    let html = read(f);
    const about = html.indexOf('id="aboutCard"');
    if (about !== -1) {
      const card = html.slice(about, html.indexOf('id="changelog"', about));
      assert.match(card, /Berbasis OpenBuilds CONTROL \(GPL-3\.0\)/);
      html = html.replace(card, '');
    }
    const hits = visibleText(html).split('\n').filter((l) => /openbuilds/i.test(l));
    assert.deepEqual(hits, [], f);
  }
});

test('no OpenBuilds CAM / store / affiliate links; Lightburn and Vectric go to the vendors', () => {
  for (const gone of ['cam.openbuilds.com', 'openbuildspartstore', 'ref=openbuilds', 'ref=OpenBuilds', 'socket.on("opencam"',
    'socket.on("carveco"', 'socket.on("fabber"', "app.get('/workspace'", "endsWith('.obc')"]) {
    assert.ok(!SRC.includes(gone), gone);
  }
  assert.match(SRC, /socket\.on\("lightburn"[\s\S]{0,120}shell\.openExternal\('https:\/\/lightburnsoftware\.com\/'\)/);
  assert.match(SRC, /socket\.on\("vectric"[\s\S]{0,120}shell\.openExternal\('https:\/\/www\.vectric\.com\/'\)/);
  assert.ok(!/emit\('opencam'/.test(read('app/index.html')));
});

test('renderer code: no OpenBuilds URL or product name shown; probe and screw names neutral', () => {
  assert.ok(!/openbuilds\.com/.test(read('app/js/main.js')), 'devtools console logo / update URLs');
  assert.ok(!/repos\/OpenBuilds/.test(read('app/js/main.js') + read('app/js/updates.js')));
  // bench 2.1.0 C3: the OpenBuilds probe wizard (probev2.js, its "XYZ Probe Plus" /
  // "Z Touch Plate" presets) is gone - the Probe panel has no product names
  assert.ok(!fs.existsSync(path.join(ROOT, 'app/wizards/probe')));
  assert.ok(!/OpenBuilds (XYZ|Z) /.test(read('app/index.html') + read('app/js/probe-panel.js') + read('app/js/probe-plan.js')));
  // bench 2.1.0 B11: the old steps/mm wizard (calibrate.js, its T8 preset) is gone - test/calc-steps-button.test.js
});

test('OpenBuilds logo files and dead OpenBuilds assets are gone', () => {
  for (const f of ['app/img/openbuilds-logo.svg', 'app/img/openbuilds-white-logo.svg', 'app/img/openbuilds.png', 'app/img/openbuilds.svg',
    'app/img/OpenBuildsCONTROL.svg', 'app/img/splash.png', 'app/img/splash.svg', 'app/splashicon.png', 'app/img/BlackBox_X32_SPIN_BLUE.mp4',
    'app/img/blackbox-x32_spin.gif', 'app/img/interface', 'app/affiliates/carveco', 'app/affiliates/fabber', 'app/wizards/mailinglist_unused',
    'app/jog/manifest.json_old', 'app/jog/assets', 'app/jog/images', 'build/favicon.ico', 'build/32x32.png', 'build/installerSidebarBackup.bmp']) {
    assert.ok(!fs.existsSync(path.join(ROOT, f)), f);
  }
});

// Item 7 review: the probe and calibration renders showed the OpenBuilds logo
// and OpenBuilds machines - replaced by brand-free line drawings, reached
// through ONE table (app/js/illustrations.js) so a product photo can replace
// any of them later by changing a path.
test('wizard illustrations: brand-free SVGs through one table; the OpenBuilds renders are gone', () => {
  const vm = require('node:vm');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('app/js/illustrations.js'), ctx);
  const keys = ['calibrate-x1', 'calibrate-x2', 'calibrate-x3', 'calibrate-y1', 'calibrate-y2', 'calibrate-y3', 'calibrate-z1', 'calibrate-z2', 'calibrate-z3'];
  assert.deepEqual(Object.keys(ctx.ILLUSTRATIONS).sort(), [...keys].sort());
  for (const k of keys) {
    const f = path.join(ROOT, 'app', ctx.illustration(k));
    assert.ok(fs.existsSync(f), k + ' -> ' + ctx.illustration(k));
    const svg = fs.readFileSync(f, 'utf8');
    assert.ok(!/openbuilds/i.test(svg), k + ' has no OpenBuilds text');
  }
  assert.equal(ctx.illustration('nope'), '');
  // every place that shows one goes through the table
  const html = read('app/index.html');
  // bench 2.1.0: the Probe panel's drawings are inline SVG, drawn in illustrations.js (no image file, no brand)
  assert.ok(!/data-illustration="probe-/.test(html));
  for (const tab of ['z', 'xyz', 'x', 'y', 'center']) {
    const svg = ctx.probeIllustrationSvg(tab, { corner: 'RB', side: '+', mode: 'boss', plate: 2 });
    assert.match(svg, /^<svg class="probe-svg" viewBox="0 0 300 140"/); // usulan UI 3: one view
    assert.ok(!/openbuilds|<image|href="http/i.test(svg), tab);
  }
  // C9: one calibration wizard for X/Y/Z (calibrate-axis.js)
  const w = read('app/wizards/calibration/calibrate-axis.js');
  for (const s of [1, 2, 3]) assert.match(w, new RegExp("illustration\\('calibrate-' \\+ a \\+ '" + s + "'\\)"));
  const scripts = [...html.matchAll(/src="((?:js|wizards)\/[^"]+\.js)"/g)].map((m) => m[1]);
  assert.ok(scripts.indexOf('js/illustrations.js') < scripts.indexOf('wizards/calibration/calibrate-axis.js'), 'table loaded before the wizards');
  for (const f of ['xyz', 'auto', 'x', 'y', 'z', 'endmill', 'xyztouch']) assert.ok(!fs.existsSync(path.join(ROOT, 'app/img/xyzprobe', f + '.png')), f + '.png');
  for (const a of ['x', 'y', 'z']) assert.ok(!fs.existsSync(path.join(ROOT, 'app/img/calibrate', a)), 'img/calibrate/' + a);
});

// The jog page icons, app/favicon.ico, build/icons/* and the jog widget
// screenshot (it read "OpenBuilds CONTROL v1.0.251") were regenerated from
// the Urban Creator logo / the current jog page. The SHA-1s of the OpenBuilds
// versions (as they were at c14cedd) must not come back.
test('regenerated images are not the OpenBuilds originals', () => {
  const crypto = require('node:crypto');
  const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
  const OPENBUILDS = {
    'app/jog/android-chrome-192x192.png': '64c63001d7222b83e28f1a4a1bfd8de7f3dea640',
    'app/jog/android-chrome-512x512.png': 'ac1b2b57fe8b2efa7b32689fc4c46907d555a132',
    'app/jog/apple-touch-icon.png': 'c0a7dbeedd200c9ae761882332fb7054234d903d',
    'app/jog/favicon-16x16.png': 'f7f76712ac8eecb37d1249553f86ae6c9f48e5c0',
    'app/jog/favicon-32x32.png': '1540e8a0c482dde4074736b75cd0bff19c4d20bd',
    'app/jog/favicon.ico': '9816a166857a12ce3df1e27d007a10e295feae1a',
    'app/jog/mstile-150x150.png': '59b48a6582be9217108d71f638bfd458342a5d5e',
    'app/img/widget.png': '833e0cd22b418bd16731065aa1a4e2bb3920693e',
    'app/favicon.ico': 'ad869ef3e85c26318ad8a6617a33dcb420c078a4',
    'build/icons/256x256.png': '189425440de82e209f506fbfc2e8ebea0362ce84',
  };
  for (const [f, old] of Object.entries(OPENBUILDS)) {
    assert.notEqual(sha(f), old, f + ' is still the OpenBuilds original');
  }
});
