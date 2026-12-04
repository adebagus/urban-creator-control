// C13 (2.1.0): laser preview in the 3D View - DISPLAY ONLY.
//
// Nothing here sends anything or changes the G-code: the job still goes out
// exactly as loaded (editor text / the gcode variable, untouched). This only
// decides how the parsed points are drawn.
//
// A laser file is: M3/M4 with S varying along the moves (S words on G1/G2/G3
// lines, at least 2 different values - LightBurn, LaserGRBL...), or any file
// that burns while the controller is in laser mode ($32=1). A router file has
// its S on the M3 line only, so it is never taken for a laser one.
// Preview: each burning move (G1/G2/G3, laser on, S > 0) coloured from light
// to dark by S / the file's highest S; G0 and S0 moves are not drawn.
// The worker (lib/3dview/workers/verylitegcodeviewer.js) gives the power of
// every point; the "Preview laser" button switches between this and the
// normal view (remembered in localStorage "laserPreview").

var LASER_MIN_MOTION_S = 10; // moves with an S word before "S varies along the moves" counts

function laserDetect(info, params) {
  info = info || {};
  var burns = info.maxPower > 0;
  var varying = !!info.anyOn && info.motionS >= LASER_MIN_MOTION_S && info.distinctS >= 2;
  var mode32 = !!params && parseFloat(params['$32']) === 1;
  if (burns && varying) return { laser: true, reason: 'S' };
  if (burns && mode32) return { laser: true, reason: '$32' };
  return { laser: false, reason: '' };
}

// t in 0..1 -> [r, g, b] (0..1) between two 0xRRGGBB colours
function laserRamp(t, low, high) {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  var out = [];
  for (var sh = 16; sh >= 0; sh -= 8) {
    var a = (low >> sh) & 255;
    var b = (high >> sh) & 255;
    out.push((a + (b - a) * t) / 255);
  }
  return out;
}

// The burning moves as line segments: point i-1 -> point i whenever point i
// has power > 0 (and is a real move). Returns typed arrays for a
// THREE.LineSegments geometry.
function laserSegments(data, low, high) {
  var n = data.n;
  var maxP = data.laser && data.laser.maxPower > 0 ? data.laser.maxPower : 1;
  var count = 0;
  for (var i = 1; i < n; i++) {
    if (data.power[i] > 0 && !data.fake[i]) count++;
  }
  var pos = new Float32Array(count * 6);
  var col = new Float32Array(count * 6);
  // 64 colour steps are plenty and save a ramp per segment
  var steps = [];
  for (var s = 0; s <= 64; s++) steps.push(laserRamp(s / 64, low, high));
  var k = 0;
  for (var j = 1; j < n; j++) {
    var p = data.power[j];
    if (!(p > 0) || data.fake[j]) continue;
    var a = (j - 1) * 3;
    var b = j * 3;
    var o = k * 6;
    pos[o] = data.pos[a];
    pos[o + 1] = data.pos[a + 1];
    pos[o + 2] = data.pos[a + 2];
    pos[o + 3] = data.pos[b];
    pos[o + 4] = data.pos[b + 1];
    pos[o + 5] = data.pos[b + 2];
    var c = steps[Math.round(Math.min(p / maxP, 1) * 64)];
    col[o] = col[o + 3] = c[0];
    col[o + 1] = col[o + 4] = c[1];
    col[o + 2] = col[o + 5] = c[2];
    k++;
  }
  return { pos: pos, col: col, count: count, maxPower: maxP };
}

// ---------------------------------------------------------------- the window

var laserPreview = { obj: null, data: null, detect: null };

function laserPreviewWanted() {
  try {
    return localStorage.getItem('laserPreview') !== 'off';
  } catch (e) {
    return true;
  }
}

// after a file is parsed: obj = the normal gcode line object, data = the worker result
function laserPreviewSetup(obj, data) {
  laserPreview.obj = obj;
  laserPreview.data = data;
  if (typeof recoveryPreviewClear === 'function') recoveryPreviewClear(); // Pemulihan 2g: a new file, a new picture
  laserPreview.detect = laserDetect(data && data.laser, typeof grblParams !== 'undefined' ? grblParams : null);
  $('#laserPreviewBtn').toggle(laserPreview.detect.laser);
  laserPreviewApply();
  // bench 30 Nov: a laser file in Router mode (or the other way round) -> a suggestion, never a switch
  if (typeof machineModeSuggest === 'function') machineModeSuggest(data && data.laser, laserFileKey(data));
}

// one key per parsed file (the suggestion is offered once per file)
function laserFileKey(data) {
  return data ? [data.n, JSON.stringify(data.laser || {})].join('|') : '';
}

function laserPreviewApply() {
  var obj = laserPreview.obj;
  var on = !!(obj && laserPreview.detect && laserPreview.detect.laser && laserPreviewWanted());
  if (obj) {
    var old = obj.getObjectByName('laserpreview');
    if (old && !on) obj.remove(old);
    if (on && !old) {
      var seg = laserSegments(laserPreview.data, Theme.LASER_LOW, Theme.LASER_HIGH);
      var geo = new THREE.BufferGeometry();
      geo.addAttribute('position', new THREE.Float32BufferAttribute(seg.pos, 3));
      geo.addAttribute('color', new THREE.Float32BufferAttribute(seg.col, 3));
      var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: THREE.VertexColors }));
      lines.name = 'laserpreview';
      obj.add(lines); // a child: same scale (inch files), removed with the object
      $('#laserLegendMax').text(seg.maxPower);
    }
    // the normal lines (G0 green, G1 red...) hidden, not removed: the
    // simulation, extents and grid keep using the same object
    obj.material.visible = !on;
  }
  $('#laserPreviewBtn').toggleClass('laser-preview-on', on);
  $('#laserLegend').toggle(on);
}

function toggleLaserPreview() {
  try {
    localStorage.setItem('laserPreview', laserPreviewWanted() ? 'off' : 'on');
  } catch (e) {}
  laserPreviewApply();
}

// the theme changed: rebuild with its colours
function laserPreviewRecolor() {
  var obj = laserPreview.obj;
  if (!obj) return;
  var old = obj.getObjectByName('laserpreview');
  if (old) obj.remove(old);
  laserPreviewApply();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { laserFileKey: laserFileKey, laserDetect: laserDetect, laserRamp: laserRamp, laserSegments: laserSegments, LASER_MIN_MOTION_S: LASER_MIN_MOTION_S };
}
