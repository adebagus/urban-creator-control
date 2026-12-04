// Usulan UI 4 (Dec 2026): the 3D View's camera, the way gSender does it.
//  - mouse: drag LEFT = rotate, drag RIGHT or MIDDLE = pan, wheel = zoom
//    towards the point under the cursor;
//  - touch: one finger rotates, two fingers pan and pinch-zoom;
//  - Atas / Depan / Kanan / Iso, and Reset Tampilan = fit the file, keeping
//    the angle; the last angle is remembered (localStorage "view3dAngle").
// Z is up (a machine's Z). The camera sits on a sphere around the target:
// azimuth (degrees, from +X towards +Y) and elevation (degrees above the XY
// plane), at a distance. The old OrbitControls (lib/threejs) is not used any
// more; "controls" keeps its shape (target, object, reset, update) for the
// code that reads it (viewer.js viewExtents...).
// Nothing here touches the scene: grid, axes, the bit, the laser preview and
// the probe path draw as before - only where the camera looks changes.

var VIEW_PRESETS = {
  top: { az: -90, el: 89.9 }, // X right, Y up the screen
  front: { az: -90, el: 6 }, // from the front (Y-), a little above: the grid stays visible
  right: { az: 0, el: 6 }, // from the right (X+)
  iso: { az: -45, el: 35.264 } // front-right, above
};
var VIEW_EL_MAX = 89.9;
var VIEW_DIST_MIN = 1;
var VIEW_DIST_MAX = 8000;
var VIEW_ROTATE_DEG_PER_PX = 0.4;
var VIEW_WHEEL_BASE = 1.0015; // factor per wheel delta unit (100 = one notch ~ 16 %)

// ---- the maths (no THREE, no DOM: the tests run these) ----

function viewClampEl(el) {
  return Math.max(-VIEW_EL_MAX, Math.min(VIEW_EL_MAX, el));
}

// the camera's offset from the target
function viewOffset(az, el, dist) {
  var a = az * Math.PI / 180, e = el * Math.PI / 180;
  return { x: dist * Math.cos(e) * Math.cos(a), y: dist * Math.cos(e) * Math.sin(a), z: dist * Math.sin(e) };
}

// zoom by `factor` (< 1 closer) towards point p: both the camera and the
// target slide along their lines from p - the view direction never changes
function viewZoomToPoint(target, dist, p, factor) {
  var nd = Math.max(VIEW_DIST_MIN, Math.min(VIEW_DIST_MAX, dist * factor));
  var f = nd / dist;
  return {
    target: { x: p.x + (target.x - p.x) * f, y: p.y + (target.y - p.y) * f, z: p.z + (target.z - p.z) * f },
    dist: nd
  };
}

// the wheel: deltaY > 0 (towards the user) zooms out
function viewWheelFactor(deltaY, deltaMode) {
  var d = deltaMode === 1 ? deltaY * 33 : deltaY; // lines -> pixels
  return Math.pow(VIEW_WHEEL_BASE, Math.max(-500, Math.min(500, d)));
}

// how far (world units) one screen pixel is at the target's depth
function viewWorldPerPixel(dist, fovDeg, heightPx) {
  return 2 * dist * Math.tan(fovDeg * Math.PI / 360) / Math.max(1, heightPx);
}

// the distance that shows a sphere of `radius` whole (vertical fov, aspect w/h)
function viewFitDistance(radius, fovDeg, aspect) {
  var v = fovDeg * Math.PI / 180;
  var h = 2 * Math.atan(Math.tan(v / 2) * (aspect > 0 ? aspect : 1));
  var f = Math.min(v, h);
  return Math.max(VIEW_DIST_MIN, Math.min(VIEW_DIST_MAX, radius * 1.08 / Math.sin(f / 2)));
}

function viewLoadAngle() {
  try {
    var o = JSON.parse(localStorage.getItem('view3dAngle'));
    if (o && isFinite(o.az) && isFinite(o.el)) return { az: Number(o.az), el: viewClampEl(Number(o.el)) };
  } catch (e) {}
  return { az: VIEW_PRESETS.top.az, el: VIEW_PRESETS.top.el };
}

function viewSaveAngle(az, el) {
  try {
    localStorage.setItem('view3dAngle', JSON.stringify({ az: Math.round(az * 100) / 100, el: Math.round(el * 100) / 100 }));
  } catch (e) {}
}

// ---- the camera rig ----

var viewCam = null;

function viewCamCreate(camera) {
  var angle = viewLoadAngle();
  camera.up.set(0, 0, 1);
  camera.fov = 45;
  var rig = {
    camera: camera,
    target: new THREE.Vector3(0, 0, 0),
    az: angle.az,
    el: angle.el,
    dist: 300,
    apply: function() {
      var o = viewOffset(rig.az, rig.el, rig.dist);
      camera.position.set(rig.target.x + o.x, rig.target.y + o.y, rig.target.z + o.z);
      camera.lookAt(rig.target);
      camera.updateProjectionMatrix();
    }
  };
  viewCam = rig;
  rig.apply();
  // the OrbitControls shape the rest of the code reads
  return {
    target: rig.target,
    object: camera,
    enabled: true,
    reset: function() {},
    update: function() { rig.apply(); }
  };
}

