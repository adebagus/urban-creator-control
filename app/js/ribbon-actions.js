// After-bench 5: a ribbon without dropdowns - one click, one action.
//  - a button whose job is to choose from a list (Buka G-CODE, Jalankan per
//    tool, Pulihkan Backup, Diagnostik) opens a dialog with that list:
//    ribbonListDialog() shows the items of a hidden <ul> (the old menu, kept
//    as the source - its own onclick runs, so nothing changes behind it);
//  - Buka G-CODE: "Pilih file..." and the recent files (server: recent-files)
//    in one dialog;
//  - Tool Nyala: M3 at the S in the S field of the overrides (the last one
//    used, remembered); Tool Mati: M5 and M9. Coolant / Kabut: buttons next to
//    the S field.

function ribbonEsc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// The items of a hidden <ul> as a list dialog. intro: html above the list.
function ribbonListDialog(ulSel, title, intro, emptyText) {
  var items = [];
  $(ulSel).find('li').each(function() {
    var li = this;
    if ($(li).hasClass('divider')) return;
    var html = $(li).find('a').first().html() || $(li).html();
    if (!String(html).trim()) return;
    items.push({ li: li, html: html, checked: $(li).hasClass('checked'), disabled: $(li).hasClass('disabled') });
  });
  var list = items.map(function(it, i) {
    return '<button type="button" class="ribbon-list-item' + (it.checked ? ' checked' : '') + '" data-i="' + i + '"' + (it.disabled ? ' disabled' : '') + '>' +
      '<span class="fas fa-check ribbon-list-check"></span>' + it.html.replace(/<input[^>]*>/g, '') + '</button>';
  }).join('');
  var dlg = Metro.dialog.create({
    title: title,
    content: (intro || '') + '<div class="ribbon-list">' + (list || '<p class="ribbon-list-empty">' + (emptyText || '-') + '</p>') + '</div>',
    clsDialog: 'ribbon-list-dialog',
    removeOnClose: true,
    actions: [{ caption: t('ui:ribbonX.close'), cls: 'js-dialog-close' }]
  });
  $(dlg).on('click', '.ribbon-list-item', function() {
    var it = items[parseInt($(this).attr('data-i'), 10)];
    Metro.dialog.close(dlg);
    if (!it) return;
    var file = $(it.li).find('input[type=file]')[0];
    if (file) {
      file.click();
      return;
    }
    var target = $(it.li).find('a[onclick]')[0] || it.li;
    target.click();
  });
  return dlg;
}

// ---- Buka G-CODE: choose a file, or one of the recent ones ----
function openGcodeDialog() {
  var electron = navigator.userAgent.indexOf('Electron') >= 0;
  var pick = function() {
    if (electron) socket.emit('openFile');
    else document.getElementById('file').click();
  };
  var dlg = Metro.dialog.create({
    title: '<span class="far fa-folder-open fg-amber"></span> ' + t('ui:ribbonX.openTitle'),
    content: '<div class="open-gcode">' +
      '<button type="button" class="button primary open-gcode-pick"><span class="far fa-folder-open"></span> ' + t('ui:ribbonX.pickFile') + '</button>' +
      '<div class="open-gcode-h">' + t('ui:ribbonX.recent') + '<button type="button" class="open-gcode-clear" style="display: none;">' + t('ui:ribbonX.clearRecent') + '</button></div>' +
      '<div class="ribbon-list" id="openGcodeRecent"><p class="ribbon-list-empty">…</p></div>' +
      '<div class="open-gcode-cam">' + t('ui:ribbonX.camLinks') +
      ' <a href="#" class="open-gcode-cam-link" data-cam="lightburn"><img width="16" src="affiliates/lightburn/lightburn.png"> LightBurn</a>' +
      ' <a href="#" class="open-gcode-cam-link" data-cam="vectric"><img width="16" src="affiliates/vectric/vectric.svg"> Vectric</a></div>' +
      '</div>',
    clsDialog: 'ribbon-list-dialog',
    removeOnClose: true,
    actions: [{ caption: t('ui:ribbonX.close'), cls: 'js-dialog-close' }]
  });
  $(dlg).on('click', '.open-gcode-pick', function() {
    Metro.dialog.close(dlg);
    pick();
  });
  $(dlg).on('click', '.open-gcode-cam-link', function(e) {
    e.preventDefault();
    socket.emit($(this).attr('data-cam'), true);
  });
  $(dlg).on('click', '.ribbon-list-item', function() {
    var i = parseInt($(this).attr('data-i'), 10);
    Metro.dialog.close(dlg);
    socket.emit('openRecentFile', i); // the server's own list - no path from the page
  });
  // usulan UI 5: "Bersihkan daftar" - the list, not the files
  $(dlg).on('click', '.open-gcode-clear', function() {
    socket.emit('clearRecentFiles', function(files) {
      $('#openGcodeRecent').html(openGcodeRecentHtml(files));
      $(dlg).find('.open-gcode-clear').hide();
    });
  });
  if (electron && typeof socket !== 'undefined' && socket) {
    socket.emit('getRecentFiles', function(files) {
      $('#openGcodeRecent').html(openGcodeRecentHtml(files));
      $(dlg).find('.open-gcode-clear').toggle(!!(files && files.length));
    });
  } else {
    $('#openGcodeRecent').html(openGcodeRecentHtml([]));
  }
  setTimeout(function() {
    $(dlg).find('.open-gcode-pick').trigger('focus');
  }, 100);
  return dlg;
}

