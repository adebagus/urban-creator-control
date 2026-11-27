// C11 (2.1.0): input indicators on the main page, ioSender style - one compact
// row in the right panel, under ATC / TLS / TCZ: X Y Z A/Y2 PROBE E-STOP.
// Source: Pn: in the status report (status.machine.inputs) - no extra commands.
//  off     grey
//  on      red - a limit switch, or the E-stop / reset input, is active
//  probe   yellow - the probe is touched
//  locked  Mythos E-stop released but the board still in Alarm (ALARM:3 +
//          [MSG:E-stop active], status.machine.estopLatched in index.js)
//          until $X / $H succeeds
// "E-STOP" only on Mythos (Pn:R is its E-stop, PB5); other firmware: "RESET".
// The 4th chip is "Y2" when A drives the second Y motor ($309=1), else "A",
// and only shown with a 4th axis. Needs mythos.js.

function pinIndicatorStates(st) {
  var m = (st && st.machine) || {};
  var mythos = isMythosFirmware(m.firmware);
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
  list.push({ pin: 'P', label: 'PROBE', title: 'Probe (Pn:P)', state: has('P') ? 'probe' : 'off' });
  var r = { pin: 'R', label: mythos ? 'E-STOP' : 'RESET', title: (mythos ? 'E-stop' : 'Reset') + ' (Pn:R)', state: has('R') ? 'on' : 'off' };
  if (r.state === 'off' && mythos && m.estopLatched) {
    r.state = 'locked';
    r.title = 'E-stop terkunci (Pn:R dilepas, mesin masih ALARM): kirim $X atau $H untuk membuka';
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
