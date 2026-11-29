// C5 (2.1.0): Hard Limit / Homing ON-OFF and Router / Laser in the right
// column (they replace the Router/Laser buttons and the read-only badges
// under the DRO). Each button shows the current state from the last $$
// (grblParams; syncLimitStatusBadges / syncMachineProfileCheckbox in
// grbl-settings.js keep them right).
//  - Hard Limit ON / Homing ON: a confirmation first (limit switches must be
//    fitted and tested); OFF goes straight away.
//  - Router / Laser: a confirmation naming the settings that change.
// The setting is written at once ("$21=1"...) and $$ read back.

function machineConfirm(title, html, okCaption, onOk) {
  Metro.dialog.create({
    title: title,
    content: '<div class="machine-confirm">' + html + '</div>',
    clsDialog: 'machine-confirm-dialog',
    removeOnClose: true,
    actions: [{
      caption: okCaption,
      cls: 'js-dialog-close warning',
      onclick: onOk
    }, {
      caption: t('ui:machine.cancel'),
      cls: 'js-dialog-close'
    }]
  });
}

function machineSettingWrite(lines) {
  lines.forEach(function(l) {
    sendGcode(l);
  });
  setTimeout(function() {
    sendGcode('$$');
  }, 300);
}

// which: 'hardlimit' | 'homing'
function machineToggle(which) {
  var key = which === 'hardlimit' ? '21' : '22';
  var on = parseFloat(grblParams['$' + key]) > 0;
  if (on) {
    machineSettingWrite(['$' + key + '=0']);
    return;
  }
  var hl = which === 'hardlimit';
  machineConfirm(
    hl ? t('ui:machine.hardLimitOnTitle') : t('ui:machine.homingOnTitle'),
    '<p class="machine-warn">' + (hl ? t('ui:machine.hardLimitOnWarn') : t('ui:machine.homingOnWarn')) + '</p><p>' + t('ui:machine.continue') + '</p>' +
    '<div class="machine-change">$' + key + ' = 0 &rarr; 1</div>',
    hl ? t('ui:machine.hardLimitOnOk') : t('ui:machine.homingOnOk'),
    function() {
      machineSettingWrite(['$' + key + '=1']);
    });
}

// The settings a mode switch changes: [{ key, from, to, what }]
function machineModeChanges(type, params) {
  var want = type === 'laser' ? { 32: 1, 44: 0 } : { 32: 0, 44: 4 };
  var out = [];
  [32, 44].forEach(function(n) {
    var cur = params && params['$' + n] !== undefined ? parseFloat(params['$' + n]) : null;
    if (cur === null || cur !== want[n]) out.push({ key: '$' + n, from: cur === null ? '?' : String(cur), to: String(want[n]) });
  });
  return out;
}

function machineModeSelect(type) {
  var changes = machineModeChanges(type, grblParams);
  if (!changes.length) return; // already in that mode
  var laser = type === 'laser';
  var what = { $32: laser ? t('ui:machine.laserMode') : t('ui:machine.laserModeOff'), $44: laser ? t('ui:machine.homingCycleOff') : t('ui:machine.homingCycleZ') };
  machineConfirm(
    laser ? t('ui:machine.toLaserTitle') : t('ui:machine.toRouterTitle'),
    '<p>' + t('ui:machine.changes') + '</p><div class="machine-change">' + changes.map(function(c) {
      return c.key + ' = ' + c.from + ' &rarr; ' + c.to + ' &nbsp;(' + what[c.key] + ')';
    }).join('<br>') + '</div>',
    laser ? t('ui:machine.toLaserOk') : t('ui:machine.toRouterOk'),
    function() {
      toggleMachineProfile(type);
    });
}

// ---- Bench 30 Nov: the file looks like the other mode -> a suggestion ----
// Laser file: M4, or S varying along the moves (laser-preview.js laserDetect).
// Router file: M3 with S on the M3 line only (no S on any move). Anything
// else is unclear and suggests nothing. Only while connected and idle with
// $32 read. The button opens the normal mode confirmation (machineModeSelect);
// nothing is ever switched by itself. Once per file.
var machineModeHinted = {};

