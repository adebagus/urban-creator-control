// Pemulihan 2c (Dec 2026): the work zero on the page side.
//  - after every change of the zero the server reads back ($#): a notice for
//    ~10 s "Nol X/Y/Z diubah — Urungkan" (Urungkan = G10 L2 P<n> with the
//    values from before, sent by the server);
//  - while an unfinished job is on record (Pemulihan lit), Set Zero asks first;
//  - the Pemulihan panel compares the zero now with the job's;
//  - Troubleshooting > Riwayat Nol: the last 10, each can be restored (only
//    with homing on and homed in this session - the server checks it too).
// Nothing here writes G55..G59; the history on the disk is the backup.

var WCS_UNDO_MS = 10000;
var wcsGuardPass = false;

function wcsNum(v) {
  var s = String(Number(Number(v).toFixed(3)));
  return typeof i18nLang !== 'undefined' && i18nLang === 'en' ? s : s.replace('.', ',');
}

function wcsSigned(v) {
  return (v > 0 ? '+' : v < 0 ? '−' : '') + wcsNum(Math.abs(v));
}

// the zero changed (server wcsChanged): Urungkan for ~10 s (not after an undo / restore itself)
function wcsChangedNotice(e) {
  if (!e || !e.after) return;
  $('#wcsNotice').remove();
  var axes = e.axes && e.axes.length ? e.axes.join('/') : 'XYZ';
  var undoable = e.before && (e.source === 'setzero' || e.source === 'probe' || e.source === 'g10' || e.source === 'g92');
  var text = undoable ? t('ui:zero.changed', { axes: axes, wcs: e.wcs }) : t('ui:zero.restored', { axes: axes, wcs: e.wcs });
  var box = $('<div id="wcsNotice" class="wcs-notice" role="status"><span class="wcs-notice-text"></span></div>');
  box.find('.wcs-notice-text').text(text);
  if (undoable) {
    var btn = $('<button type="button" class="wcs-notice-undo"></button>').text(t('ui:zero.undo'));
    btn.on('click', function() {
      if (typeof socket !== 'undefined' && socket) socket.emit('wcsUndo', e.id);
      box.remove();
    });
    box.append(btn);
  }
  box.appendTo('body');
  setTimeout(function() { box.remove(); }, WCS_UNDO_MS);
}

// sendGcode (websocket.js): a Set Zero while an unfinished job is on record
// asks first. Returns true when it took the line (sent later, or never).
function recoveryZeroGuard(gcode) {
  if (wcsGuardPass || !/G10\s*P0\s*L20/i.test(String(gcode))) return false;
  var n = typeof recoveryNote !== 'undefined' ? recoveryNote : null;
  if (!n || typeof RECOVERY_AUTO_OFFER_STATES === 'undefined' || RECOVERY_AUTO_OFFER_STATES.indexOf(n.state) === -1) return false;
  Metro.dialog.create({
    title: '<span class="fas fa-exclamation-triangle fg-orange"></span> ' + t('ui:zero.guardTitle'),
    content: '<p>' + t('ui:zero.guardAsk') + '</p>',
    clsDialog: 'dark recovery-dialog',
    removeOnClose: true,
    actions: [{
      caption: t('ui:zero.guardYes'),
      cls: 'js-dialog-close alert',
      onclick: function() {
        wcsGuardPass = true;
        try {
          sendGcode(gcode);
        } finally {
          wcsGuardPass = false;
        }
      }
    }, { caption: t('ui:recovery.cancel'), cls: 'js-dialog-close' }]
  });
  return true;
}

