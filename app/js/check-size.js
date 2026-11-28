// C10 (2.1.0): Check Size - walk the job's bounding box.
//
//  1. Z up to a safe height first, never lower than where Z already is:
//       "work"  Z5 in work coordinates (5 mm above the work zero) - default;
//       "g53"   the top of Z in machine coordinates (G53 Z-$27, like Goto Z0
//               machine) - only with homing on ($22=1), else "work".
//  2. the four corners and back to the first one;
//  3. back to the XY it started from, then Z back down to where it was.
// Every move is a $J= jog, at the jog speed (jog % slider x $110..$112, the
// same rate the jog buttons use - not a fixed F5000), and the lines go through
// the operator queue (runCommand), not runJob: the controller is jogging, not
// running a job, so Stop Jog (0x85) cancels the move and the sender drops the
// rest - the old runJob path made it a "job" (Stop = hold + reset) and it
// ended at the first corner instead of where it started.

var CHECK_SIZE_SAFE_Z_WORK = 5; // mm above the work zero

function checkSizeSafeZMode() {
  try {
    return localStorage.getItem('checkSizeSafeZ') === 'g53' ? 'g53' : 'work';
  } catch (e) {
    return 'work';
  }
}

function setCheckSizeSafeZMode(mode) {
  try {
    localStorage.setItem('checkSizeSafeZ', mode === 'g53' ? 'g53' : 'work');
  } catch (e) {}
  if (typeof showCheckSizeSafeZMode === 'function') showCheckSizeSafeZMode();
}

function checkSizeNum(v) {
  return (Math.round(parseFloat(v) * 1000) / 1000).toFixed(3);
}

// Z up to the safe height before an XY move, never down (shared with the DRO
// "-> X0 / -> Y0" buttons, C5): o: { z work, offsetZ, mode, homing, pullOff,
// feedZ } -> { lines: [] or [the raise], mode: the one used, raised }
function safeZRaise(o) {
  var feedZ = Math.max(1, Math.round(parseFloat(o.feedZ)));
  var z = parseFloat(o.z);
  var lines = [];
  var mode = o.mode === 'g53' && o.homing ? 'g53' : 'work';
  var raised = false;
  if (mode === 'g53') {
    var top = -Math.abs(parseFloat(o.pullOff) || 0);
    if (z + parseFloat(o.offsetZ || 0) < top - 0.001) {
      lines.push('$J=G53 G21 Z' + checkSizeNum(top) + ' F' + feedZ);
      raised = true;
    }
  } else if (z < CHECK_SIZE_SAFE_Z_WORK - 0.001) {
    lines.push('$J=G90 G21 Z' + checkSizeNum(CHECK_SIZE_SAFE_Z_WORK) + ' F' + feedZ);
    raised = true;
  }
  return { lines: lines, mode: mode, raised: raised };
}

// o: { minX, maxX, minY, maxY } bounding box (work mm); { x, y, z } work
// position now; offsetZ (machine Z = work Z + offsetZ); mode 'work' | 'g53';
// homing ($22=1); pullOff ($27); feedXY, feedZ (mm/min).
// -> { lines: [...], mode: the one used, raised: Z goes up and back }
function checkSizeMoves(o) {
  var feedXY = Math.max(1, Math.round(parseFloat(o.feedXY)));
  var feedZ = Math.max(1, Math.round(parseFloat(o.feedZ)));
  var z = parseFloat(o.z);
  var up = safeZRaise(o);
  var lines = up.lines.slice();
  var mode = up.mode;
  var raised = up.raised;
  var xy = function(x, y) {
    lines.push('$J=G90 G21 X' + checkSizeNum(x) + ' Y' + checkSizeNum(y) + ' F' + feedXY);
  };
  xy(o.minX, o.minY);
  xy(o.maxX, o.minY);
  xy(o.maxX, o.maxY);
  xy(o.minX, o.maxY);
  xy(o.minX, o.minY);
  xy(o.x, o.y); // back where it started
  if (raised) {
    lines.push('$J=G90 G21 Z' + checkSizeNum(z) + ' F' + feedZ);
  }
  return { lines: lines, mode: mode, raised: raised };
}

// The ribbon's Check Size (icon) and its menu entry.
function runCheckSize() {
  if (typeof object === 'undefined' || !object || typeof THREE === 'undefined') return;
  var bbox = new THREE.Box3().setFromObject(object);
  var pos = laststatus.machine.position;
  var homing = parseInt(grblParams['$22'], 10) === 1;
  var wanted = checkSizeSafeZMode();
  var plan = checkSizeMoves({
    minX: bbox.min.x, maxX: bbox.max.x, minY: bbox.min.y, maxY: bbox.max.y,
    x: pos.work.x, y: pos.work.y, z: pos.work.z, offsetZ: pos.offset.z,
    mode: wanted, homing: homing, pullOff: grblParams['$27'],
    feedXY: Math.min(parseFloat(jogRateX), parseFloat(jogRateY)), feedZ: jogRateZ
  });
  if (wanted === 'g53' && plan.mode !== 'g53' && typeof printLog === 'function') {
    printLog(t('ui:log.checkSizeNoHoming', { z: CHECK_SIZE_SAFE_Z_WORK }));
  }
  socket.emit('runCommand', plan.lines.join('\n'));
}

// The menu's check marks; the G53 entry is only usable with homing on.
function showCheckSizeSafeZMode() {
  var mode = checkSizeSafeZMode();
  // after-bench 5: Troubleshooting > Pengaturan, one button: Z5 (work) / G53
  $('#chkSizeSafeState').text(mode === 'g53' ? 'G53' : 'Z5').toggleClass('status-on', mode === 'g53');
}

// the button: work Z 5 mm <-> the top of Z in machine coordinates (G53,
// only with homing on - otherwise said why and left at Z5)
function toggleCheckSizeSafeZMode() {
  var homing = typeof grblParams !== 'undefined' && parseInt(grblParams['$22'], 10) === 1;
  if (checkSizeSafeZMode() === 'work' && !homing) {
    if (typeof printLog === 'function') printLog(t('ui:ribbonX.chkSafeNeedHoming'));
    return;
  }
  setCheckSizeSafeZMode(checkSizeSafeZMode() === 'work' ? 'g53' : 'work');
}