// fit a THREE.Box3 (the file / the workspace), keeping the angle
function viewFitBox(box3) {
  if (!viewCam || !box3 || box3.isEmpty()) return;
  var c = new THREE.Vector3();
  box3.getCenter(c);
  var size = new THREE.Vector3();
  box3.getSize(size);
  var radius = Math.max(1, size.length() / 2);
  viewCam.target.copy(c);
  viewCam.dist = viewFitDistance(radius, viewCam.camera.fov, viewCam.camera.aspect);
  viewCam.apply();
}

// Atas / Depan / Kanan / Iso: the angle, remembered, and the file fitted
function viewSetPreset(name) {
  var p = VIEW_PRESETS[name];
  if (!p || !viewCam) return;
  viewCam.az = p.az;
  viewCam.el = p.el;
  viewSaveAngle(p.az, p.el);
  $('.view-preset').removeClass('active');
  $('.view-preset[data-view="' + name + '"]').addClass('active');
  if (typeof resetView === 'function') resetView(typeof object !== 'undefined' ? object : undefined);
  else viewCam.apply();
}

function viewRotate(dxPx, dyPx) {
  viewCam.az -= dxPx * VIEW_ROTATE_DEG_PER_PX;
  viewCam.el = viewClampEl(viewCam.el + dyPx * VIEW_ROTATE_DEG_PER_PX);
  $('.view-preset').removeClass('active');
  viewCam.apply();
}

function viewPan(dxPx, dyPx, heightPx) {
  var cam = viewCam.camera;
  cam.updateMatrixWorld();
  var right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  var up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  var w = viewWorldPerPixel(viewCam.dist, cam.fov, heightPx);
  viewCam.target.addScaledVector(right, -dxPx * w).addScaledVector(up, dyPx * w);
  viewCam.apply();
}

// zoom towards a screen point (client px) of the canvas
function viewZoomAt(el, clientX, clientY, factor) {
  var r = el.getBoundingClientRect();
  var ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  var ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, viewCam.camera);
  var normal = new THREE.Vector3().subVectors(viewCam.camera.position, viewCam.target).normalize();
  var plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, viewCam.target);
  var p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, p)) p.copy(viewCam.target);
  var z = viewZoomToPoint(viewCam.target, viewCam.dist, p, factor);
  viewCam.target.set(z.target.x, z.target.y, z.target.z);
  viewCam.dist = z.dist;
  viewCam.apply();
}

// the mouse and touch handlers on the canvas
function viewCamAttach(el) {
  var drag = null; // { mode: 'rotate' | 'pan', x, y }
  var touch = null; // { n, x, y, span }
  el.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  el.addEventListener('mousedown', function(e) {
    drag = { mode: e.button === 0 ? 'rotate' : 'pan', x: e.clientX, y: e.clientY };
    e.preventDefault();
  });
  window.addEventListener('mousemove', function(e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.mode === 'rotate') viewRotate(dx, dy);
    else viewPan(dx, dy, el.clientHeight);
  });
  window.addEventListener('mouseup', function() {
    if (drag && drag.mode === 'rotate') viewSaveAngle(viewCam.az, viewCam.el);
    drag = null;
  });
  el.addEventListener('wheel', function(e) {
    e.preventDefault();
    viewZoomAt(el, e.clientX, e.clientY, viewWheelFactor(e.deltaY, e.deltaMode));
  }, { passive: false });
  var centre = function(t) {
    if (t.length === 1) return { x: t[0].clientX, y: t[0].clientY, span: 0 };
    return { x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, span: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) };
  };
  el.addEventListener('touchstart', function(e) {
    var c = centre(e.touches);
    touch = { n: Math.min(2, e.touches.length), x: c.x, y: c.y, span: c.span };
    e.preventDefault();
  }, { passive: false });
  el.addEventListener('touchmove', function(e) {
    if (!touch) return;
    e.preventDefault();
    var n = Math.min(2, e.touches.length);
    var c = centre(e.touches);
    if (n !== touch.n) { // a finger came or went: start again from here
      touch = { n: n, x: c.x, y: c.y, span: c.span };
      return;
    }
    if (n === 1) viewRotate(c.x - touch.x, c.y - touch.y);
    else {
      viewPan(c.x - touch.x, c.y - touch.y, el.clientHeight);
      if (touch.span > 0 && c.span > 0) viewZoomAt(el, c.x, c.y, touch.span / c.span);
    }
    touch = { n: n, x: c.x, y: c.y, span: c.span };
  }, { passive: false });
  el.addEventListener('touchend', function(e) {
    if (touch && touch.n === 1) viewSaveAngle(viewCam.az, viewCam.el);
    touch = e.touches.length ? { n: Math.min(2, e.touches.length), x: centre(e.touches).x, y: centre(e.touches).y, span: centre(e.touches).span } : null;
  });
}

// the preset buttons show the remembered angle when it is one of them
function viewMarkPreset() {
  if (!viewCam) return;
  $('.view-preset').removeClass('active');
  for (var k in VIEW_PRESETS) {
    if (Math.abs(VIEW_PRESETS[k].az - viewCam.az) < 0.01 && Math.abs(VIEW_PRESETS[k].el - viewCam.el) < 0.01) $('.view-preset[data-view="' + k + '"]').addClass('active');
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { VIEW_PRESETS: VIEW_PRESETS, viewClampEl: viewClampEl, viewOffset: viewOffset, viewZoomToPoint: viewZoomToPoint, viewWheelFactor: viewWheelFactor, viewWorldPerPixel: viewWorldPerPixel, viewFitDistance: viewFitDistance };
}
