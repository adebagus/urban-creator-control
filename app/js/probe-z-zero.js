// C5 (2.1.0): one-click "Probe Z Zero" (right column, next to the PROBE chip).
//  - The first time: a dialog for the plate thickness (NO default - empty and
//    required, > 0: "Ukur plat dengan jangka sorong. Salah isi = kedalaman
//    potong salah."), the max probe distance (25 mm), the probe feed
//    (100 mm/min) and the retract (5 mm). Saved (localStorage "probeZZero");
//    later clicks go straight to the touch check; "ubah" edits them. The card
//    always shows the saved thickness.
//  - Before it starts: touch the clip to the plate until the PROBE indicator
//    lights (Pn:P, C11) - only then is "Mulai" enabled.
//  - Then: G38.2 down slowly, Z = plate thickness (G10 L20), up by the
//    retract. A miss is ALARM:5 (the sender drops the rest - Z is not set) and
//    a clear message in the app language says what to do.

var PROBE_Z_DEFAULTS = { maxDist: 25, feed: 100, retract: 5 };
var probeZ = { touched: false, running: false, bound: false, dialog: null };

function probeZSettings() {
  var s = {};
  try {
    s = JSON.parse(localStorage.getItem('probeZZero') || '{}') || {};
  } catch (e) {
    s = {};
  }
  var num = function(v, d) {
    v = parseFloat(v);
    return v > 0 ? v : d;
  };
  return {
    plate: num(s.plate, null),
    maxDist: num(s.maxDist, PROBE_Z_DEFAULTS.maxDist),
    feed: num(s.feed, PROBE_Z_DEFAULTS.feed),
    retract: num(s.retract, PROBE_Z_DEFAULTS.retract)
  };
}

function probeZSave(s) {
  try {
    localStorage.setItem('probeZZero', JSON.stringify(s));
  } catch (e) {}
  probeZSummary();
}

// a number as the app language writes it (19,85 in Indonesian)
function probeZFmt(v) {
  var s = String(Math.round(parseFloat(v) * 1000) / 1000);
  return typeof i18nLang !== 'undefined' && i18nLang === 'id' ? s.replace('.', ',') : s;
}

function probeZSummary() {
  var s = probeZSettings();
  if (s.plate) {
    $('#probeZSummary').html(t('ui:probeZ.summary', { plate: '<b>' + probeZFmt(s.plate) + ' mm</b>', max: probeZFmt(s.maxDist), feed: probeZFmt(s.feed) }));
  } else {
    $('#probeZSummary').text(t('ui:probeZ.notSet'));
  }
}

