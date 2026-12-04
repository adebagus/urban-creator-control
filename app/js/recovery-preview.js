// Pemulihan 2g (Dec 2026): the recovery preview in the 3D View - DISPLAY ONLY.
// While the Start from Line dialog is open for a stopped job (and while that
// restart runs): the path before the start line K grey, K up to the stopped
// line N yellow (what is cut again), the start point marked; after N the file
// keeps its normal colours. Drawn on top (no depth test) of the file's own
// lines, as a child of the G-code object (same scale for inch files).
// The worker gives every point its file line (verylitegcodeviewer.js ptLine).

var RECOVERY_PREVIEW_GREY = 0x9aa0a6;
var RECOVERY_PREVIEW_YELLOW = 0xf5b800;
var RECOVERY_PREVIEW_MARK = 0xc2410c;
var recoveryPreviewKey = '';

// -> { grey: Float32Array, yellow: Float32Array, start: {x,y,z} | null } (pure: the tests run it)
function recoveryPreviewSegments(data, k, n) {
  var empty = { grey: new Float32Array(0), yellow: new Float32Array(0), start: null };
  if (!data || !data.line || !data.pos || !(data.n > 1) || !(k >= 1)) return empty;
  if (!(n >= k)) n = k;
  var grey = [], yellow = [], start = null;
  for (var i = 1; i < data.n; i++) {
    var line = data.line[i];
    if (start === null && line >= k) {
      // where line K begins: the end of the move before it
      start = { x: data.pos[(i - 1) * 3], y: data.pos[(i - 1) * 3 + 1], z: data.pos[(i - 1) * 3 + 2] };
    }
    if (data.fake && data.fake[i]) continue;
    var dest = line < k ? grey : line <= n ? yellow : null;
    if (!dest) continue;
    for (var j = 0; j < 3; j++) dest.push(data.pos[(i - 1) * 3 + j]);
    for (j = 0; j < 3; j++) dest.push(data.pos[i * 3 + j]);
  }
  return { grey: Float32Array.from(grey), yellow: Float32Array.from(yellow), start: start };
}

function recoveryPreviewClear() {
  recoveryPreviewKey = '';
  var obj = typeof laserPreview !== 'undefined' && laserPreview ? laserPreview.obj : null;
  var old = obj && obj.getObjectByName ? obj.getObjectByName('recoverypreview') : null;
  if (old) obj.remove(old);
}

// k = the start line, n = the stopped line (the file the 3D View shows)
function recoveryPreviewShow(k, n) {
  if (typeof THREE === 'undefined' || typeof laserPreview === 'undefined' || !laserPreview || !laserPreview.obj) return;
  var key = k + ':' + n;
  if (key === recoveryPreviewKey) return;
  recoveryPreviewClear();
  var seg = recoveryPreviewSegments(laserPreview.data, k, n);
  if (!seg.start && !seg.grey.length && !seg.yellow.length) return;
  recoveryPreviewKey = key;
  var group = new THREE.Group();
  group.name = 'recoverypreview';
  var lines = function(arr, color) {
    if (!arr.length) return;
    var geo = new THREE.BufferGeometry();
    geo.addAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    var mat = new THREE.LineBasicMaterial({ color: color, depthTest: false, transparent: true, opacity: 0.95 });
    var l = new THREE.LineSegments(geo, mat);
    l.renderOrder = 10;
    group.add(l);
  };
  lines(seg.grey, RECOVERY_PREVIEW_GREY);
  lines(seg.yellow, RECOVERY_PREVIEW_YELLOW);
  if (seg.start) {
    var mark = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: RECOVERY_PREVIEW_MARK, depthTest: false }));
    mark.position.set(seg.start.x, seg.start.y, seg.start.z);
    mark.renderOrder = 11;
    group.add(mark);
  }
  laserPreview.obj.add(group);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { recoveryPreviewSegments: recoveryPreviewSegments };
}
