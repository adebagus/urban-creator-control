// C5 (2.1.0): the DRO's direct "-> X0 / -> Y0 / -> Z0 / -> A0" buttons (the
// old dropdown stays behind "..." and a right-click on the number).
//  -> X0 / -> Y0: Z up first to the safe height when it is lower - the Check
//     Size rule (check-size.js safeZRaise: work Z 5 mm, or the top of Z in
//     machine coordinates with homing and the G53 option), never down - then
//     the axis to 0; Z is not lowered again.
//  -> Z0: straight to Z0. -> A0: A to 0, disabled while A = Y2 ($309=1).
// Every move is a $J= jog (Stop Jog cancels it) at the jog slider's speed, in
// work coordinates, through the operator queue (runCommand).

function gotoZeroNum(v) {
  return (Math.round(parseFloat(v) * 1000) / 1000).toFixed(3);
}

// o: { axis 'x'|'y'|'z'|'a', z (work), offsetZ, mode, homing, pullOff, feedX, feedY, feedZ, feedA }
function gotoZeroMoves(o) {
  var f = function(v) {
    return Math.max(1, Math.round(parseFloat(v)));
  };
  if (o.axis === 'z') return ['$J=G90 G21 Z0 F' + f(o.feedZ)];
  if (o.axis === 'a') return ['$J=G90 A0 F' + f(o.feedA)];
  var up = safeZRaise({ z: o.z, offsetZ: o.offsetZ, mode: o.mode, homing: o.homing, pullOff: o.pullOff, feedZ: o.feedZ });
  var ax = o.axis === 'y' ? 'Y' : 'X';
  return up.lines.concat(['$J=G90 G21 ' + ax + '0 F' + f(o.axis === 'y' ? o.feedY : o.feedX)]);
}

function droGotoZero(axis) {
  if (axis === 'a' && typeof mythosALocked === 'function' && mythosALocked()) return; // A = Y2
  if (typeof laststatus === 'undefined' || !laststatus || !laststatus.machine) return;
  var pos = laststatus.machine.position;
  var lines = gotoZeroMoves({
    axis: axis,
    z: pos.work.z,
    offsetZ: pos.offset.z,
    mode: typeof checkSizeSafeZMode === 'function' ? checkSizeSafeZMode() : 'work',
    homing: parseInt(grblParams['$22'], 10) === 1,
    pullOff: grblParams['$27'],
    feedX: jogRateX,
    feedY: jogRateY,
    feedZ: jogRateZ,
    feedA: jogRateA
  });
  socket.emit('runCommand', lines.join('\n'));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { gotoZeroMoves: gotoZeroMoves };
}