function machineModeFileHint(info, params, cs) {
  if (!info || !params || params.$32 === undefined || !(cs === 1 || cs === 2)) return null;
  var laser32 = parseFloat(params.$32) === 1;
  var varying = !!info.anyOn && info.motionS >= 10 && info.distinctS >= 2;
  var laserFile = info.maxPower > 0 && (!!info.m4 || varying);
  var routerFile = !!info.anyOn && !info.m4 && !info.motionS;
  if (laserFile && !laser32) return 'laser';
  if (routerFile && laser32) return 'router';
  return null;
}

function machineModeSuggest(info, key) {
  var cs = typeof laststatus !== 'undefined' && laststatus && laststatus.comms ? laststatus.comms.connectionStatus : 0;
  var want = machineModeFileHint(info, typeof grblParams !== 'undefined' ? grblParams : null, cs);
  if (!want || machineModeHinted[key]) return;
  machineModeHinted[key] = true;
  var laser = want === 'laser';
  Metro.dialog.create({
    title: t(laser ? 'ui:machine.fileLaserTitle' : 'ui:machine.fileRouterTitle'),
    content: '<div class="machine-confirm"><p>' + t(laser ? 'ui:machine.fileLaser' : 'ui:machine.fileRouter') + '</p></div>',
    clsDialog: 'machine-confirm-dialog',
    removeOnClose: true,
    actions: [{
      caption: t(laser ? 'ui:machine.fileToLaser' : 'ui:machine.fileToRouter'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        machineModeSelect(want); // its own confirmation shows what changes
      }
    }, {
      caption: t('ui:machine.fileKeep'),
      cls: 'js-dialog-close'
    }]
  });
}

// ---- TLS (GRBL Mythos): stores the machine position NOW as the toolsetter
// position (like G28.1 - the machine does not move; CHANGELOG_FIXED19). The
// automatic tool change (M6, $341=3) later moves there to measure. Asks first,
// with "Jangan tanya lagi"; Wizard & Alat > "Tanya dulu sebelum TLS" turns the
// question back on (localStorage "tlsConfirm").

function tlsAskWanted() {
  try {
    return localStorage.getItem('tlsConfirm') !== 'off';
  } catch (e) {
    return true;
  }
}

function showTlsConfirmMenu() {
  var on = tlsAskWanted();
  $('#tlsConfirmItem .chk-mark').css('visibility', on ? 'visible' : 'hidden');
  // after-bench 5: an ON/OFF button in Troubleshooting > Pengaturan
  $('#tlsConfirmItem').toggleClass('machine-on', on);
  $('#tlsConfirmState').text(on ? 'ON' : 'OFF').toggleClass('status-on', on);
}

function tlsConfirmToggle() {
  try {
    localStorage.setItem('tlsConfirm', tlsAskWanted() ? 'off' : 'on');
  } catch (e) {}
  showTlsConfirmMenu();
}

function tlsMeasure() {
  if (!tlsAskWanted()) {
    sendGcode('$TLS');
    return;
  }
  Metro.dialog.create({
    title: '<i class="fas fa-bullseye"></i> ' + t('ui:tls.title'),
    content: '<div class="machine-confirm"><p>' + t('ui:tls.ask') + '</p>' +
      '<label class="tls-dont-ask"><input type="checkbox" id="tlsDontAsk"> ' + t('ui:tls.dontAsk') + '</label></div>',
    clsDialog: 'tls-confirm-dialog',
    removeOnClose: true,
    actions: [{
      caption: t('ui:tls.ok'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        if ($('#tlsDontAsk').is(':checked')) {
          try {
            localStorage.setItem('tlsConfirm', 'off');
          } catch (e) {}
          showTlsConfirmMenu();
        }
        sendGcode('$TLS');
      }
    }, {
      caption: t('ui:machine.cancel'),
      cls: 'js-dialog-close'
    }]
  });
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    showTlsConfirmMenu();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { machineModeChanges: machineModeChanges, machineModeFileHint: machineModeFileHint };
}