// The lines: down to the plate, Z = its thickness, up. s: probeZSettings()
function probeZLines(s) {
  var n = function(v) {
    return (Math.round(parseFloat(v) * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '');
  };
  return ['G21', 'G91', 'G38.2 Z-' + n(s.maxDist) + ' F' + n(s.feed), 'G90', 'G10 L20 P0 Z' + n(s.plate), 'G91', 'G0 Z' + n(s.retract), 'G90'];
}

// Valid settings from the dialog's fields, or null
function probeZParse(f) {
  var v = {
    plate: parseFloat(String(f.plate).replace(',', '.')),
    maxDist: parseFloat(String(f.maxDist).replace(',', '.')),
    feed: parseFloat(String(f.feed).replace(',', '.')),
    retract: parseFloat(String(f.retract).replace(',', '.'))
  };
  return v.plate > 0 && v.maxDist > 0 && v.feed > 0 && v.retract > 0 ? v : null;
}

function probeZSetup(after) {
  var s = probeZSettings();
  var row = function(id, label, value, unit, hint, required) {
    return '<tr><td>' + (required ? '<b>' + label + '</b> <span class="probe-z-req">*</span>' : label) + '</td>' +
      '<td class="probe-z-input"><input type="text" id="probeZ_' + id + '" value="' + (value === null ? '' : probeZFmt(value)) + '"' +
      (required ? ' placeholder="' + t('ui:probeZ.required') + '"' : '') + '> ' + unit + '</td><td class="probe-z-hint">' + hint + '</td></tr>';
  };
  var dlg = Metro.dialog.create({
    title: '<i class="fas fa-podcast fa-rotate-180"></i> ' + t('ui:probeZ.setupTitle'),
    content: '<div class="probe-z-dialog"><table>' +
      row('plate', t('ui:probeZ.plate'), s.plate, 'mm', '<b>' + t('ui:probeZ.plateHint1') + '</b><br>' + t('ui:probeZ.plateHint2'), true) +
      row('maxDist', t('ui:probeZ.maxDist'), s.maxDist, 'mm', t('ui:probeZ.maxDistHint')) +
      row('feed', t('ui:probeZ.feed'), s.feed, 'mm/min', t('ui:probeZ.feedHint')) +
      row('retract', t('ui:probeZ.retract'), s.retract, 'mm', t('ui:probeZ.retractHint')) +
      '</table><p class="probe-z-note" id="probeZSetupNote"></p></div>',
    clsDialog: 'probe-z-setup',
    removeOnClose: true,
    actions: [{
      caption: t('ui:probeZ.save'),
      cls: 'js-dialog-close success probe-z-save',
      onclick: function() {
        var v = probeZSetupValues();
        if (!v) return;
        probeZSave(v);
        if (after) setTimeout(after, 50);
      }
    }, {
      caption: t('ui:machine.cancel'),
      cls: 'js-dialog-close'
    }]
  });
  var check = function() {
    var ok = !!probeZSetupValues();
    $('.probe-z-setup .probe-z-save').prop('disabled', !ok).toggleClass('disabled', !ok);
    $('#probeZ_plate').toggleClass('probe-z-missing', !(parseFloat(String($('#probeZ_plate').val()).replace(',', '.')) > 0));
    $('#probeZSetupNote').html(ok ? t('ui:probeZ.savedNote') : '<span class="probe-z-req">' + t('ui:probeZ.fillPlate') + '</span>');
  };
  $(dlg).find('input').on('input change', check);
  check();
  return dlg;
}

function probeZSetupValues() {
  return probeZParse({
    plate: $('#probeZ_plate').val(),
    maxDist: $('#probeZ_maxDist').val(),
    feed: $('#probeZ_feed').val(),
    retract: $('#probeZ_retract').val()
  });
}

// alias for the card's "ubah" link
function probeZZeroSetup() {
  return probeZSetup(null);
}

function probeZZeroStart() {
  var s = probeZSettings();
  if (!s.plate) {
    probeZSetup(probeZZeroStart);
    return;
  }
  probeZ.touched = false;
  probeZ.dialog = Metro.dialog.create({
    title: '<i class="fas fa-podcast fa-rotate-180"></i> Probe Z Zero',
    content: '<div class="probe-z-dialog">' + t('ui:probeZ.steps') +
      '<p class="probe-z-chiprow"><span class="pin-ind pin-off" id="probeZChip">PROBE</span> <span class="probe-z-hint" id="probeZChipText">' + t('ui:probeZ.waiting') + '</span></p>' +
      '<div class="probe-z-seq">' + probeZLines(s).join(' &nbsp;') + '</div>' +
      '<p class="probe-z-hint">' + t('ui:probeZ.summary', { plate: probeZFmt(s.plate) + ' mm', max: probeZFmt(s.maxDist), feed: probeZFmt(s.feed) }) +
      ' &middot; ' + t('ui:probeZ.up', { mm: probeZFmt(s.retract) }) + ' &nbsp;<a href="#" onclick="probeZSetup(); return false;">' + t('ui:probeZ.edit') + '</a></p></div>',
    clsDialog: 'probe-z-touch',
    removeOnClose: true,
    onClose: function() {
      probeZ.dialog = null;
    },
    actions: [{
      caption: '<i class="fas fa-play"></i> ' + t('ui:probeZ.start'),
      cls: 'js-dialog-close success probe-z-go disabled',
      onclick: function() {
        if (probeZ.touched) probeZRun(probeZSettings());
      }
    }, {
      caption: t('ui:machine.cancel'),
      cls: 'js-dialog-close'
    }]
  });
  $('.probe-z-touch .probe-z-go').prop('disabled', true);
  if (typeof laststatus !== 'undefined' && laststatus) probeZStatus(laststatus);
}

// every status: the touch check in the open dialog; a failed run
function probeZStatus(status) {
  var inputs = (status && status.machine && status.machine.inputs) || [];
  if (probeZ.dialog) {
    var on = inputs.indexOf('P') !== -1;
    if (on) probeZ.touched = true;
    $('#probeZChip').attr('class', 'pin-ind ' + (inputs.indexOf('O') !== -1 ? 'pin-nocable' : on ? 'pin-probe' : probeZ.touched ? 'pin-on-ok' : 'pin-off'));
    $('#probeZChipText').text(t(probeZ.touched ? 'ui:probeZ.touchedOk' : 'ui:probeZ.waiting'));
    $('.probe-z-touch .probe-z-go').prop('disabled', !probeZ.touched).toggleClass('disabled', !probeZ.touched);
  }
  if (probeZ.running && status && status.comms && status.comms.connectionStatus === 5) {
    probeZFailed(String(status.comms.alarm || '').split(' ')[0]);
  }
}

function probeZRun(s) {
  if (!probeZ.bound && typeof socket !== 'undefined') {
    probeZ.bound = true;
    socket.on('prbResult', function(p) {
      if (!probeZ.running) return;
      if (p && parseFloat(p.state) > 0) {
        probeZ.running = false;
        if (typeof printLog === 'function') printLog(t('ui:probeZ.done', { plate: probeZFmt(probeZSettings().plate) }));
      } else {
        probeZFailed('5');
      }
    });
  }
  probeZ.running = true;
  socket.emit('runCommand', probeZLines(s).join('\n'));
}

function probeZFailed(code) {
  if (!probeZ.running) return;
  probeZ.running = false;
  var s = probeZSettings();
  Metro.dialog.create({
    title: '<i class="fas fa-exclamation-triangle fg-red"></i> ' + t('ui:probeZ.failTitle'),
    content: '<div class="probe-z-dialog">' + (code === '5' || code === '' ?
      t('ui:probeZ.failNoContact', { max: probeZFmt(s.maxDist) }) :
      t('ui:probeZ.failOther', { code: code })) + '</div>',
    clsDialog: 'probe-z-fail',
    removeOnClose: true,
    actions: [{
      caption: t('ui:probeZ.unlock'),
      cls: 'js-dialog-close warning',
      onclick: function() {
        socket.emit('clearAlarm', 2);
      }
    }, {
      caption: t('ui:probeZ.close'),
      cls: 'js-dialog-close'
    }]
  });
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    if (document.getElementById('probeZCard')) probeZSummary();
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { probeZLines: probeZLines, probeZParse: probeZParse, PROBE_Z_DEFAULTS: PROBE_Z_DEFAULTS };
}
