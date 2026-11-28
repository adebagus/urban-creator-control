// GRBL Mythos (UC-100) mode - C6/C7 (2.1.0).
//
// index.js marks the firmware as Mythos (status.machine.firmware.variant) from
// its banner or $I, and stores the build and axis variant (3A / 4A / 4A-AS)
// from $I. Here:
//  - the Troubleshooting firmware line names it;
//  - the Inputs panel shows the E-stop (Pn:R, PB5) and, with $309=1, the Y2
//    limit (Pn:A), and hides the Door Sensor (Mythos has no door input);
//  - with $309=1 the A output drives the second Y motor (auto-square), and the
//    firmware rejects every A word except A0 (error:33): A+/A-/set-zero A and
//    the A DRO are disabled and the A DRO reads "A = Y2 (auto-square)".
// $309 is the value last read with $$ - a change takes effect on the board
// only after a reset ([MSG:$309: reset to apply]); until then a note by the A
// DRO says so (status.machine.pendingReset309, index.js).

var MYTHOS_A_LOCK_TITLE = 'A = Y2 (auto-square): with $309=1 the A output drives the second Y motor';

function isMythosFirmware(fw) {
  return !!fw && fw.variant === 'mythos';
}

function mythosAutosquareOn(fw, params) {
  return isMythosFirmware(fw) && !!params && parseInt(params['$309'], 10) === 1;
}

function mythosStatusOf(st) {
  if (!st && typeof laststatus !== 'undefined') st = laststatus;
  return st || null;
}

function mythosFirmwareOf(st) {
  st = mythosStatusOf(st);
  return st && st.machine ? st.machine.firmware : null;
}

// A is Y2: the A controls do nothing. st: the status being shown (defaults to
// laststatus).
function mythosALocked(st) {
  return mythosAutosquareOn(mythosFirmwareOf(st), typeof grblParams !== 'undefined' ? grblParams : null);
}

// Troubleshooting > Firmware. Other firmware keeps its old text.
function firmwareStatusLabel(fw) {
  if (!fw || !fw.type) return '-'; // not identified (not connected) - it read "()"
  if (isMythosFirmware(fw)) {
    var s = 'GRBL Mythos ' + fw.version;
    if (fw.axes) s += ' · ' + fw.axes;
    var build = [fw.date, fw.build].filter(function(p) { return !!p; }).join('.');
    if (build) s += ' (build ' + build + ')';
    return s;
  }
  return fw.platform + ' ' + fw.version + ' (' + fw.date + ')';
}

// setJogPanel() sets every .jogbtn on each status; this puts the A lock back.
function applyMythosALock(st) {
  if (mythosALocked(st)) {
    $('.a-axis-ctl').attr('disabled', true);
  }
}

var mythosModeShown = null;

function applyMythosMode(st) {
  var fw = mythosFirmwareOf(st);
  var mythos = isMythosFirmware(fw);
  var hal = !mythos && !!fw && fw.platform === 'grblHAL' && !!fw.type; // C14: its E-stop is Pn:E
  var y2 = mythosALocked(st);
  var m = mythosStatusOf(st);
  var pending309 = mythos && !!(m && m.machine && m.machine.pendingReset309);
  var key = mythos + '|' + hal + '|' + y2 + '|' + pending309;
  if (key !== mythosModeShown) {
    mythosModeShown = key;
    // "$309=v" accepted, the board applies it at its next reset (index.js)
    $('#mythos309PendingRow').toggle(pending309);
    // Troubleshooting > Inputs
    $('#inputRowEstop').toggle(mythos || hal);
    $('#inputRowY2').toggle(y2);
    $('#inputRowDoor').toggle(!mythos);
    $('.resetpin').toggle(!mythos); // Pn:R is the E-stop on Mythos: its own row
    $('#inputYLabel').text(y2 ? 'Y1-Limit' : 'Y-Limit');
    // C14: ATC / TLS / TCZ are GRBL Mythos commands ($341 modes, $TLS, $TCZ):
    // only with Mythos; the input indicator row below moves up into the gap
    $('#toolChangeCard').toggle(mythos); // C5: the "Ganti Tool" group
    if (typeof c5RightTabAvailable === 'function') c5RightTabAvailable('tool', mythos); // bench 2.1.0: the right column's Tool tab
    // A axis
    $('#aPos').toggle(!y2);
    $('#aY2Label').toggle(y2);
    if (y2) {
      $('.a-axis-ctl').attr('title', MYTHOS_A_LOCK_TITLE);
    } else {
      $('.a-axis-ctl').removeAttr('title'); // setJogPanel() re-enables them
    }
  }
  applyMythosALock(st);
}