// usulan UI 5: one line each - the name, then the folder cut in the MIDDLE
// ("D:\Proyek\…\Box Lid") when long; the whole path in the tooltip
var OPEN_RECENT_DIR_MAX = 34;

function openGcodeShortDir(dir, max) {
  dir = String(dir || '');
  max = max || OPEN_RECENT_DIR_MAX;
  if (dir.length <= max) return dir;
  var keep = max - 1;
  var head = Math.ceil(keep * 0.4);
  return dir.slice(0, head) + '…' + dir.slice(dir.length - (keep - head));
}

function openGcodeRecentHtml(files) {
  if (!files || !files.length) return '<p class="ribbon-list-empty">' + t('ui:ribbonX.noRecent') + '</p>';
  return files.map(function(f) {
    var full = f.path || (f.dir + '/' + f.name);
    return '<button type="button" class="ribbon-list-item open-recent-item" data-i="' + parseInt(f.i, 10) + '" title="' + ribbonEsc(full) + '">' +
      '<span class="far fa-file-code"></span> <b>' + ribbonEsc(f.name) + '</b> <small>' + ribbonEsc(openGcodeShortDir(f.dir)) + '</small></button>';
  }).join('');
}

// ---- Jalankan (file with tool changes): its sections, in a dialog ----
function runToolsDialog() {
  return ribbonListDialog('#toolChangesMenu', '<span class="fas fa-play"></span> ' + t('ui:ribbonX.runToolsTitle'));
}

function restoreBackupDialog() {
  if (typeof populateRestoreMenu === 'function') populateRestoreMenu();
  return ribbonListDialog('#restoreBackupSrc', '<span class="fas fa-upload"></span> ' + t('ui:ribbonX.restoreTitle'));
}

function diagnosticsDialog() {
  return ribbonListDialog('#diagMenu', '<span class="fas fa-stethoscope"></span> ' + t('ui:ribbonX.diagTitle'), '<p class="ribbon-list-intro">' + t('ui:ribbonX.diagIntro') + '</p>');
}

// ---- Tool Nyala / Mati, the S field ----
function toolLaserMode() {
  return typeof grblParams !== 'undefined' && parseFloat(grblParams['$32']) === 1;
}

// The S Tool Nyala uses: the field (remembered); empty -> $30 for a router,
// 1 % of $30 in laser mode (never full laser power by surprise)
function toolOnS() {
  var v = typeof ucParseNum === 'function' ? ucParseNum($('#toolOnS').val()) : parseFloat($('#toolOnS').val());
  if (v > 0) return Math.round(v);
  var max = typeof grblParams !== 'undefined' ? parseFloat(grblParams['$30']) : NaN;
  if (!(max > 0)) max = 1000;
  return Math.max(1, Math.round(toolLaserMode() ? max * 0.01 : max));
}

function toolOnSInit() {
  var saved = null;
  try {
    saved = localStorage.getItem('toolOnS');
  } catch (e) {}
  $('#toolOnS').val(saved || '');
  $('#toolOnS').attr('placeholder', String(toolOnS()));
}

function toolOn() {
  var s = toolOnS();
  try {
    localStorage.setItem('toolOnS', String(s));
  } catch (e) {}
  $('#toolOnS').val(String(s));
  sendGcode('M3 S' + s + (toolLaserMode() ? '\nG1F1000' : ''));
}

// ---- the power test (Tool Nyala's ˅): 100 / 25 / 10 / 5 % of $30 ----
function toolPowerS(pct, max) {
  var m = typeof ucParseNum === 'function' ? ucParseNum(max) : parseFloat(max);
  if (!(m > 0)) return NaN;
  return Math.max(1, Math.round(m * pct / 100));
}

function toolPowerTest(pct) {
  if (toolLaserMode()) {
    // grbl laser mode only fires while moving - nothing would happen; say so
    Metro.dialog.create({
      title: '<span class="fas fa-bolt"></span> ' + t('ui:ribbonX.powerTitle'),
      content: '<p>' + t('ui:ribbonX.powerLaserMsg') + '</p>',
      removeOnClose: true,
      actions: [{ caption: t('ui:ribbonX.close'), cls: 'js-dialog-close' }]
    });
    return;
  }
  var s = toolPowerS(pct, typeof grblParams !== 'undefined' ? grblParams['$30'] : NaN);
  if (!isFinite(s)) return;
  if (pct >= 100) {
    Metro.dialog.create({
      title: '<span class="fas fa-exclamation-triangle fg-orange"></span> ' + t('ui:ribbonX.powerTitle'),
      content: '<p>' + t('ui:ribbonX.powerFullAsk', { s: s }) + '</p>',
      removeOnClose: true,
      actions: [{
        caption: t('ui:ribbonX.powerYes'),
        cls: 'js-dialog-close warning',
        onclick: function() {
          sendGcode('M3 S' + s);
        }
      }, { caption: t('ui:machine.cancel'), cls: 'js-dialog-close' }]
    });
    return;
  }
  sendGcode('M3 S' + s);
}

function toolOff() {
  sendGcode('M5');
  sendGcode('M9');
}

if (typeof $ === 'function' && typeof document !== 'undefined') {
  $(function() {
    toolOnSInit();
    $('#toolOnS').on('change', function() {
      var v = typeof ucParseNum === 'function' ? ucParseNum($(this).val()) : parseFloat($(this).val());
      try {
        if (v > 0) localStorage.setItem('toolOnS', String(Math.round(v)));
      } catch (e) {}
    });
  });
}
