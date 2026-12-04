// Usulan UI 4 (Dec 2026): the 3D View like gSender - left drag rotates,
// right / middle drag pans, the wheel zooms towards the cursor, one finger
// rotates and two fingers pan / pinch; Atas / Depan / Kanan / Iso and Reset
// Tampilan (fit the file, keeping the angle); the last angle comes back after
// a restart. The scene itself (grid, axes, bit, laser colours, probe path) is
// not touched - only the camera.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const VC = require('../app/js/view-camera.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b);

test('presets: Atas looks straight down (X right, Y up), Depan from the front, Kanan from +X, Iso front-right above', () => {
  const o = (p) => VC.viewOffset(p.az, p.el, 100);
  const top = o(VC.VIEW_PRESETS.top);
  assert.ok(top.z > 99.99 && Math.abs(top.x) < 0.01 && top.y < 0 && top.y > -0.2, JSON.stringify(top));
  const front = o(VC.VIEW_PRESETS.front);
  assert.ok(front.y < -99 && Math.abs(front.x) < 1e-9 && front.z > 0 && front.z < 12, 'from Y-, a little above (the grid stays visible)');
  const right = o(VC.VIEW_PRESETS.right);
  assert.ok(right.x > 99 && Math.abs(right.y) < 1e-9 && right.z > 0 && right.z < 12);
  const iso = o(VC.VIEW_PRESETS.iso);
  near(iso.x, -iso.y, 1e-9);
  near(iso.x, iso.z, 1e-3); // 35.264 deg: equal on all three axes
  assert.ok(iso.x > 0 && iso.y < 0 && iso.z > 0);
});

test('the camera never flips over the pole; the distance stays in range', () => {
  assert.equal(VC.viewClampEl(120), 89.9);
  assert.equal(VC.viewClampEl(-120), -89.9);
  assert.equal(VC.viewClampEl(30), 30);
  const far = VC.viewZoomToPoint({ x: 0, y: 0, z: 0 }, 7000, { x: 0, y: 0, z: 0 }, 10);
  assert.equal(far.dist, 8000);
  const close = VC.viewZoomToPoint({ x: 0, y: 0, z: 0 }, 2, { x: 0, y: 0, z: 0 }, 0.01);
  assert.equal(close.dist, 1);
});

test('wheel: towards the point under the cursor - that point stays put, the view direction does not change', () => {
  // camera at target + offset; the cursor's point P on the target plane
  const target = { x: 10, y: 20, z: 0 }, dist = 200, az = -60, el = 40;
  const off = VC.viewOffset(az, el, dist);
  const cam = { x: target.x + off.x, y: target.y + off.y, z: target.z + off.z };
  const P = { x: 40, y: 35, z: 0 };
  const z = VC.viewZoomToPoint(target, dist, P, 0.5);
  near(z.dist, 100);
  const off2 = VC.viewOffset(az, el, z.dist);
  const cam2 = { x: z.target.x + off2.x, y: z.target.y + off2.y, z: z.target.z + off2.z };
  // P, cam and cam2 on one line (P stays under the cursor): cam2 - P = (cam - P) * 0.5
  for (const k of ['x', 'y', 'z']) near(cam2[k] - P[k], (cam[k] - P[k]) * 0.5, 1e-9);
  // a wheel notch: in < 1, out > 1, symmetric
  assert.ok(VC.viewWheelFactor(-100) < 1 && VC.viewWheelFactor(100) > 1);
  near(VC.viewWheelFactor(-100) * VC.viewWheelFactor(100), 1, 1e-12);
  near(VC.viewWheelFactor(3, 1), VC.viewWheelFactor(99), 1e-12, 'line mode = 33 px a line');
});

test('pan: a drag moves the view by the same amount as the mouse at the target depth; fit shows the whole file', () => {
  near(VC.viewWorldPerPixel(100, 90, 200), 1, 1e-9); // 2 * 100 * tan(45) / 200
  const d = VC.viewFitDistance(50, 45, 1.6);
  assert.ok(d * Math.sin((45 / 2) * Math.PI / 180) >= 50, 'the sphere fits vertically');
  const narrow = VC.viewFitDistance(50, 45, 0.5);
  assert.ok(narrow > d, 'a narrow view needs more distance (horizontal fov)');
});

