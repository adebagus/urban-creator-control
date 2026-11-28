// C11 (2.1.0): input indicators on the main page, ioSender style - one compact
// row in the right panel, under ATC / TLS / TCZ: X Y Z A/Y2 PROBE E-STOP.
// Source: Pn: in the status report (status.machine.inputs) - no extra commands.
//  off     grey
//  on      red - a limit switch, or the E-stop / reset input, is active
//  probe   yellow - the probe is touched
//  locked  Mythos E-stop released but the board still in Alarm (ALARM:3 +
//          [MSG:E-stop active], status.machine.estopLatched in index.js)
//          until $X / $H succeeds
// "E-STOP" only on Mythos (Pn:R is its E-stop, PB5) and grblHAL (Pn:E, its
// E-stop input; ALARM:10 latches it until a reset - C14); other firmware:
// "RESET" (Pn:R).
// The 4th chip is "Y2" when A drives the second Y motor ($309=1), else "A",
// and only shown with a 4th axis. Needs mythos.js.

function pinIndicatorStates(st) {
  var m = (st && st.machine) || {};
  var mythos = isMythosFirmware(m.firmware);
  var hal = !mythos && !!m.firmware && m.firmware.platform === 'grblHAL';
  var y2 = mythosALocked(st);
  var pins = m.inputs || [];
  var has = function(p) {
    return pins.indexOf(p) !== -1;
  };
  var list = [
    { pin: 'X', label: 'X', title: 'Limit X (Pn:X)', state: has('X') ? 'on' : 'off' },
    { pin: 'Y', label: 'Y', title: (y2 ? 'Limit Y1' : 'Limit Y') + ' (Pn:Y)', state: has('Y') ? 'on' : 'off' },
    { pin: 'Z', label: 'Z', title: 'Limit Z (Pn:Z)', state: has('Z') ? 'on' : 'off' }
  ];
  if (m.has4thAxis || y2) {
    list.push({ pin: 'A', label: y2 ? 'Y2' : 'A', title: (y2 ? 'Limit Y2, auto-square' : 'Limit A') + ' (Pn:A)', state: has('A') ? 'on' : 'off' });
  }
  // C14: grblHAL Pn:O - the probe input reads "disconnected" (its cable/clip is not plugged in)
  list.push(has('O') ?
    { pin: 'O', label: 'PROBE', title: 'Kabel probe tidak terpasang (Pn:O)', state: 'nocable' } :
    { pin: 'P', label: 'PROBE', title: 'Probe (Pn:P)', state: has('P') ? 'probe' : 'off' });
  var pin = hal ? 'E' : 'R';
  var named = mythos || hal;
  var r = { pin: pin, label: named ? 'E-STOP' : 'RESET', title: (named ? 'E-stop' : 'Reset') + ' (Pn:' + pin + ')', state: has(pin) ? 'on' : 'off' };
  if (r.state === 'off' && named && m.estopLatched) {
    r.state = 'locked';
    r.title = mythos ?
      'E-stop terkunci (Pn:R dilepas, mesin masih ALARM): kirim $X atau $H untuk membuka' :
      'E-stop terkunci (ALARM:10, Pn:E dilepas): klik Buka Kunci (reset lalu $X) untuk membuka';
  }
  list.push(r);
  return list;
}

var pinIndicatorsShown = null;

function applyPinIndicators(st) {
  var offline = !(st && st.comms && st.comms.connectionStatus > 0);
  var html = pinIndicatorStates(st).map(function(p) {
    return '<span class="pin-ind pin-' + p.state + '" title="' + p.title + '">' +
      (p.state === 'locked' ? '<i class="fas fa-lock"></i> ' : '') + p.label + '</span>';
  }).join('');
  var key = offline + '|' + html;
  if (key === pinIndicatorsShown) return; // only touch the DOM on a change
  pinIndicatorsShown = key;
  $('#pinIndicators').html(html).toggleClass('pin-ind-offline', offline);
}

// Bench 2.1.0 #4: is the E-stop pressed right now? Mythos Pn:R / grblHAL
// Pn:E - the chip that reads "E-STOP" (plain GRBL's Pn:R is a reset button).
function estopHeld(st) {
  if (!st || !st.machine) return false;
  var list = pinIndicatorStates(st);
  var last = list[list.length - 1];
  return last.label === 'E-STOP' && last.state === 'on';
}

// The Alarm dialog (websocket.js toastErrorAlarm): while the E-stop is held,
// "Lepas E-stop dulu, baru Clear Alarm." and Clear Alarm disabled - pressing
// it then only alarmed again, the dialog came back with no word on why.
// Follows every status report, so releasing the E-stop enables it at once.
function applyAlarmEstopHint(st) {
  var held = estopHeld(st);
  $('.alarm-estop-hint').toggle(held);
  $('.closeAlarmBtn').prop('disabled', held);
}