// The Pemulihan panel: the zero now vs the zero the job ran with.
// -> { state: 'unknown' | 'same' | 'changed', html }
function wcsCompareNote(n, st, homingOn, homedOk) {
  var j = n && n.wcsAtJob;
  if (!j) return { state: 'unknown', html: '<div class="wcs-check wcs-unknown">' + t('ui:zero.noJobValue') + '</div>' };
  var cur = st && st.machine && st.machine.wcs ? st.machine.wcs[j.wcs] : null;
  if (!cur) return { state: 'unknown', html: '<div class="wcs-check wcs-unknown">' + t('ui:zero.notRead', { wcs: j.wcs }) + '</div>' };
  var diffs = ['x', 'y', 'z'].filter(function(k) {
    return Math.abs(Number(cur[k]) - Number(j[k])) > 0.0015;
  });
  if (!diffs.length) return { state: 'same', html: '<div class="wcs-check wcs-same">✅ ' + t('ui:zero.same', { wcs: j.wcs }) + '</div>' };
  var list = diffs.map(function(k) {
    return k.toUpperCase() + ' ' + wcsSigned(Number(cur[k]) - Number(j[k])) + ' mm';
  }).join(', ');
  var html = '<div class="wcs-check wcs-changed">⚠️ ' + t('ui:zero.changedFromJob', { wcs: j.wcs, list: list });
  if (!homingOn) html += '<div class="wcs-check-note">' + t('ui:zero.noRestoreNoHoming') + '</div>';
  else if (!homedOk) html += '<div class="wcs-check-note">' + t('ui:zero.homeToRestore') + '</div>';
  else html += '<div><button type="button" class="button small warning recovery-zero-restore">' + t('ui:zero.restoreFromNote') + '</button></div>';
  return { state: 'changed', html: html + '</div>' };
}

// Troubleshooting > Riwayat Nol
var WCS_SOURCE_KEYS = { job: 'srcJob', setzero: 'srcSetzero', probe: 'srcProbe', g10: 'srcG10', g92: 'srcG92', undo: 'srcUndo', restore: 'srcRestore' };

function wcsXyz(v) {
  return v ? 'X ' + wcsNum(v.x) + '  Y ' + wcsNum(v.y) + '  Z ' + wcsNum(v.z) : '-';
}

function wcsHistoryHtml(r) {
  var list = r && r.list ? r.list : [];
  if (!list.length) return '<p class="ribbon-list-empty">' + t('ui:zero.historyEmpty') + '</p>';
  var rows = list.map(function(e) {
    var when = e.at > 0 ? new Date(e.at).toLocaleString(typeof i18nLang !== 'undefined' && i18nLang === 'en' ? 'en-GB' : 'id-ID') : '-';
    return '<tr><td>' + ribbonEsc(when) + '</td><td>' + ribbonEsc(t('ui:zero.' + (WCS_SOURCE_KEYS[e.source] || 'srcG10'))) + '</td><td>' + ribbonEsc(e.wcs) + '</td>' +
      '<td class="wcs-vals">' + ribbonEsc(wcsXyz(e.after)) + (e.before ? '<br><small>' + ribbonEsc(t('ui:zero.before')) + ': ' + ribbonEsc(wcsXyz(e.before)) + '</small>' : '') + '</td>' +
      '<td><button type="button" class="button small wcs-restore" data-id="' + parseInt(e.id, 10) + '"' + (r.restoreAllowed ? '' : ' disabled') + '>' + ribbonEsc(t('ui:zero.restore')) + '</button></td></tr>';
  }).join('');
  return '<table class="table compact wcs-history"><thead><tr><th>' + t('ui:zero.colWhen') + '</th><th>' + t('ui:zero.colSource') + '</th><th>WCS</th><th>' + t('ui:zero.colValues') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' +
    (r.restoreAllowed ? '' : '<p class="wcs-check-note">' + t('ui:zero.restoreRule') + '</p>');
}

function wcsHistoryDialog() {
  if (typeof socket === 'undefined' || !socket) return;
  socket.emit('getWcsHistory', function(r) {
    var dlg = Metro.dialog.create({
      title: '<span class="fas fa-history"></span> ' + t('ui:zero.historyTitle'),
      content: '<div class="wcs-history-box">' + wcsHistoryHtml(r) + '</div>',
      clsDialog: 'ribbon-list-dialog wcs-history-dialog',
      removeOnClose: true,
      actions: [{ caption: t('ui:recovery.close'), cls: 'js-dialog-close' }]
    });
    $(dlg).on('click', '.wcs-restore', function() {
      var id = parseInt($(this).attr('data-id'), 10);
      Metro.dialog.close(dlg);
      socket.emit('wcsRestore', { id: id });
    });
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { wcsCompareNote: wcsCompareNote, wcsSigned: wcsSigned };
}