function camCtx(store) {
  const ctx = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    $: () => ({ removeClass() { return this; }, addClass() { return this; } }),
    resetView: () => { ctx.fitted = (ctx.fitted || 0) + 1; },
  };
  vm.createContext(ctx);
  vm.runInContext(read('app/js/view-camera.js'), ctx);
  return ctx;
}

test('the angle is remembered (preset or a rotation) and comes back at the next start', () => {
  const store = {};
  const c = camCtx(store);
  assert.deepEqual(JSON.parse(JSON.stringify(c.viewLoadAngle())), { az: -90, el: 89.9 }, 'nothing saved: Atas');
  vm.runInContext('viewCam = { az: 0, el: 0, apply() {} };', c);
  c.viewSetPreset('iso');
  assert.deepEqual(JSON.parse(store.view3dAngle), { az: -45, el: 35.26 });
  assert.equal(c.fitted, 1, 'a preset fits the file too');
  c.viewRotate(10, -5);
  vm.runInContext('viewSaveAngle(viewCam.az, viewCam.el)', c); // what mouseup does
  const again = camCtx(store).viewLoadAngle();
  assert.equal(again.az, -49);
  assert.equal(again.el, 33.26);
  store.view3dAngle = '{"az":"x"}';
  assert.equal(camCtx(store).viewLoadAngle().el, 89.9, 'a bad value: Atas');
});

test('wiring: viewer.js uses it (no OrbitControls), fits at the current angle, no reset on a resize; the buttons; the handlers', () => {
  const v = read('app/js/viewer.js');
  assert.match(v, /controls = viewCamCreate\(camera\);\s*if \(!disable3Dcontrols\) viewCamAttach\(renderer\.domElement\);/);
  assert.doesNotMatch(v, /new THREE\.OrbitControls/);
  assert.match(v, /function viewExtents\(objecttosee\) \{[\s\S]*?viewFitBox\(box3\);\s*\}/);
  assert.doesNotMatch(v.slice(v.indexOf('function fixRenderSize')), /controls\.reset\(\)/);
  const html = read('app/index.html');
  assert.ok(html.indexOf('src="js/view-camera.js"') < html.indexOf('src="js/viewer.js"'));
  for (const p of ['top', 'front', 'right', 'iso']) assert.match(html, new RegExp('class="view-preset" data-view="' + p + '" onclick="viewSetPreset\\(\'' + p + '\'\\)"'));
  assert.match(html, /id="resetViewBtn"[^>]*onclick="resetView\(object\)"/);
  const src = read('app/js/view-camera.js');
  assert.match(src, /drag = \{ mode: e\.button === 0 \? 'rotate' : 'pan'/, 'left rotates; right and middle pan');
  assert.match(src, /addEventListener\('wheel', function\(e\) \{\s*e\.preventDefault\(\);\s*viewZoomAt\(el, e\.clientX, e\.clientY/);
  assert.match(src, /if \(n === 1\) viewRotate\(/);
  assert.match(src, /viewPan\(c\.x - touch\.x, c\.y - touch\.y, el\.clientHeight\);\s*if \(touch\.span > 0 && c\.span > 0\) viewZoomAt\(/);
  assert.match(src, /camera\.up\.set\(0, 0, 1\);/, 'Z up');
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ''), /scene\.(add|remove)|\.material|drawWorkspace|laser/i, 'only the camera');
  for (const l of ['id', 'en']) {
    const j = JSON.parse(read('app/i18n/ui.' + l + '.json')).view;
    for (const k of ['top', 'front', 'right', 'iso', 'topTip', 'frontTip', 'rightTip', 'isoTip', 'resetTip']) assert.ok(j[k], l + ' ' + k);
  }
  const css = read('app/css/refresh.css');
  assert.match(css, /\.view-preset\.active \{\s*color: #ffffff;\s*background-color: #c2410c;/);
});
